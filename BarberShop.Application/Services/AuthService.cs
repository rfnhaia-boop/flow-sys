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
    IRepository<Availability> availabilityRepo, IRepository<Service> serviceRepo) : IAuthService
{
    public async Task<AuthResponseDto> RegisterClientAsync(RegisterClientDto dto, CancellationToken ct = default)
    {
        if (await userRepo.EmailExistsAsync(dto.Email, ct))
            throw new InvalidOperationException("Email já cadastrado.");

        var user = User.CreateClient(dto.Name, dto.Email, HashPassword(dto.Password), dto.Phone);
        await userRepo.AddAsync(user, ct);
        await userRepo.SaveChangesAsync(ct);

        return await GenerateAuthResponse(user);
    }

    public async Task<AuthResponseDto> RegisterBarberAsync(RegisterBarberDto dto, CancellationToken ct = default)
    {
        if (await userRepo.EmailExistsAsync(dto.Email, ct))
            throw new InvalidOperationException("Email já cadastrado.");

        var user = User.CreateBarber(dto.Name, dto.Email, HashPassword(dto.Password), dto.Phone);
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
            var avail = Availability.Create(profile.Id, day, TimeSpan.FromHours(8), TimeSpan.FromHours(18), 30);
            await availabilityRepo.AddAsync(avail, ct);
        }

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
