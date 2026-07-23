namespace BarberShop.Application.Interfaces;

public sealed record GoogleIdentity(string Subject, string Email, string Name, string? Picture);

public interface IGoogleIdTokenValidator
{
    Task<GoogleIdentity> ValidateAsync(string idToken, CancellationToken ct = default);
}
