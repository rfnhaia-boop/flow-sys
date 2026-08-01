using BarberShop.Application.OperationalJourneys;
using BarberShop.Domain.Entities;
using BarberShop.Infrastructure.Data;
using BarberShop.Infrastructure.Repositories;

namespace BarberShop.Tests;

public class OperationalJourneyClosingTests
{
    private static (OpenOperationalJourneyHandler Open, CloseOperationalJourneyHandler Close, OperationalCashMovementHandler Cash) BuildHandlers(AppDbContext db)
    {
        var access = new OperationalJourneyAccessResolver(
            new UserRepository(db),
            new BarberRepository(db),
            new BaseRepository<BarberStaffMembership>(db),
            new BaseRepository<Professional>(db));
        var journeys = new OperationalJourneyRepository(db);
        var barbers = new BarberRepository(db);
        var users = new UserRepository(db);

        return (
            new OpenOperationalJourneyHandler(access, journeys, barbers, users, new BaseRepository<Professional>(db), new UnitOfWork(db)),
            new CloseOperationalJourneyHandler(access, journeys, barbers, users, new UnitOfWork(db)),
            new OperationalCashMovementHandler(access, journeys, new BaseRepository<OperationalCashMovement>(db), new UnitOfWork(db)));
    }

    [Fact]
    public async Task Close_persiste_valores_oficiais_com_diferenca_zero()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var (open, close, cash) = BuildHandlers(db);
        await open.HandleAsync(new OpenOperationalJourneyCommand(barber.UserId, 100m, null));
        await cash.CreateAsync(new CreateOperationalCashMovementCommand(barber.UserId, "ENTRY", 50m, "Reforço"));
        await cash.CreateAsync(new CreateOperationalCashMovementCommand(barber.UserId, "WITHDRAWAL", 20m, "Sangria"));

        var result = await close.HandleAsync(new CloseOperationalJourneyCommand(barber.UserId, 130m, "Conferido", null));

        Assert.Equal("Ended", result.Status);
        Assert.Equal(130m, result.ExpectedCashAmount);
        Assert.Equal(130m, result.CountedCashAmount);
        Assert.Equal(0m, result.CashDifference);
        Assert.NotEqual(default, result.ClosedAt);
        Assert.Equal(barber.UserId, result.ClosedByUserId);
    }

    [Fact]
    public async Task Close_exige_justificativa_para_diferenca_positiva_ou_negativa_e_mantem_jornada_ativa_no_erro()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var (open, close, _) = BuildHandlers(db);
        await open.HandleAsync(new OpenOperationalJourneyCommand(barber.UserId, 100m, null));

        await Assert.ThrowsAsync<CashDifferenceJustificationRequiredException>(() =>
            close.HandleAsync(new CloseOperationalJourneyCommand(barber.UserId, 110m, null, null)));
        var positive = await close.HandleAsync(new CloseOperationalJourneyCommand(barber.UserId, 110m, null, "Troco contado"));

        Assert.Equal(10m, positive.CashDifference);
        Assert.Equal("Troco contado", positive.ClosingJustification);
    }

    [Fact]
    public async Task Close_registra_diferenca_negativa_com_justificativa()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var (open, close, _) = BuildHandlers(db);
        await open.HandleAsync(new OpenOperationalJourneyCommand(barber.UserId, 100m, null));

        var result = await close.HandleAsync(new CloseOperationalJourneyCommand(barber.UserId, 90m, null, "Sangria não registrada"));

        Assert.Equal(-10m, result.CashDifference);
        Assert.Equal("Sangria não registrada", result.ClosingJustification);
    }

    [Fact]
    public async Task Close_rejeita_valor_negativo_jornada_inexistente_e_usuario_sem_permissao()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var (open, close, _) = BuildHandlers(db);

        await Assert.ThrowsAsync<OperationalJourneyNotFoundException>(() =>
            close.HandleAsync(new CloseOperationalJourneyCommand(barber.UserId, 0m, null, null)));
        await open.HandleAsync(new OpenOperationalJourneyCommand(barber.UserId, 0m, null));
        await Assert.ThrowsAsync<InvalidCountedCashAmountException>(() =>
            close.HandleAsync(new CloseOperationalJourneyCommand(barber.UserId, -0.01m, null, null)));
        await Assert.ThrowsAsync<OperationalJourneyForbiddenException>(() =>
            close.HandleAsync(new CloseOperationalJourneyCommand(clientUserId, 0m, null, null)));
    }

    [Fact]
    public async Task Close_impede_segundo_fechamento_e_novos_movimentos()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var (open, close, cash) = BuildHandlers(db);
        await open.HandleAsync(new OpenOperationalJourneyCommand(barber.UserId, 0m, null));
        await close.HandleAsync(new CloseOperationalJourneyCommand(barber.UserId, 0m, null, null));

        await Assert.ThrowsAsync<OperationalJourneyAlreadyEndedException>(() =>
            close.HandleAsync(new CloseOperationalJourneyCommand(barber.UserId, 0m, null, null)));
        await Assert.ThrowsAsync<OperationalJourneyNotFoundException>(() =>
            cash.CreateAsync(new CreateOperationalCashMovementCommand(barber.UserId, "ENTRY", 1m, "Reforço")));
    }
}
