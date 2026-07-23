using BarberShop.Application.DTOs;

namespace BarberShop.Tests;

// Entrega 3, Bloco 1.5/1.6 — folga de um dia e férias por intervalo (mesma entidade DayOff).
public class DayOffTests
{
    private static DateTime Brt(int hour, int minute = 0)
        => TestFixture.TestDate + TimeSpan.FromHours(hour) + TimeSpan.FromMinutes(minute) + TimeSpan.FromHours(3);

    [Fact]
    public async Task Slots_ComFolgaGeralNoDia_FicaVazio()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        await TestFixture.SeedDayOffAsync(db, barber.Id, TestFixture.TestDate, reason: "Feriado");

        var slots = (await service.GetAvailableSlotsAsync(barber.Id, svc.Id, TestFixture.TestDate)).ToList();

        Assert.Empty(slots);
    }

    [Fact]
    public async Task Slots_ComFolgaDeUmProfissional_SoAfetaEle()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var proDeFolga = await TestFixture.AddProfessionalAsync(db, barber.Id, "De Folga");
        var proTrabalhando = await TestFixture.AddProfessionalAsync(db, barber.Id, "Trabalhando");
        await TestFixture.SeedDayOffAsync(db, barber.Id, TestFixture.TestDate, professionalId: proDeFolga.Id);

        var slotsFolga = (await service.GetAvailableSlotsAsync(barber.Id, svc.Id, TestFixture.TestDate, proDeFolga.Id)).ToList();
        var slotsTrabalhando = (await service.GetAvailableSlotsAsync(barber.Id, svc.Id, TestFixture.TestDate, proTrabalhando.Id)).ToList();

        Assert.Empty(slotsFolga);
        Assert.Contains(slotsTrabalhando, s => s.DateTime == Brt(9, 0) && s.IsAvailable);
    }

    [Fact]
    public async Task Slots_ComFeriasDeVariosDias_BloqueiaTodoOIntervalo()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "De Férias");
        var nextDay = TestFixture.TestDate.AddDays(1);
        await TestFixture.SeedAvailabilityDayAsync(db, barber.Id, null, (Domain.Enums.DayOfWeekEnum)nextDay.DayOfWeek,
            [(TimeSpan.FromHours(8), TimeSpan.FromHours(18))]);

        // Férias cobrindo os dois dias — uma linha só, não uma folga por dia.
        await TestFixture.SeedDayOffAsync(db, barber.Id, TestFixture.TestDate, nextDay, professionalId: pro.Id, reason: "Férias");

        var slotsDia1 = (await service.GetAvailableSlotsAsync(barber.Id, svc.Id, TestFixture.TestDate, pro.Id)).ToList();
        var slotsDia2 = (await service.GetAvailableSlotsAsync(barber.Id, svc.Id, nextDay, pro.Id)).ToList();

        Assert.Empty(slotsDia1);
        Assert.Empty(slotsDia2);
    }

    [Fact]
    public async Task CreateGeneral_ApareceEmGetGeneral()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildDayOffService(db);
        var (barber, _) = await TestFixture.SeedShopAsync(db);

        await service.CreateGeneralAsync(barber.Id, new CreateDayOffDto(TestFixture.TestDate, null, "Feriado"));
        var list = await service.GetGeneralAsync(barber.Id);

        Assert.Single(list);
        Assert.Null(list[0].ProfessionalId);
    }

    [Fact]
    public async Task CreateProfessional_ApareceSoNaListaDoProfissional()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildDayOffService(db);
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Ana");

        await service.CreateProfessionalAsync(barber.Id, pro.Id, new CreateDayOffDto(TestFixture.TestDate, null, "Consulta médica"));

        var proList = await service.GetProfessionalAsync(barber.Id, pro.Id);
        var generalList = await service.GetGeneralAsync(barber.Id);

        Assert.Single(proList);
        Assert.Empty(generalList);
    }

    [Fact]
    public async Task Delete_RemoveOBloqueio()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildDayOffService(db);
        var (barber, _) = await TestFixture.SeedShopAsync(db);

        var created = await service.CreateGeneralAsync(barber.Id, new CreateDayOffDto(TestFixture.TestDate, null, null));
        await service.DeleteAsync(barber.Id, created.Id);

        var list = await service.GetGeneralAsync(barber.Id);
        Assert.Empty(list);
    }

    [Fact]
    public async Task CreateProfessional_DeOutraBarbearia_LancaKeyNotFound()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildDayOffService(db);
        var (barberA, _) = await TestFixture.SeedShopAsync(db);
        var (barberB, _) = await TestFixture.SeedShopAsync(db);
        var proDaOutraBarbearia = await TestFixture.AddProfessionalAsync(db, barberB.Id, "Intruso");

        await Assert.ThrowsAsync<KeyNotFoundException>(() =>
            service.CreateProfessionalAsync(barberA.Id, proDaOutraBarbearia.Id, new CreateDayOffDto(TestFixture.TestDate, null, null)));
    }

    [Fact]
    public async Task Delete_DeOutraBarbearia_LancaKeyNotFound()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildDayOffService(db);
        var (barberA, _) = await TestFixture.SeedShopAsync(db);
        var (barberB, _) = await TestFixture.SeedShopAsync(db);

        var created = await service.CreateGeneralAsync(barberB.Id, new CreateDayOffDto(TestFixture.TestDate, null, null));

        await Assert.ThrowsAsync<KeyNotFoundException>(() => service.DeleteAsync(barberA.Id, created.Id));
    }
}
