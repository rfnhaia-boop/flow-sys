using BarberShop.Domain.Enums;

namespace BarberShop.Tests;

// Cenários da Entrega 2, Parte E/F: WhatsApp de cancelamento (melhor esforço) e preservação
// das regras de autorização existentes (cliente dono / barbeiro dono podem; ninguém mais pode).
public class AppointmentCancelTests
{
    private static DateTime Brt(int hour, int minute = 0)
        => TestFixture.TestDate + TimeSpan.FromHours(hour) + TimeSpan.FromMinutes(minute) + TimeSpan.FromHours(3);

    // O cancelamento em si não pode ser desfeito nem impedido por uma falha do WhatsApp —
    // é melhor esforço, igual a confirmação em CreateAsync.
    [Fact]
    public async Task Cancel_ContinuaPersistindoMesmoSeWhatsAppFalhar()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var whatsApp = new FakeWhatsAppService { ThrowOnCancellation = true };
        var service = TestFixture.BuildService(db, whatsApp);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(10), 30, null);

        // Não deve lançar mesmo com o WhatsApp configurado pra falhar.
        await service.CancelAsync(appointment.Id, clientUserId, "não vou mais poder ir", CancellationToken.None);

        var reloaded = await db.Appointments.FindAsync(appointment.Id);
        Assert.Equal(AppointmentStatus.Cancelled, reloaded!.Status);
    }

    // SendCancellationAsync precisa ser chamado de verdade, com o telefone/nome do CLIENTE
    // (dono do agendamento), independente de quem tenha cancelado.
    [Fact]
    public async Task Cancel_QuandoConcluido_ChamaSendCancellationAsyncComDadosDoCliente()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var whatsApp = new FakeWhatsAppService();
        var service = TestFixture.BuildService(db, whatsApp);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db, "Cliente WhatsApp");
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(11), 30, null);

        // Barbeiro (dono da barbearia) cancela dessa vez — o aviso ainda vai pro cliente, não pro barbeiro.
        await service.CancelAsync(appointment.Id, barber.UserId, "imprevisto", CancellationToken.None);

        var call = Assert.Single(whatsApp.CancellationCalls);
        Assert.Equal("11988888888", call.Phone);
        Assert.Equal("Cliente WhatsApp", call.ClientName);
        Assert.Equal(Brt(11), call.ScheduledAt);
    }

    // Regra de autorização preservada: cliente dono do agendamento pode cancelar.
    [Fact]
    public async Task Cancel_ClienteDono_Consegue()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(12), 30, null);

        await service.CancelAsync(appointment.Id, clientUserId, null, CancellationToken.None);

        var reloaded = await db.Appointments.FindAsync(appointment.Id);
        Assert.Equal(AppointmentStatus.Cancelled, reloaded!.Status);
    }

    // Regra de autorização preservada: barbeiro dono da barbearia pode cancelar.
    [Fact]
    public async Task Cancel_BarbeiroDono_Consegue()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(13), 30, null);

        await service.CancelAsync(appointment.Id, barber.UserId, null, CancellationToken.None);

        var reloaded = await db.Appointments.FindAsync(appointment.Id);
        Assert.Equal(AppointmentStatus.Cancelled, reloaded!.Status);
    }

    // Regra de autorização preservada: um cliente que não é dono do agendamento não pode cancelar.
    [Fact]
    public async Task Cancel_ClienteQueNaoEDono_LancaUnauthorized()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var ownerClientUserId = await TestFixture.CreateClientUserAsync(db, "Dono do Agendamento");
        var ownerClientProfileId = await TestFixture.GetClientProfileIdAsync(db, ownerClientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, ownerClientProfileId, barber.Id, svc.Id, Brt(14), 30, null);

        var strangerUserId = await TestFixture.CreateClientUserAsync(db, "Outro Cliente");

        await Assert.ThrowsAsync<UnauthorizedAccessException>(
            () => service.CancelAsync(appointment.Id, strangerUserId, null, CancellationToken.None));

        var reloaded = await db.Appointments.FindAsync(appointment.Id);
        Assert.Equal(AppointmentStatus.Confirmed, reloaded!.Status); // continua intacto
    }

    // Regra de autorização preservada: um barbeiro de OUTRA barbearia não pode cancelar.
    [Fact]
    public async Task Cancel_BarbeiroDeOutraBarbearia_LancaUnauthorized()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(15), 30, null);

        var (otherBarber, _) = await TestFixture.SeedShopAsync(db);

        await Assert.ThrowsAsync<UnauthorizedAccessException>(
            () => service.CancelAsync(appointment.Id, otherBarber.UserId, null, CancellationToken.None));

        var reloaded = await db.Appointments.FindAsync(appointment.Id);
        Assert.Equal(AppointmentStatus.Confirmed, reloaded!.Status);
    }
}
