using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace BarberShop.Tests;

// Entrega 3, Bloco 2.14 — papel de Recepção: User global + BarberStaffMembership (vínculo com
// a barbearia), nunca User.BarberProfileId direto. Endpoints operacionais são os mesmos do dono
// (AppointmentService resolve o vínculo internamente via ResolveActingContextAsync) — aqui
// cobrimos isolamento entre barbearias, vínculo inativo, e que papel nenhum ganha poder à toa.
public class ReceptionistTests
{
    private static DateTime Brt(int hour, int minute = 0)
        => TestFixture.TestDate + TimeSpan.FromHours(hour) + TimeSpan.FromMinutes(minute) + TimeSpan.FromHours(3);

    [Fact]
    public async Task Queue_RecepcionistaVeSoAFilaDaPropriaBarbearia()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barberA, svcA) = await TestFixture.SeedShopAsync(db);
        var (barberB, svcB) = await TestFixture.SeedShopAsync(db);
        var recepcionistaA = await TestFixture.SeedReceptionistAsync(db, barberA.Id);

        var today = DateTime.UtcNow.Date;
        var clientA = await TestFixture.GetClientProfileIdAsync(db, await TestFixture.CreateClientUserAsync(db, "Cliente A"));
        var clientB = await TestFixture.GetClientProfileIdAsync(db, await TestFixture.CreateClientUserAsync(db, "Cliente B"));
        var apptA = await TestFixture.SeedAppointmentAsync(db, clientA, barberA.Id, svcA.Id, today.AddHours(10), 30, null, AppointmentStatus.Confirmed);
        await TestFixture.SeedAppointmentAsync(db, clientB, barberB.Id, svcB.Id, today.AddHours(10), 30, null, AppointmentStatus.Confirmed);

        await service.CheckInAsync(apptA.Id, recepcionistaA.Id, CancellationToken.None);

        var queue = (await service.GetQueueAsync(recepcionistaA.Id, today, CancellationToken.None)).ToList();

        Assert.Single(queue);
        Assert.Equal(apptA.Id, queue[0].Id);
    }

    [Fact]
    public async Task CheckIn_RecepcionistaDeOutraBarbearia_LancaUnauthorized()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barberA, _) = await TestFixture.SeedShopAsync(db);
        var (barberB, svcB) = await TestFixture.SeedShopAsync(db);
        var recepcionistaA = await TestFixture.SeedReceptionistAsync(db, barberA.Id);

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var apptDaBarbeariaB = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barberB.Id, svcB.Id,
            Brt(13, 0), 30, null, AppointmentStatus.Confirmed);

        await Assert.ThrowsAsync<UnauthorizedAccessException>(
            () => service.CheckInAsync(apptDaBarbeariaB.Id, recepcionistaA.Id, CancellationToken.None));
    }

    [Fact]
    public async Task CheckIn_ComVinculoInativo_LancaKeyNotFound()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var recepcionistaInativa = await TestFixture.SeedReceptionistAsync(db, barber.Id, isActive: false);

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id,
            Brt(13, 0), 30, null, AppointmentStatus.Confirmed);

        await Assert.ThrowsAsync<KeyNotFoundException>(
            () => service.CheckInAsync(appointment.Id, recepcionistaInativa.Id, CancellationToken.None));
    }

    [Fact]
    public async Task GetQueue_UserTypeReceptionistSemVinculo_LancaKeyNotFound()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        // UserType.Receptionist sozinho, sem nenhum BarberStaffMembership — o papel no token não
        // basta, precisa do vínculo ativo com alguma barbearia.
        var soltUser = Domain.Entities.User.CreateReceptionist("Solta", $"solta-{Guid.NewGuid():N}@test.com", "hash", "11911110000");
        db.Users.Add(soltUser);
        await db.SaveChangesAsync();

        await Assert.ThrowsAsync<KeyNotFoundException>(
            () => service.GetQueueAsync(soltUser.Id, DateTime.UtcNow.Date, CancellationToken.None));
    }

    [Fact]
    public async Task CheckIn_ProfissionalNaoGanhaPoderesDeRecepcaoAutomaticamente()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Sem Poder de Recepção");
        var proUser = User.CreateProfessional("Sem Poder", $"pro-{Guid.NewGuid():N}@test.com", "hash", "11900001111");
        db.Users.Add(proUser);
        await db.SaveChangesAsync();
        pro.LinkUser(proUser.Id);
        db.Professionals.Update(pro);
        await db.SaveChangesAsync();

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id,
            Brt(13, 0), 30, null, AppointmentStatus.Confirmed);

        // CheckInAsync é a versão "dono/recepção" — um profissional autenticado não resolve
        // como dono nem como recepcionista, então não tem esse poder (usaria ProfessionalCheckInAsync
        // se fosse dele, o que não é o caso aqui).
        await Assert.ThrowsAsync<KeyNotFoundException>(
            () => service.CheckInAsync(appointment.Id, proUser.Id, CancellationToken.None));
    }

    [Fact]
    public async Task Complete_RecepcionistaNaoConsegueConcluir_SemAcessoFinanceiro()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var recepcionista = await TestFixture.SeedReceptionistAsync(db, barber.Id);

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id,
            Brt(13, 0), 30, null, AppointmentStatus.InProgress);

        // CompleteAsync continua resolvendo só via barberRepo (não passa por
        // ResolveActingContextAsync) de propósito — concluir envolve split financeiro, fora do
        // escopo da recepção por padrão.
        await Assert.ThrowsAsync<KeyNotFoundException>(
            () => service.CompleteAsync(appointment.Id, recepcionista.Id, CancellationToken.None));
    }

    [Fact]
    public async Task Reschedule_RecepcionistaComConflito_LancaErro()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var recepcionista = await TestFixture.SeedReceptionistAsync(db, barber.Id);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Ocupado");

        var occupyingClientUserId = await TestFixture.CreateClientUserAsync(db, "Ocupando o Horário");
        var occupyingClientProfileId = await TestFixture.GetClientProfileIdAsync(db, occupyingClientUserId);
        await TestFixture.SeedAppointmentAsync(db, occupyingClientProfileId, barber.Id, svc.Id, Brt(14, 0), 30, pro.Id, AppointmentStatus.Confirmed);

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(10, 0), 30, pro.Id, AppointmentStatus.Confirmed);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.RescheduleAsync(appointment.Id, recepcionista.Id, Brt(14, 0), CancellationToken.None));
    }

    [Fact]
    public async Task Reschedule_RecepcionistaSemConflito_Funciona()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var recepcionista = await TestFixture.SeedReceptionistAsync(db, barber.Id);

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(10, 0), 30, null, AppointmentStatus.Confirmed);

        var result = await service.RescheduleAsync(appointment.Id, recepcionista.Id, Brt(15, 0), CancellationToken.None);

        Assert.Equal(Brt(15, 0), result.ScheduledAt);
    }

    [Fact]
    public async Task AssignProfessional_RecepcionistaComConflito_NaoPermiteTroca()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var recepcionista = await TestFixture.SeedReceptionistAsync(db, barber.Id);
        var proOriginal = await TestFixture.AddProfessionalAsync(db, barber.Id, "Original");
        var proOcupado = await TestFixture.AddProfessionalAsync(db, barber.Id, "Ocupado");

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(10, 0), 30, proOriginal.Id, AppointmentStatus.Confirmed);

        var otherClientUserId = await TestFixture.CreateClientUserAsync(db, "Outro Cliente");
        var otherClientProfileId = await TestFixture.GetClientProfileIdAsync(db, otherClientUserId);
        await TestFixture.SeedAppointmentAsync(db, otherClientProfileId, barber.Id, svc.Id, Brt(10, 0), 30, proOcupado.Id, AppointmentStatus.Confirmed);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.AssignProfessionalAsync(appointment.Id, recepcionista.Id, proOcupado.Id, CancellationToken.None));

        var reloaded = await db.Appointments.FindAsync(appointment.Id);
        Assert.Equal(proOriginal.Id, reloaded!.ProfessionalId);
    }

    [Fact]
    public async Task CheckInChamadaENoShow_RegistramOUsuarioExecutorNoAppointmentEvent()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var recepcionista = await TestFixture.SeedReceptionistAsync(db, barber.Id);

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(13, 0), 30, null, AppointmentStatus.Confirmed);

        await service.CheckInAsync(appointment.Id, recepcionista.Id, CancellationToken.None);
        await service.MarkCalledAsync(appointment.Id, recepcionista.Id, CancellationToken.None);

        var events = await db.Set<AppointmentEvent>().Where(e => e.AppointmentId == appointment.Id).ToListAsync();

        Assert.Contains(events, e => e.EventType == AppointmentEventType.CheckedIn && e.PerformedByUserId == recepcionista.Id);
        Assert.Contains(events, e => e.EventType == AppointmentEventType.Called && e.PerformedByUserId == recepcionista.Id);
    }

    [Fact]
    public async Task NoShow_RegistraOUsuarioExecutorNoAppointmentEvent()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var recepcionista = await TestFixture.SeedReceptionistAsync(db, barber.Id);

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(13, 0), 30, null, AppointmentStatus.Confirmed);

        await service.MarkNoShowAsync(appointment.Id, recepcionista.Id, CancellationToken.None);

        var ev = await db.Set<AppointmentEvent>().FirstOrDefaultAsync(e => e.AppointmentId == appointment.Id && e.EventType == AppointmentEventType.MarkedNoShow);

        Assert.NotNull(ev);
        Assert.Equal(recepcionista.Id, ev!.PerformedByUserId);
    }

    [Fact]
    public async Task Cancel_RecepcionistaRespeitaGuardaDeEstado_NaoCancelaCompleted()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var recepcionista = await TestFixture.SeedReceptionistAsync(db, barber.Id);

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(13, 0), 30, null, AppointmentStatus.Completed);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.CancelAsync(appointment.Id, recepcionista.Id, "recepção tentando", CancellationToken.None));
    }

    [Fact]
    public async Task Cancel_RecepcionistaAntesDoAtendimento_Funciona()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var recepcionista = await TestFixture.SeedReceptionistAsync(db, barber.Id);

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(13, 0), 30, null, AppointmentStatus.Confirmed);

        await service.CancelAsync(appointment.Id, recepcionista.Id, "cliente ligou", CancellationToken.None);

        var reloaded = await db.Appointments.FindAsync(appointment.Id);
        Assert.Equal(AppointmentStatus.Cancelled, reloaded!.Status);
    }
}
