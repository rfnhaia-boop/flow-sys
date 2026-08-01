using BarberShop.Application.OperationalJourneys;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using BarberShop.Infrastructure.Data;
using BarberShop.Infrastructure.Repositories;

namespace BarberShop.Tests;

public class OperationalJourneyHandlersTests
{
    private static (OpenOperationalJourneyHandler Open, GetCurrentOperationalJourneyHandler Current) BuildHandlers(AppDbContext db)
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
            new GetCurrentOperationalJourneyHandler(access, journeys));
    }

    [Fact]
    public async Task GetCurrent_retorna_null_quando_nao_existe_jornada_ativa()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var (open, current) = BuildHandlers(db);

        var result = await current.HandleAsync(new GetCurrentOperationalJourneyQuery(barber.UserId));

        Assert.Null(result);
    }

    [Fact]
    public async Task Open_cria_jornada_e_GetCurrent_retorna_a_mesma_jornada()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var (open, current) = BuildHandlers(db);

        var created = await open.HandleAsync(new OpenOperationalJourneyCommand(barber.UserId, 100m, "Caixa conferido"));
        var currentJourney = await current.HandleAsync(new GetCurrentOperationalJourneyQuery(barber.UserId));

        Assert.Equal(OperationalJourneyStatus.Active.ToString(), created.Status);
        Assert.Equal(100m, created.OpeningCashAmount);
        Assert.NotNull(currentJourney);
        Assert.Equal(created.Id, currentJourney!.Id);
    }

    [Fact]
    public async Task Open_aceita_valor_zero_e_rejeita_valor_negativo()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var (open, _) = BuildHandlers(db);

        var zero = await open.HandleAsync(new OpenOperationalJourneyCommand(barber.UserId, 0, null));
        Assert.Equal(0m, zero.OpeningCashAmount);

        var exception = await Assert.ThrowsAsync<OperationalJourneyValidationException>(() =>
            open.HandleAsync(new OpenOperationalJourneyCommand(barber.UserId, -0.01m, null)));
        Assert.Contains("não pode ser negativo", exception.Message);
    }

    [Fact]
    public async Task Open_rejeita_segunda_abertura_na_mesma_barbearia()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var (open, _) = BuildHandlers(db);

        await open.HandleAsync(new OpenOperationalJourneyCommand(barber.UserId, 10m, null));

        await Assert.ThrowsAsync<OperationalJourneyAlreadyActiveException>(() =>
            open.HandleAsync(new OpenOperationalJourneyCommand(barber.UserId, 20m, null)));
    }

    [Fact]
    public async Task Open_recepcionista_com_vinculo_ativo_abre_para_a_barbearia_vinculada()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var receptionist = await TestFixture.SeedReceptionistAsync(db, barber.Id);
        var (open, _) = BuildHandlers(db);

        var journey = await open.HandleAsync(new OpenOperationalJourneyCommand(receptionist.Id, 25m, null));

        Assert.Equal(barber.Id, journey.BarberProfileId);
        Assert.Equal(receptionist.Id, journey.OpenedByUserId);
    }

    [Fact]
    public async Task Open_bloqueia_profissional_e_cliente()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var professionalUser = User.CreateProfessional("Profissional", $"pro-{Guid.NewGuid():N}@test.com", "hash", "11900000000");
        db.Users.Add(professionalUser);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        await db.SaveChangesAsync();
        var (open, _) = BuildHandlers(db);

        await Assert.ThrowsAsync<OperationalJourneyForbiddenException>(() =>
            open.HandleAsync(new OpenOperationalJourneyCommand(professionalUser.Id, 0, null)));
        await Assert.ThrowsAsync<OperationalJourneyForbiddenException>(() =>
            open.HandleAsync(new OpenOperationalJourneyCommand(clientUserId, 0, null)));
    }
}
