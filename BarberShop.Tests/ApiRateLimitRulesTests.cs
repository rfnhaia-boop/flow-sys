using BarberShop.Infrastructure.Services;

namespace BarberShop.Tests;

public class ApiRateLimitRulesTests
{
    [Theory]
    [InlineData("POST", "/api/auth/login", 10)]
    [InlineData("POST", "/api/auth/register/client", 5)]
    [InlineData("POST", "/api/auth/register/barber", 5)]
    [InlineData("POST", "/api/auth/refresh", 30)]
    [InlineData("GET", "/api/appointments/slots", 60)]
    [InlineData("POST", "/api/appointments", 10)]
    [InlineData("GET", "/api/store/products", 120)]
    public void Resolve_aplica_o_limite_aprovado(string method, string path, int expectedPermitLimit)
    {
        var rule = ApiRateLimitRules.Resolve(method, path);

        Assert.NotNull(rule);
        Assert.Equal(expectedPermitLimit, rule.PermitLimit);
    }
}
