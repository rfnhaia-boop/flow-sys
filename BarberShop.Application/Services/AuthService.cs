using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Interfaces;
using BarberShop.Domain.Enums;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;

namespace BarberShop.Application.Services;

public class AuthService(IUserRepository userRepo, IBarberRepository barberRepo, IConfiguration config,
    IRepository<Availability> availabilityRepo, IRepository<AvailabilityPeriod> availabilityPeriodRepo, IRepository<Service> serviceRepo,
    IGoogleIdTokenValidator googleTokenValidator, IRepository<PasswordResetToken> passwordResetTokenRepo,
    IEmailService emailService) : IAuthService
{
    public async Task<AuthResponseDto> RegisterClientAsync(RegisterClientDto dto, CancellationToken ct = default)
    {
        var email = string.IsNullOrWhiteSpace(dto.Email) ? $"walkin-{Guid.NewGuid():N}@flow.local" : dto.Email;

        if (await userRepo.EmailExistsAsync(email, ct))
            throw new InvalidOperationException("Email já cadastrado.");

        var user = User.CreateClient(dto.Name, email, HashPassword(dto.Password), dto.Phone);
        await userRepo.AddAsync(user, ct);
        await userRepo.SaveChangesAsync(ct);

        return await GenerateAuthResponse(user);
    }

    public async Task<AuthResponseDto> RegisterBarberAsync(RegisterBarberDto dto, CancellationToken ct = default)
    {
        var email = string.IsNullOrWhiteSpace(dto.Email) ? $"walkin-{Guid.NewGuid():N}@flow.local" : dto.Email;

        if (await userRepo.EmailExistsAsync(email, ct))
            throw new InvalidOperationException("Email já cadastrado.");

        var user = User.CreateBarber(dto.Name, email, HashPassword(dto.Password), dto.Phone);
        await userRepo.AddAsync(user, ct);
        await userRepo.SaveChangesAsync(ct);

        var profile = BarberProfile.Create(user.Id, dto.ShopName, dto.BarberName, dto.WhatsApp);
        await barberRepo.AddAsync(profile, ct);
        await barberRepo.SaveChangesAsync(ct);

        // Disponibilidade padrão: seg-sáb 08h-18h com slots de 30 min
        var workDays = new[] {
            Domain.Enums.DayOfWeekEnum.Monday, Domain.Enums.DayOfWeekEnum.Tuesday,
            Domain.Enums.DayOfWeekEnum.Wednesday, Domain.Enums.DayOfWeekEnum.Thursday,
            Domain.Enums.DayOfWeekEnum.Friday, Domain.Enums.DayOfWeekEnum.Saturday
        };
        foreach (var day in workDays)
        {
            var avail = Availability.Create(profile.Id, day, isWorking: true, slotIntervalMinutes: 30);
            await availabilityRepo.AddAsync(avail, ct);
            await availabilityRepo.SaveChangesAsync(ct); // precisa do Id gerado antes de criar o período

            var period = AvailabilityPeriod.Create(avail.Id, TimeSpan.FromHours(8), TimeSpan.FromHours(18));
            await availabilityPeriodRepo.AddAsync(period, ct);
        }
        await availabilityPeriodRepo.SaveChangesAsync(ct);

        // Serviço padrão
        var defaultService = Service.Create(profile.Id, "Corte de cabelo", 35m, 30, "Corte masculino");
        await serviceRepo.AddAsync(defaultService, ct);
        await barberRepo.SaveChangesAsync(ct);

        return await GenerateAuthResponse(user);
    }

    public async Task<AuthResponseDto> LoginAsync(LoginDto dto, CancellationToken ct = default)
    {
        var user = await userRepo.GetByEmailAsync(dto.Email, ct)
            ?? throw new UnauthorizedAccessException("Credenciais inválidas.");

        if (!VerifyPassword(dto.Password, user.PasswordHash))
            throw new UnauthorizedAccessException("Credenciais inválidas.");

        return await GenerateAuthResponse(user);
    }

    public async Task<AuthResponseDto> GoogleLoginAsync(string credential, CancellationToken ct = default)
    {
        var identity = await googleTokenValidator.ValidateAsync(credential, ct);

        var user = await userRepo.GetByEmailAsync(identity.Email, ct);
        if (user == null)
        {
            user = User.CreateClient(identity.Name, identity.Email, HashPassword(Guid.NewGuid().ToString()), "");
            user.SetGoogleId(identity.Subject);
            if (!string.IsNullOrEmpty(identity.Picture))
                user.UpdateProfile(user.Name, user.Phone, identity.Picture);
            await userRepo.AddAsync(user, ct);
            await userRepo.SaveChangesAsync(ct);
        }
        else if (string.IsNullOrEmpty(user.GoogleId))
        {
            user.SetGoogleId(identity.Subject);
            userRepo.Update(user);
            await userRepo.SaveChangesAsync(ct);
        }
        else if (!string.Equals(user.GoogleId, identity.Subject, StringComparison.Ordinal))
        {
            throw new UnauthorizedAccessException("Esta conta Google não corresponde ao usuário cadastrado.");
        }

        return await GenerateAuthResponse(user);
    }

    public async Task<AuthResponseDto> RefreshTokenAsync(string refreshToken, CancellationToken ct = default)
    {
        var user = await userRepo.GetByRefreshTokenAsync(refreshToken, ct)
            ?? throw new UnauthorizedAccessException("Token inválido.");

        if (user.RefreshTokenExpiry < DateTime.UtcNow)
            throw new UnauthorizedAccessException("Token expirado.");

        return await GenerateAuthResponse(user);
    }

    public async Task LogoutAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await userRepo.GetByIdAsync(userId, ct);
        user?.ClearRefreshToken();
        if (user != null)
        {
            userRepo.Update(user);
            await userRepo.SaveChangesAsync(ct);
        }
    }

    public string GenerateAccessToken(User user)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(config["Jwt:Key"]!));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(ClaimTypes.Name, user.Name),
            new Claim(ClaimTypes.Role, user.UserType.ToString())
        };

        var token = new JwtSecurityToken(
            issuer: config["Jwt:Issuer"],
            audience: config["Jwt:Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(double.Parse(config["Jwt:ExpiresInMinutes"] ?? "60")),
            signingCredentials: creds
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    // Fluxo de "esqueci minha senha". Por segurança contra enumeração de usuários, o controller
    // sempre retorna a mesma resposta genérica independente do resultado deste método — aqui só
    // fazemos o trabalho de gerar/armazenar o token e disparar o email quando o usuário existe.
    public async Task ForgotPasswordAsync(string email, CancellationToken ct = default)
    {
        var user = await userRepo.GetByEmailAsync(email, ct);
        if (user is null)
            return;

        var rawToken = Guid.NewGuid().ToString("N") + Guid.NewGuid().ToString("N");
        var tokenHash = HashPassword(rawToken);
        var expiresAt = DateTime.UtcNow.AddMinutes(30);

        var resetToken = PasswordResetToken.Create(user.Id, tokenHash, expiresAt);
        await passwordResetTokenRepo.AddAsync(resetToken, ct);
        await passwordResetTokenRepo.SaveChangesAsync(ct);

        var frontendBaseUrl = (config["AllowedOrigins"] ?? "")
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .FirstOrDefault() ?? "http://localhost:5173";

        var resetLink = $"{frontendBaseUrl.TrimEnd('/')}/reset-password?token={rawToken}";
        await emailService.SendPasswordResetEmailAsync(user.Email, resetLink, ct);
    }

    public async Task ResetPasswordAsync(string token, string newPassword, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(newPassword) || newPassword.Length < 6)
            throw new InvalidOperationException("A senha deve ter no mínimo 6 caracteres.");

        var now = DateTime.UtcNow;
        // TokenHash usa BCrypt (salt aleatório), então não há como buscar por igualdade exata do
        // hash no banco — precisamos varrer os tokens ainda válidos e comparar com Verify.
        var candidates = await passwordResetTokenRepo.FindAsync(
            t => t.UsedAt == null && t.ExpiresAt > now, ct);

        var resetToken = candidates.FirstOrDefault(t => VerifyPassword(token, t.TokenHash));
        if (resetToken is null)
            throw new InvalidOperationException("Token inválido ou expirado.");

        var user = await userRepo.GetByIdAsync(resetToken.UserId, ct)
            ?? throw new InvalidOperationException("Token inválido ou expirado.");

        user.SetPasswordHash(HashPassword(newPassword));
        userRepo.Update(user);

        resetToken.MarkUsed();
        passwordResetTokenRepo.Update(resetToken);

        await userRepo.SaveChangesAsync(ct);
        await passwordResetTokenRepo.SaveChangesAsync(ct);
    }

    public string HashPassword(string password)
    {
        return BCrypt.Net.BCrypt.HashPassword(password, 12);
    }

    public bool VerifyPassword(string password, string hash)
    {
        return BCrypt.Net.BCrypt.Verify(password, hash);
    }

    private async Task<AuthResponseDto> GenerateAuthResponse(User user)
    {
        var accessToken = GenerateAccessToken(user);
        var refreshToken = GenerateRefreshToken();
        user.SetRefreshToken(refreshToken, DateTime.UtcNow.AddDays(30));
        userRepo.Update(user);
        await userRepo.SaveChangesAsync();

        var userDto = new UserDto(user.Id, user.Name, user.Email, user.Phone, user.ProfilePhotoUrl, user.UserType.ToString());
        return new AuthResponseDto(accessToken, refreshToken, userDto);
    }

    private static string GenerateRefreshToken()
    {
        var bytes = new byte[64];
        using var rng = RandomNumberGenerator.Create();
        rng.GetBytes(bytes);
        return Convert.ToBase64String(bytes);
    }
}
