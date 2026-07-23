using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;

namespace BarberShop.Tests;

// Entrega 3, Bloco 2.8/2.9/2.10/2.11/2.12 — check-in, fila de espera, chamar próximo e no-show.
// "Chegou"/"na fila"/"chamado" são derivados de ArrivedAt/CalledAt (ver Appointment.cs), nunca
// um Status próprio — os testes cobrem tanto o domínio quanto o DTO exposto (OperationalStage).
public class OperationalStateTests
{
    [Fact]
    public async Task CheckIn_QuandoConfirmado_MarcaChegadaEStageFicaWaiting()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id,
            TestFixture.TestDate + TimeSpan.FromHours(13), 30, null, AppointmentStatus.Confirmed);

        var result = await service.CheckInAsync(appointment.Id, barber.UserId, CancellationToken.None);

        Assert.NotNull(result.ArrivedAt);
        Assert.Equal("Waiting", result.OperationalStage);
    }

    [Fact]
    public async Task CheckIn_Duplicado_LancaErro()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id,
            TestFixture.TestDate + TimeSpan.FromHours(13), 30, null, AppointmentStatus.Confirmed);

        await service.CheckInAsync(appointment.Id, barber.UserId, CancellationToken.None);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.CheckInAsync(appointment.Id, barber.UserId, CancellationToken.None));
    }

    [Fact]
    public async Task CheckIn_QuandoPendente_LancaErro()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = Appointment.Create(clientProfileId, barber.Id, svc.Id, TestFixture.TestDate + TimeSpan.FromHours(13), 30, null, null);
        db.Appointments.Add(appointment);
        await db.SaveChangesAsync();

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.CheckInAsync(appointment.Id, barber.UserId, CancellationToken.None));
    }

    [Fact]
    public async Task MarkCalled_SemCheckIn_LancaErro()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id,
            TestFixture.TestDate + TimeSpan.FromHours(13), 30, null, AppointmentStatus.Confirmed);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.MarkCalledAsync(appointment.Id, barber.UserId, CancellationToken.None));
    }

    [Fact]
    public async Task MarkCalled_AposCheckIn_MarcaCalledAtEStageFicaCalled()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id,
            TestFixture.TestDate + TimeSpan.FromHours(13), 30, null, AppointmentStatus.Confirmed);

        await service.CheckInAsync(appointment.Id, barber.UserId, CancellationToken.None);
        var result = await service.MarkCalledAsync(appointment.Id, barber.UserId, CancellationToken.None);

        Assert.NotNull(result.CalledAt);
        Assert.Equal("Called", result.OperationalStage);
    }

    [Fact]
    public async Task MarkNoShow_QuandoConfirmado_Funciona()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id,
            TestFixture.TestDate + TimeSpan.FromHours(13), 30, null, AppointmentStatus.Confirmed);

        var result = await service.MarkNoShowAsync(appointment.Id, barber.UserId, CancellationToken.None);

        Assert.Equal("NoShow", result.Status);
    }

    [Fact]
    public async Task MarkNoShow_QuandoJaIniciado_LancaErro()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id,
            TestFixture.TestDate + TimeSpan.FromHours(13), 30, null, AppointmentStatus.InProgress);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.MarkNoShowAsync(appointment.Id, barber.UserId, CancellationToken.None));
    }

    [Fact]
    public async Task Queue_OrdenaPorChegadaENaoIncluiQuemJaComecou()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var today = DateTime.UtcNow.Date;

        var client1 = await TestFixture.GetClientProfileIdAsync(db, await TestFixture.CreateClientUserAsync(db, "Primeiro"));
        var client2 = await TestFixture.GetClientProfileIdAsync(db, await TestFixture.CreateClientUserAsync(db, "Segundo"));
        var client3 = await TestFixture.GetClientProfileIdAsync(db, await TestFixture.CreateClientUserAsync(db, "JaComecou"));
        var client4 = await TestFixture.GetClientProfileIdAsync(db, await TestFixture.CreateClientUserAsync(db, "NaoChegou"));

        var apptSegundo = await TestFixture.SeedAppointmentAsync(db, client2, barber.Id, svc.Id, today.AddHours(10), 30, null, AppointmentStatus.Confirmed);
        var apptPrimeiro = await TestFixture.SeedAppointmentAsync(db, client1, barber.Id, svc.Id, today.AddHours(11), 30, null, AppointmentStatus.Confirmed);
        await TestFixture.SeedAppointmentAsync(db, client3, barber.Id, svc.Id, today.AddHours(9), 30, null, AppointmentStatus.InProgress);
        await TestFixture.SeedAppointmentAsync(db, client4, barber.Id, svc.Id, today.AddHours(12), 30, null, AppointmentStatus.Confirmed);

        // client2 chega primeiro (apesar do agendamento ser depois do client1) — fila segue ordem de chegada real.
        await service.CheckInAsync(apptSegundo.Id, barber.UserId, CancellationToken.None);
        await Task.Delay(10);
        await service.CheckInAsync(apptPrimeiro.Id, barber.UserId, CancellationToken.None);

        var queue = (await service.GetQueueAsync(barber.UserId, today, CancellationToken.None)).ToList();

        Assert.Equal(2, queue.Count);
        Assert.Equal(apptSegundo.Id, queue[0].Id);
        Assert.Equal(apptPrimeiro.Id, queue[1].Id);
    }

    [Fact]
    public async Task CheckIn_DeOutraBarbearia_LancaUnauthorized()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barberA, _) = await TestFixture.SeedShopAsync(db);
        var (barberB, svcB) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barberB.Id, svcB.Id,
            TestFixture.TestDate + TimeSpan.FromHours(13), 30, null, AppointmentStatus.Confirmed);

        await Assert.ThrowsAsync<UnauthorizedAccessException>(
            () => service.CheckInAsync(appointment.Id, barberA.UserId, CancellationToken.None));
    }

    [Fact]
    public async Task ProfessionalCheckIn_DeOutroProfissional_LancaUnauthorized()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var proDono = await TestFixture.AddProfessionalAsync(db, barber.Id, "Dono do Atendimento");
        var proIntruso = await TestFixture.AddProfessionalAsync(db, barber.Id, "Intruso");
        var intrusoUser = User.CreateProfessional("Intruso", $"intruso-{Guid.NewGuid():N}@test.com", "hash", "11933332222");
        db.Users.Add(intrusoUser);
        await db.SaveChangesAsync();
        proIntruso.LinkUser(intrusoUser.Id);
        db.Professionals.Update(proIntruso);
        await db.SaveChangesAsync();

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id,
            TestFixture.TestDate + TimeSpan.FromHours(13), 30, proDono.Id, AppointmentStatus.Confirmed);

        await Assert.ThrowsAsync<UnauthorizedAccessException>(
            () => service.ProfessionalCheckInAsync(appointment.Id, intrusoUser.Id, CancellationToken.None));
    }
}
