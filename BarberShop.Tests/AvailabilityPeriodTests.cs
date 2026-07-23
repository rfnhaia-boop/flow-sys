namespace BarberShop.Tests;

// Entrega 3, Bloco 1.3 — múltiplos períodos no mesmo dia (Availability + AvailabilityPeriod).
public class AvailabilityPeriodTests
{
    // Availability.Periods são cadastrados em horário de Brasília (UTC-3); os slots retornados
    // vêm em UTC (+3h) — mesma convenção já usada em AppointmentAvailabilityTests/AppointmentCancelTests.
    private static DateTime Brt(int hour, int minute = 0)
        => TestFixture.TestDate + TimeSpan.FromHours(hour) + TimeSpan.FromMinutes(minute) + TimeSpan.FromHours(3);

    [Fact]
    public async Task Slots_ComManhaETarde_GeraSlotsNosDoisPeriodosSemHorarioNoAlmoco()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db, serviceDurationMinutes: 30);
        // Sobrescreve a grade padrão (um período só) por manhã+tarde com almoço 12h-13h30.
        db.Availabilities.RemoveRange(db.Availabilities);
        await db.SaveChangesAsync();
        await TestFixture.SeedAvailabilityDayAsync(db, barber.Id, null, TestFixture.TestDayOfWeek,
            [(TimeSpan.FromHours(8), TimeSpan.FromHours(12)), (TimeSpan.FromHours(13.5), TimeSpan.FromHours(18))]);

        var slots = (await service.GetAvailableSlotsAsync(barber.Id, svc.Id, TestFixture.TestDate)).ToList();

        // 11:30 é o último início válido da manhã (11:30+30min=12:00 = fim do período).
        Assert.Contains(slots, s => s.DateTime == Brt(11, 30) && s.IsAvailable);
        // Nada durante o almoço (12:00 até 13:00, o próximo múltiplo de 30min antes de 13:30).
        Assert.DoesNotContain(slots, s => s.DateTime == Brt(12, 0));
        Assert.DoesNotContain(slots, s => s.DateTime == Brt(13, 0));
        // 13:30 é o primeiro horário da tarde.
        Assert.Contains(slots, s => s.DateTime == Brt(13, 30) && s.IsAvailable);
        // 17:30 é o último início válido da tarde (17:30+30min=18:00 = fim do período).
        Assert.Contains(slots, s => s.DateTime == Brt(17, 30) && s.IsAvailable);
        Assert.DoesNotContain(slots, s => s.DateTime == Brt(18, 0));
    }

    [Fact]
    public async Task Slots_ServicoQueAtravessariaOAlmoco_NaoAparece()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        // Serviço de 60min, manhã terminando às 12:00 — um início às 11:30 terminaria às 12:30,
        // atravessando pro período da tarde. Não pode aparecer como disponível.
        var (barber, svc) = await TestFixture.SeedShopAsync(db, serviceDurationMinutes: 60);
        db.Availabilities.RemoveRange(db.Availabilities);
        await db.SaveChangesAsync();
        await TestFixture.SeedAvailabilityDayAsync(db, barber.Id, null, TestFixture.TestDayOfWeek,
            [(TimeSpan.FromHours(8), TimeSpan.FromHours(12)), (TimeSpan.FromHours(13.5), TimeSpan.FromHours(18))]);

        var slots = (await service.GetAvailableSlotsAsync(barber.Id, svc.Id, TestFixture.TestDate)).ToList();

        Assert.DoesNotContain(slots, s => s.DateTime == Brt(11, 30));
        // O último início válido da manhã pra um serviço de 60min é 11:00 (termina exatamente às 12:00).
        Assert.Contains(slots, s => s.DateTime == Brt(11, 0) && s.IsAvailable);
    }

    [Fact]
    public async Task Profissional_SemOverride_HerdaGradeGeralNoCalculoDeSlots()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db); // grade geral 08-18, um período
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Sem Override");

        var slots = (await service.GetAvailableSlotsAsync(barber.Id, svc.Id, TestFixture.TestDate, pro.Id)).ToList();

        Assert.Contains(slots, s => s.DateTime == Brt(9, 0) && s.IsAvailable);
        Assert.DoesNotContain(slots, s => s.DateTime == Brt(19, 0)); // fora da grade geral
    }

    [Fact]
    public async Task Profissional_ComOverridePropio_UsaGradeIndividualNoCalculoDeSlots()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db); // grade geral 08-18
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Com Override");
        // Override individual: só de manhã, 08:00-11:00.
        await TestFixture.SeedAvailabilityDayAsync(db, barber.Id, pro.Id, TestFixture.TestDayOfWeek,
            [(TimeSpan.FromHours(8), TimeSpan.FromHours(11))]);

        var slots = (await service.GetAvailableSlotsAsync(barber.Id, svc.Id, TestFixture.TestDate, pro.Id)).ToList();

        Assert.Contains(slots, s => s.DateTime == Brt(9, 0) && s.IsAvailable);
        Assert.DoesNotContain(slots, s => s.DateTime >= Brt(11, 0)); // não usa mais a grade geral (08-18)
    }

    [Fact]
    public async Task Profissional_ComOverrideFechado_NaoHerdaGradeGeral()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db); // grade geral 08-18
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Fechado");
        // Override explícito de "não trabalha" nesse dia — sem períodos.
        await TestFixture.SeedAvailabilityDayAsync(db, barber.Id, pro.Id, TestFixture.TestDayOfWeek, [], isWorking: false);

        var slots = (await service.GetAvailableSlotsAsync(barber.Id, svc.Id, TestFixture.TestDate, pro.Id)).ToList();

        Assert.Empty(slots); // não herda a grade geral, mesmo ela estando aberta
    }
}
