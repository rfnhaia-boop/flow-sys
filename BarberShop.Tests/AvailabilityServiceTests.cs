using BarberShop.Application.DTOs;

namespace BarberShop.Tests;

// Entrega 3, Bloco 1.2 — API de disponibilidade individual (herança por dia, Source, PUT/DELETE
// transacionais) e Bloco 1.3 — validações de período.
public class AvailabilityServiceTests
{
    private static SetAvailabilityDayDto Day(string dayOfWeek, bool isWorking, params (string Start, string End)[] periods)
        => new(dayOfWeek, isWorking, 30, periods.Select(p => new AvailabilityPeriodDto(p.Start, p.End)).ToList());

    [Fact]
    public async Task GetGeneral_RetornaOsSeteDiasComSourceGeneral()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var svc = TestFixture.BuildAvailabilityService(db);
        var (barber, _) = await TestFixture.SeedShopAsync(db);

        var days = await svc.GetGeneralAsync(barber.Id);

        Assert.Equal(7, days.Count);
        Assert.All(days, d => Assert.Equal("General", d.Source));
    }

    [Fact]
    public async Task GetProfessional_SemOverride_RetornaSourceInheritedComGradeGeral()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var svc = TestFixture.BuildAvailabilityService(db);
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Herdando");

        var days = await svc.GetProfessionalAsync(barber.Id, pro.Id);
        var testDay = days.Single(d => d.DayOfWeek == TestFixture.TestDayOfWeek.ToString());

        Assert.Equal("Inherited", testDay.Source);
        Assert.True(testDay.IsWorking);
        Assert.Single(testDay.Periods);
        Assert.Equal("08:00", testDay.Periods[0].StartTime);
    }

    [Fact]
    public async Task SetProfessional_CriaOverride_GetPassaARetornarSourceCustom()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var svc = TestFixture.BuildAvailabilityService(db);
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Vai Customizar");

        await svc.SetProfessionalAsync(barber.Id, pro.Id, [Day(TestFixture.TestDayOfWeek.ToString(), true, ("09:00", "17:00"))]);

        var days = await svc.GetProfessionalAsync(barber.Id, pro.Id);
        var testDay = days.Single(d => d.DayOfWeek == TestFixture.TestDayOfWeek.ToString());

        Assert.Equal("Custom", testDay.Source);
        Assert.Equal("09:00", testDay.Periods[0].StartTime);
        Assert.Equal("17:00", testDay.Periods[0].EndTime);
    }

    [Fact]
    public async Task SetProfessional_DiaOmitidoNaListaEnviada_VoltaAHerdar()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var svc = TestFixture.BuildAvailabilityService(db);
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Sabado Custom");

        // Primeiro PUT: segunda customizada.
        await svc.SetProfessionalAsync(barber.Id, pro.Id, [Day(TestFixture.TestDayOfWeek.ToString(), true, ("09:00", "17:00"))]);
        // Segundo PUT: lista vazia (nenhum dia enviado) — o dia antes customizado deve voltar a herdar.
        await svc.SetProfessionalAsync(barber.Id, pro.Id, []);

        var days = await svc.GetProfessionalAsync(barber.Id, pro.Id);
        var testDay = days.Single(d => d.DayOfWeek == TestFixture.TestDayOfWeek.ToString());

        Assert.Equal("Inherited", testDay.Source);
        Assert.Equal("08:00", testDay.Periods[0].StartTime); // voltou pra grade geral
    }

    [Fact]
    public async Task DeleteProfessionalOverrides_RemoveTudoEVoltaAHerdarIntegralmente()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var svc = TestFixture.BuildAvailabilityService(db);
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Vai Restaurar");

        await svc.SetProfessionalAsync(barber.Id, pro.Id, [Day(TestFixture.TestDayOfWeek.ToString(), true, ("09:00", "17:00"))]);
        await svc.DeleteProfessionalOverridesAsync(barber.Id, pro.Id);

        var days = await svc.GetProfessionalAsync(barber.Id, pro.Id);
        Assert.All(days, d => Assert.Equal("Inherited", d.Source));
    }

    [Fact]
    public async Task SetGeneral_PeriodosSobrepostos_LancaErroENaoAlteraNada()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var svc = TestFixture.BuildAvailabilityService(db);
        var (barber, _) = await TestFixture.SeedShopAsync(db);

        var overlapping = Day(TestFixture.TestDayOfWeek.ToString(), true, ("08:00", "12:00"), ("11:00", "18:00"));

        await Assert.ThrowsAsync<InvalidOperationException>(() => svc.SetGeneralAsync(barber.Id, [overlapping]));

        var days = await svc.GetGeneralAsync(barber.Id);
        var testDay = days.Single(d => d.DayOfWeek == TestFixture.TestDayOfWeek.ToString());
        Assert.Equal("08:00", testDay.Periods[0].StartTime); // grade original preservada
    }

    [Fact]
    public async Task SetGeneral_DiaFechadoComPeriodos_LancaErro()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var svc = TestFixture.BuildAvailabilityService(db);
        var (barber, _) = await TestFixture.SeedShopAsync(db);

        var closedWithPeriods = new SetAvailabilityDayDto(TestFixture.TestDayOfWeek.ToString(), false, 30, [new AvailabilityPeriodDto("08:00", "12:00")]);

        await Assert.ThrowsAsync<InvalidOperationException>(() => svc.SetGeneralAsync(barber.Id, [closedWithPeriods]));
    }

    [Fact]
    public async Task SetGeneral_DiaAbertoSemPeriodos_LancaErro()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var svc = TestFixture.BuildAvailabilityService(db);
        var (barber, _) = await TestFixture.SeedShopAsync(db);

        var openWithoutPeriods = Day(TestFixture.TestDayOfWeek.ToString(), true);

        await Assert.ThrowsAsync<InvalidOperationException>(() => svc.SetGeneralAsync(barber.Id, [openWithoutPeriods]));
    }

    [Fact]
    public async Task SetProfessional_DeOutraBarbearia_LancaKeyNotFound()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var svc = TestFixture.BuildAvailabilityService(db);
        var (barberA, _) = await TestFixture.SeedShopAsync(db);
        var (barberB, _) = await TestFixture.SeedShopAsync(db);
        var proDeB = await TestFixture.AddProfessionalAsync(db, barberB.Id, "Da Outra Barbearia");

        await Assert.ThrowsAsync<KeyNotFoundException>(
            () => svc.SetProfessionalAsync(barberA.Id, proDeB.Id, [Day(TestFixture.TestDayOfWeek.ToString(), true, ("09:00", "17:00"))]));
    }

    [Fact]
    public async Task GetProfessional_DeOutraBarbearia_LancaKeyNotFound()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var svc = TestFixture.BuildAvailabilityService(db);
        var (barberA, _) = await TestFixture.SeedShopAsync(db);
        var (barberB, _) = await TestFixture.SeedShopAsync(db);
        var proDeB = await TestFixture.AddProfessionalAsync(db, barberB.Id, "Da Outra Barbearia");

        await Assert.ThrowsAsync<KeyNotFoundException>(() => svc.GetProfessionalAsync(barberA.Id, proDeB.Id));
    }
}
