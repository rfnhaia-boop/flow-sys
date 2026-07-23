using BarberShop.Domain.Common;
using BarberShop.Domain.Enums;

namespace BarberShop.Domain.Entities;

public class User : BaseEntity
{
    public string Name { get; private set; } = string.Empty;
    public string Email { get; private set; } = string.Empty;
    public string PasswordHash { get; private set; } = string.Empty;
    public string Phone { get; private set; } = string.Empty;
    public string? ProfilePhotoUrl { get; private set; }
    public UserType UserType { get; private set; }
    public string? RefreshToken { get; private set; }
    public DateTime? RefreshTokenExpiry { get; private set; }
    public string? GoogleId { get; private set; }

    public BarberProfile? BarberProfile { get; private set; }
    public ClientProfile? ClientProfile { get; private set; }
    public ICollection<Notification> Notifications { get; private set; } = [];

    protected User() { }

    public static User CreateClient(string name, string email, string passwordHash, string phone)
    {
        var user = new User
        {
            Name = name,
            Email = email.ToLowerInvariant(),
            PasswordHash = passwordHash,
            Phone = phone,
            UserType = UserType.Client
        };
        user.ClientProfile = ClientProfile.Create(user.Id);
        return user;
    }

    public static User CreateBarber(string name, string email, string passwordHash, string phone)
    {
        var user = new User
        {
            Name = name,
            Email = email.ToLowerInvariant(),
            PasswordHash = passwordHash,
            Phone = phone,
            UserType = UserType.Barber
        };
        return user;
    }

    public static User CreateAdmin(string name, string email, string passwordHash, string phone)
    {
        return new User
        {
            Name = name,
            Email = email.ToLowerInvariant(),
            PasswordHash = passwordHash,
            Phone = phone,
            UserType = UserType.Admin,
        };
    }

    public static User CreateProfessional(string name, string email, string passwordHash, string phone)
    {
        return new User
        {
            Name = name,
            Email = email.ToLowerInvariant(),
            PasswordHash = passwordHash,
            Phone = phone,
            UserType = UserType.Professional,
        };
    }

    public static User CreateReceptionist(string name, string email, string passwordHash, string phone)
    {
        return new User
        {
            Name = name,
            Email = email.ToLowerInvariant(),
            PasswordHash = passwordHash,
            Phone = phone,
            UserType = UserType.Receptionist,
        };
    }

    public void UpdateProfile(string name, string phone, string? photoUrl)
    {
        Name = name;
        Phone = phone;
        if (photoUrl != null) ProfilePhotoUrl = photoUrl;
        SetUpdated();
    }

    public void SetRefreshToken(string token, DateTime expiry)
    {
        RefreshToken = token;
        RefreshTokenExpiry = expiry;
        SetUpdated();
    }

    public void ClearRefreshToken()
    {
        RefreshToken = null;
        RefreshTokenExpiry = null;
        SetUpdated();
    }

    public void SetGoogleId(string googleId) => GoogleId = googleId;

    public void SetPasswordHash(string passwordHash)
    {
        PasswordHash = passwordHash;
        SetUpdated();
    }
}
