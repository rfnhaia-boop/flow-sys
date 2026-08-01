namespace BarberShop.Infrastructure.Services;

public sealed record RateLimitRule(string Name, int PermitLimit)
{
    public static readonly TimeSpan Window = TimeSpan.FromMinutes(1);
}

public static class ApiRateLimitRules
{
    public static RateLimitRule? Resolve(string method, string path)
    {
        if (method.Equals("POST", StringComparison.OrdinalIgnoreCase))
        {
            if (path.Equals("/api/auth/register/client", StringComparison.OrdinalIgnoreCase) ||
                path.Equals("/api/auth/register/barber", StringComparison.OrdinalIgnoreCase))
                return new RateLimitRule("registration", 5);

            if (path.Equals("/api/auth/login", StringComparison.OrdinalIgnoreCase) ||
                path.Equals("/api/auth/google", StringComparison.OrdinalIgnoreCase))
                return new RateLimitRule("login", 10);

            if (path.Equals("/api/auth/refresh", StringComparison.OrdinalIgnoreCase))
                return new RateLimitRule("refresh", 30);

            if (path.Equals("/api/appointments", StringComparison.OrdinalIgnoreCase))
                return new RateLimitRule("appointment-create", 10);
        }

        if (method.Equals("GET", StringComparison.OrdinalIgnoreCase))
        {
            if (path.Equals("/api/appointments/slots", StringComparison.OrdinalIgnoreCase))
                return new RateLimitRule("public-slots", 60);

            if (IsPublicCatalogPath(path))
                return new RateLimitRule("public-catalog", 120);
        }

        return null;
    }

    private static bool IsPublicCatalogPath(string path) =>
        path.StartsWith("/api/store/info", StringComparison.OrdinalIgnoreCase) ||
        path.StartsWith("/api/store/products", StringComparison.OrdinalIgnoreCase) ||
        path.StartsWith("/api/barbers", StringComparison.OrdinalIgnoreCase) ||
        path.StartsWith("/api/posts", StringComparison.OrdinalIgnoreCase) ||
        path.StartsWith("/api/ranking", StringComparison.OrdinalIgnoreCase);
}
