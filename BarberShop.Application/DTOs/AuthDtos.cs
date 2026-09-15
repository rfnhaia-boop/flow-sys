namespace BarberShop.Application.DTOs;

public record RegisterClientDto(string Name, string? Email, string Password, string Phone);

public record RegisterBarberDto(string Name, string? Email, string Password, string Phone,
    string ShopName, string BarberName, string WhatsApp);

public record LoginDto(string Email, string Password);

public record AuthResponseDto(string AccessToken, string RefreshToken, UserDto User);

public record RefreshTokenDto(string RefreshToken);

public record UserDto(Guid Id, string Name, string Email, string Phone, string? ProfilePhotoUrl, string UserType);

public record GoogleLoginDto(string Credential);

public record ForgotPasswordDto(string Email);

public record ResetPasswordDto(string Token, string NewPassword);
