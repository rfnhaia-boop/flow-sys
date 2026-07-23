using BarberShop.Domain.Enums;

namespace BarberShop.Tests;

// O pagamento só pode ser liberado depois que a barbearia confirma o agendamento —
// cliente não pode pagar um horário que ainda está "Pendente" (não aceito).
public class AppointmentPaymentTests
{
    private static DateTime Brt(int hour, int minute = 0)
        => TestFixture.TestDate + TimeSpan.FromHours(hour) + TimeSpan.FromMinutes(minute) + TimeSpan.FromHours(3);

    [Fact]
    public async Task MarkPaid_QuandoPendente_LancaErroENaoMarcaComoPago()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(10), 30, null, AppointmentStatus.Pending);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.MarkPaidAsync(appointment.Id, clientUserId, CancellationToken.None));

        var reloaded = await db.Appointments.FindAsync(appointment.Id);
        Assert.False(reloaded!.IsPaid);
    }

    [Fact]
    public async Task MarkPaid_QuandoConfirmado_MarcaComoPago()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(11), 30, null, AppointmentStatus.Confirmed);

        await service.MarkPaidAsync(appointment.Id, clientUserId, CancellationToken.None);

        var reloaded = await db.Appointments.FindAsync(appointment.Id);
        Assert.True(reloaded!.IsPaid);
    }
}
