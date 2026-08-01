using BarberShop.Application.OperationalJourneys;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;

namespace BarberShop.Tests;

public class OperationalReadinessAndTenantIsolationTests
{
    [Fact]
    public async Task Readiness_rejeita_modo_equipe_sem_profissional_ativo()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, _) = await TestFixture.SeedShopAsync(db);

        var errors = OperationalReadinessValidator.Validate(barber, isSoloOperation: false, hasActiveProfessional: false);

        Assert.Contains(errors, error => error.Contains("profissional ativo", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task Readiness_aceita_configuracao_solo_completa()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, _) = await TestFixture.SeedShopAsync(db);

        var errors = OperationalReadinessValidator.Validate(barber, isSoloOperation: true, hasActiveProfessional: false);

        Assert.Empty(errors);
    }

    [Fact]
    public async Task Venda_de_produto_nao_pode_alterar_estoque_de_outra_barbearia()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);
        var (barber, shopService) = await TestFixture.SeedShopAsync(db);
        var (otherBarber, _) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(
            db, clientProfileId, barber.Id, shopService.Id, DateTime.UtcNow, shopService.DurationMinutes, null);
        var foreignProduct = Product.Create(
            "Produto externo", null, 25m, ProductCategory.Cuidados, null, 3, otherBarber.Id);
        db.Products.Add(foreignProduct);
        await db.SaveChangesAsync();

        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            service.SellProductAsync(appointment.Id, barber.UserId, foreignProduct.Id));

        Assert.Equal(3, foreignProduct.Stock);
        Assert.Empty(db.AppointmentUpsellItems.Where(item => item.AppointmentId == appointment.Id));
    }
}
