using BarberShop.Application.DTOs;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;

namespace BarberShop.Tests;

// Entrega 3, Bloco 1.7 — bloqueio de intervalo específico (reunião, manutenção etc.), não um
// agendamento fake. Precisa entrar nas mesmas checagens de conflito que Appointment já usa.
public class ScheduleBlockTests
{
    private static DateTime Brt(int hour, int minute = 0)
        => TestFixture.TestDate + TimeSpan.FromHours(hour) + TimeSpan.FromMinutes(minute) + TimeSpan.FromHours(3);

    [Fact]
    public async Task Slots_ComBloqueioParcial_SoOIntervaloBloqueadoFicaIndisponivel()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db); // grade geral 08-18
        await TestFixture.SeedScheduleBlockAsync(db, barber.Id, Brt(10, 0), Brt(11, 0), reason: "Reunião");

        var slots = (await service.GetAvailableSlotsAsync(barber.Id, svc.Id, TestFixture.TestDate)).ToList();

        Assert.Contains(slots, s => s.DateTime == Brt(9, 30) && s.IsAvailable);
        Assert.Contains(slots, s => s.DateTime == Brt(10, 0) && !s.IsAvailable);
        Assert.Contains(slots, s => s.DateTime == Brt(10, 30) && !s.IsAvailable);
        Assert.Contains(slots, s => s.DateTime == Brt(11, 0) && s.IsAvailable);
    }

    [Fact]
    public async Task CreateAppointment_ComProfissionalBloqueado_LancaErro()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Bloqueado");
        await TestFixture.SeedScheduleBlockAsync(db, barber.Id, Brt(10, 0), Brt(11, 0), professionalId: pro.Id);

        var clientUserId = await TestFixture.CreateClientUserAsync(db);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CreateAsync(
            clientUserId,
            new CreateAppointmentDto(barber.Id, svc.Id, Brt(10, 0), null, null, pro.Id, null),
            CancellationToken.None));
    }

    [Fact]
    public async Task CreateWalkIn_ComBloqueioAgora_LancaErro()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Bloqueado Agora");
        var now = DateTime.UtcNow;
        await TestFixture.SeedScheduleBlockAsync(db, barber.Id, now.AddMinutes(-5), now.AddMinutes(30), professionalId: pro.Id);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CreateWalkInAsync(
            barber.UserId,
            new CreateWalkInAppointmentDto("Walk-in", "11977776666", svc.Id, null, pro.Id),
            CancellationToken.None));
    }

    [Fact]
    public async Task AssignProfessional_ComBloqueio_LancaErro()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var proOriginal = await TestFixture.AddProfessionalAsync(db, barber.Id, "Original");
        var proBloqueado = await TestFixture.AddProfessionalAsync(db, barber.Id, "Bloqueado");

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id,
            Brt(10, 0), 30, proOriginal.Id, Domain.Enums.AppointmentStatus.Confirmed);

        await TestFixture.SeedScheduleBlockAsync(db, barber.Id, Brt(10, 0), Brt(10, 30), professionalId: proBloqueado.Id);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.AssignProfessionalAsync(appointment.Id, barber.UserId, proBloqueado.Id, CancellationToken.None));
    }

    [Fact]
    public async Task Reschedule_ParaHorarioBloqueado_LancaErro()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id,
            Brt(9, 0), 30, null, Domain.Enums.AppointmentStatus.Confirmed);

        await TestFixture.SeedScheduleBlockAsync(db, barber.Id, Brt(14, 0), Brt(15, 0));

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.RescheduleAsync(appointment.Id, barber.UserId, Brt(14, 0), CancellationToken.None));
    }

    [Fact]
    public async Task CreateGeneral_ApareceEmGetGeneral()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildScheduleBlockService(db);
        var (barber, _) = await TestFixture.SeedShopAsync(db);

        await service.CreateGeneralAsync(barber.Id, new CreateScheduleBlockDto(Brt(14, 0), Brt(15, 0), "Manutenção"));
        var list = await service.GetGeneralAsync(barber.Id);

        Assert.Single(list);
        Assert.Null(list[0].ProfessionalId);
    }

    [Fact]
    public async Task CreateProfessional_ApareceSoNaListaDoProfissional()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildScheduleBlockService(db);
        var (barber, _) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Ana");

        await service.CreateProfessionalAsync(barber.Id, pro.Id, new CreateScheduleBlockDto(Brt(14, 0), Brt(15, 0), "Dentista"));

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
        var service = TestFixture.BuildScheduleBlockService(db);
        var (barber, _) = await TestFixture.SeedShopAsync(db);

        var created = await service.CreateGeneralAsync(barber.Id, new CreateScheduleBlockDto(Brt(14, 0), Brt(15, 0), null));
        await service.DeleteAsync(barber.Id, created.Id);

        var list = await service.GetGeneralAsync(barber.Id);
        Assert.Empty(list);
    }

    [Fact]
    public async Task CreateProfessional_DeOutraBarbearia_LancaKeyNotFound()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildScheduleBlockService(db);
        var (barberA, _) = await TestFixture.SeedShopAsync(db);
        var (barberB, _) = await TestFixture.SeedShopAsync(db);
        var proDaOutraBarbearia = await TestFixture.AddProfessionalAsync(db, barberB.Id, "Intruso");

        await Assert.ThrowsAsync<KeyNotFoundException>(() =>
            service.CreateProfessionalAsync(barberA.Id, proDaOutraBarbearia.Id, new CreateScheduleBlockDto(Brt(14, 0), Brt(15, 0), null)));
    }

    [Fact]
    public async Task Delete_DeOutraBarbearia_LancaKeyNotFound()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildScheduleBlockService(db);
        var (barberA, _) = await TestFixture.SeedShopAsync(db);
        var (barberB, _) = await TestFixture.SeedShopAsync(db);

        var created = await service.CreateGeneralAsync(barberB.Id, new CreateScheduleBlockDto(Brt(14, 0), Brt(15, 0), null));

        await Assert.ThrowsAsync<KeyNotFoundException>(() => service.DeleteAsync(barberA.Id, created.Id));
    }
}
