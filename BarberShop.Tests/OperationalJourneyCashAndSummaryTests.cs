using BarberShop.Application.OperationalJourneys;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using BarberShop.Infrastructure.Data;
using BarberShop.Infrastructure.Repositories;

namespace BarberShop.Tests;

public class OperationalJourneyCashAndSummaryTests
{
    private static (OpenOperationalJourneyHandler Open, OperationalCashMovementHandler Cash, OperationalJourneySummaryService Summary) BuildHandlers(AppDbContext db)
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
            new OperationalCashMovementHandler(access, journeys, new BaseRepository<OperationalCashMovement>(db), new UnitOfWork(db)),
            new OperationalJourneySummaryService(access, journeys, new AppointmentRepository(db)));
    }

    [Fact]
    public async Task Summary_jornada_vazia_reflete_apenas_caixa_de_abertura()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var (open, _, summary) = BuildHandlers(db);
        await open.HandleAsync(new OpenOperationalJourneyCommand(barber.UserId, 100m, null));

        var result = await summary.GetCurrentAsync(new GetOperationalJourneySummaryQuery(barber.UserId));

        Assert.Equal(0, result.TotalAppointments);
        Assert.Equal(0m, result.TotalRevenue);
        Assert.Equal(100m, result.ExpectedCashAmount);
    }

    [Fact]
    public async Task Summary_calcula_receita_clientes_e_profissionais_com_dados_reais()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, service) = await TestFixture.SeedShopAsync(db);
        var professional = await TestFixture.AddProfessionalAsync(db, barber.Id, "Profissional");
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var (open, _, summary) = BuildHandlers(db);
        await open.HandleAsync(new OpenOperationalJourneyCommand(barber.UserId, 0m, null));

        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, service.Id, DateTime.UtcNow, service.DurationMinutes, professional.Id, AppointmentStatus.Completed);
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, service.Id, DateTime.UtcNow, service.DurationMinutes, professional.Id, AppointmentStatus.InProgress);

        var result = await summary.GetCurrentAsync(new GetOperationalJourneySummaryQuery(barber.UserId));

        Assert.Equal(2, result.TotalAppointments);
        Assert.Equal(1, result.CompletedAppointments);
        Assert.Equal(service.Price, result.TotalRevenue);
        Assert.Equal(1, result.CustomersServed);
        Assert.Equal(1, result.ProfessionalsActive);
    }

    [Fact]
    public async Task Cash_cria_entrada_e_retirada_e_atualiza_caixa_esperado()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var (open, cash, summary) = BuildHandlers(db);
        await open.HandleAsync(new OpenOperationalJourneyCommand(barber.UserId, 100m, null));

        var entry = await cash.CreateAsync(new CreateOperationalCashMovementCommand(barber.UserId, "ENTRY", 50m, "Reforço"));
        var withdrawal = await cash.CreateAsync(new CreateOperationalCashMovementCommand(barber.UserId, "WITHDRAWAL", 20m, "Sangria"));
        var movements = await cash.GetCurrentAsync(new GetOperationalCashMovementsQuery(barber.UserId));
        var result = await summary.GetCurrentAsync(new GetOperationalJourneySummaryQuery(barber.UserId));

        Assert.Equal("ENTRY", entry.Type);
        Assert.Equal("WITHDRAWAL", withdrawal.Type);
        Assert.Equal(2, movements.Count);
        Assert.Equal(50m, result.TotalEntries);
        Assert.Equal(20m, result.TotalWithdrawals);
        Assert.Equal(130m, result.ExpectedCashAmount);
    }

    [Fact]
    public async Task Cash_rejeita_valor_invalido_sem_jornada_ativa_e_usuario_sem_permissao()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var (open, cash, _) = BuildHandlers(db);

        await Assert.ThrowsAsync<OperationalJourneyNotFoundException>(() =>
            cash.CreateAsync(new CreateOperationalCashMovementCommand(barber.UserId, "ENTRY", 1m, "Reforço")));

        await open.HandleAsync(new OpenOperationalJourneyCommand(barber.UserId, 0m, null));

        await Assert.ThrowsAsync<OperationalJourneyValidationException>(() =>
            cash.CreateAsync(new CreateOperationalCashMovementCommand(barber.UserId, "ENTRY", 0m, "Reforço")));
        await Assert.ThrowsAsync<OperationalJourneyForbiddenException>(() =>
            cash.CreateAsync(new CreateOperationalCashMovementCommand(clientUserId, "ENTRY", 1m, "Reforço")));
    }

    [Fact]
    public async Task Cash_rejeita_jornada_encerrada_por_ausencia_de_jornada_ativa()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var (open, cash, _) = BuildHandlers(db);
        var journey = await open.HandleAsync(new OpenOperationalJourneyCommand(barber.UserId, 0m, null));
        var entity = await db.OperationalJourneys.FindAsync(journey.Id);
        db.Entry(entity!).Property(nameof(OperationalJourney.Status)).CurrentValue = OperationalJourneyStatus.Ended;
        await db.SaveChangesAsync();

        await Assert.ThrowsAsync<OperationalJourneyNotFoundException>(() =>
            cash.CreateAsync(new CreateOperationalCashMovementCommand(barber.UserId, "ENTRY", 1m, "Reforço")));
    }
}
