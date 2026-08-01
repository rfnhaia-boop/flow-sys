using BarberShop.Application.DTOs;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace BarberShop.Tests;

// Entrega 3, Bloco 1.1 — os 3 bugs confirmados na auditoria: Cancel() sem guarda de estado,
// walk-in sem checagem de conflito, reatribuição de profissional sem checagem de conflito.
public class AppointmentGuardTests
{
    [Fact]
    public async Task Cancel_QuandoCompleted_LancaErroENaoAlteraStatus()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id,
            TestFixture.TestDate + TimeSpan.FromHours(13), 30, null, AppointmentStatus.Completed);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.CancelAsync(appointment.Id, barber.UserId, null, CancellationToken.None));

        var reloaded = await db.Appointments.FindAsync(appointment.Id);
        Assert.Equal(AppointmentStatus.Completed, reloaded!.Status);
    }

    [Fact]
    public async Task Cancel_QuandoJaCancelado_LancaErro()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id,
            TestFixture.TestDate + TimeSpan.FromHours(14), 30, null, AppointmentStatus.Cancelled);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.CancelAsync(appointment.Id, barber.UserId, null, CancellationToken.None));
    }

    [Fact]
    public async Task Cancel_QuandoPending_AindaFunciona()
    {
        // Regressão: a guarda nova não pode bloquear os estados que continuam coerentes de cancelar.
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = Appointment.Create(clientProfileId, barber.Id, svc.Id, TestFixture.TestDate + TimeSpan.FromHours(15), 30, null, null);
        db.Appointments.Add(appointment);
        await db.SaveChangesAsync();

        await service.CancelAsync(appointment.Id, barber.UserId, "cliente desistiu", CancellationToken.None);

        var reloaded = await db.Appointments.FindAsync(appointment.Id);
        Assert.Equal(AppointmentStatus.Cancelled, reloaded!.Status);
    }

    // Encaixe (walk-in) não força mais InProgress na criação — o cliente chegou fisicamente e entra
    // na fila (Confirmado + check-in), igual um agendamento marcado que acabou de chegar. Quem
    // decide quando o atendimento de fato começa é o fluxo já existente de fila/chamar/iniciar
    // (StartAsync/ProfessionalStartAsync), que já é o ponto real de proteção contra dois
    // atendimentos simultâneos pro mesmo profissional — não a criação do encaixe.

    [Fact]
    public async Task CreateWalkIn_ComProfissionalOcupado_EntraNaFilaSemErro()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Ana");
        var clientUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Ocupando");
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);

        var now = DateTime.UtcNow;
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, now, 60, pro.Id, AppointmentStatus.Confirmed);

        var result = await service.CreateWalkInAsync(
            barber.UserId,
            new CreateWalkInAppointmentDto("Walk-in", "11977776666", svc.Id, null, pro.Id),
            CancellationToken.None);

        Assert.Equal("Confirmed", result.Status); // entrou na fila, não foi recusado
        var total = await db.Appointments.CountAsync(a => a.ProfessionalId == pro.Id);
        Assert.Equal(2, total); // o agendamento seedado + o walk-in, os dois coexistindo na fila
    }

    [Fact]
    public async Task CreateWalkIn_SemConflito_EntraNaFilaComCheckIn()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Bruno");

        var dto = new CreateWalkInAppointmentDto("Cliente Novo", "11966665555", svc.Id, null, pro.Id);
        var result = await service.CreateWalkInAsync(barber.UserId, dto, CancellationToken.None);

        Assert.Equal("Confirmed", result.Status);
        Assert.NotNull(result.ArrivedAt); // check-in automático — já está "aguardando"
    }

    [Fact]
    public async Task ProfessionalCreateWalkIn_ComProfissionalOcupado_EntraNaFilaSemErro()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Carla");
        var proUser = User.CreateProfessional("Carla", $"carla-{Guid.NewGuid():N}@test.com", "hash", "11955554444");
        db.Users.Add(proUser);
        await db.SaveChangesAsync();
        pro.LinkUser(proUser.Id);
        db.Professionals.Update(pro);
        await db.SaveChangesAsync();

        var occupyingClientUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Ocupando");
        var occupyingClientProfileId = await TestFixture.GetClientProfileIdAsync(db, occupyingClientUserId);
        var now = DateTime.UtcNow;
        await TestFixture.SeedAppointmentAsync(db, occupyingClientProfileId, barber.Id, svc.Id, now, 60, pro.Id, AppointmentStatus.InProgress);

        var result = await service.ProfessionalCreateWalkInAsync(
            proUser.Id,
            new CreateWalkInAppointmentDto("Outro Cliente", "11944443333", svc.Id, null),
            CancellationToken.None);

        Assert.Equal("Confirmed", result.Status);
        Assert.NotNull(result.ArrivedAt);
    }

    [Fact]
    public async Task AssignProfessional_ComConflito_LancaErroEPreservaAnterior()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var proOriginal = await TestFixture.AddProfessionalAsync(db, barber.Id, "Diego");
        var proOcupado = await TestFixture.AddProfessionalAsync(db, barber.Id, "Elias");

        var clientUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Alvo");
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id,
            TestFixture.TestDate + TimeSpan.FromHours(10), 30, proOriginal.Id, AppointmentStatus.Confirmed);

        var otherClientUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Ocupando Elias");
        var otherClientProfileId = await TestFixture.GetClientProfileIdAsync(db, otherClientUserId);
        await TestFixture.SeedAppointmentAsync(db, otherClientProfileId, barber.Id, svc.Id,
            TestFixture.TestDate + TimeSpan.FromHours(10), 30, proOcupado.Id, AppointmentStatus.Confirmed);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.AssignProfessionalAsync(appointment.Id, barber.UserId, proOcupado.Id, CancellationToken.None));

        var reloaded = await db.Appointments.FindAsync(appointment.Id);
        Assert.Equal(proOriginal.Id, reloaded!.ProfessionalId); // preservado — não foi trocado
    }

    [Fact]
    public async Task AssignProfessional_SemConflito_Funciona()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var proOriginal = await TestFixture.AddProfessionalAsync(db, barber.Id, "Fernanda");
        var proLivre = await TestFixture.AddProfessionalAsync(db, barber.Id, "Gustavo");

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id,
            TestFixture.TestDate + TimeSpan.FromHours(11), 30, proOriginal.Id, AppointmentStatus.Confirmed);

        var result = await service.AssignProfessionalAsync(appointment.Id, barber.UserId, proLivre.Id, CancellationToken.None);

        Assert.Equal(proLivre.Id, result.ProfessionalId);
    }

    // Correção do double-booking (simulação de dia cheio): HasScheduledConflictAsync só enxerga a
    // janela ORIGINAL do agendamento (ScheduledAt/EndsAt). Quando um atendimento começa muito
    // atrasado, essa janela já passou e a checagem por intervalo não vê mais o profissional como
    // ocupado — por isso HasActiveAttendanceAsync (bloqueio absoluto por Status == InProgress)
    // precisa existir como checagem complementar nas operações de ocupação imediata.

    [Fact]
    public async Task CreateWalkIn_ComAtendimentoAtrasadoJaForaDaJanelaOriginal_EntraNaFilaMasNaoConsegueSerIniciado()
    {
        // Caso 1 (redesenhado) — o encaixe não é mais recusado na criação: o cliente entra na fila
        // normalmente mesmo com o profissional atrasado num InProgress antigo. A proteção contra
        // dois atendimentos simultâneos continua existindo — só que agora no ponto certo, quando
        // alguém tenta de fato INICIAR esse atendimento (StartAsync), não na criação do encaixe.
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Bruno Atrasado");
        var clientUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Atrasou");
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);

        // Agendado pra 3h atrás, com 30min de duração — a janela original (ScheduledAt/EndsAt)
        // já ficou completamente no passado em relação a "agora", mas o atendimento ainda está
        // InProgress (começou atrasado e não foi concluído).
        var scheduledAtMuitoAtrasado = DateTime.UtcNow.AddHours(-3);
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id,
            scheduledAtMuitoAtrasado, 30, pro.Id, AppointmentStatus.InProgress);

        var novoEncaixe = await service.CreateWalkInAsync(
            barber.UserId,
            new CreateWalkInAppointmentDto("Walk-in Enquanto Atrasado", "11911112222", svc.Id, null, pro.Id),
            CancellationToken.None);

        Assert.Equal("Confirmed", novoEncaixe.Status); // entrou na fila, sem erro

        // Mas iniciar esse atendimento de fato continua bloqueado enquanto o profissional
        // ainda está ocupado com o InProgress atrasado.
        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.StartAsync(novoEncaixe.Id, barber.UserId, CancellationToken.None));

        var emAndamento = await db.Appointments.CountAsync(a => a.ProfessionalId == pro.Id && a.Status == AppointmentStatus.InProgress);
        Assert.Equal(1, emAndamento); // continua só o atendimento atrasado original — o novo não foi iniciado
    }

    [Fact]
    public async Task Start_DoisAgendamentosDoMesmoProfissional_SoOPrimeiroViraInProgress()
    {
        // Caso 2 — dois inícios (sequenciais) do mesmo profissional: só um pode virar InProgress.
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Hugo");
        db.OperationalJourneys.Add(OperationalJourney.Open(barber.Id, barber.UserId, 0m, null));
        await db.SaveChangesAsync();

        var cliente1UserId = await TestFixture.CreateClientUserAsync(db, "Cliente Um");
        var cliente1ProfileId = await TestFixture.GetClientProfileIdAsync(db, cliente1UserId);
        var apt1 = await TestFixture.SeedAppointmentAsync(db, cliente1ProfileId, barber.Id, svc.Id,
            DateTime.UtcNow.AddMinutes(-10), 30, pro.Id, AppointmentStatus.Confirmed);

        var cliente2UserId = await TestFixture.CreateClientUserAsync(db, "Cliente Dois");
        var cliente2ProfileId = await TestFixture.GetClientProfileIdAsync(db, cliente2UserId);
        var apt2 = await TestFixture.SeedAppointmentAsync(db, cliente2ProfileId, barber.Id, svc.Id,
            DateTime.UtcNow.AddMinutes(-5), 30, pro.Id, AppointmentStatus.Confirmed);

        var iniciado = await service.StartAsync(apt1.Id, barber.UserId, CancellationToken.None);
        Assert.Equal("InProgress", iniciado.Status);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.StartAsync(apt2.Id, barber.UserId, CancellationToken.None));

        var apt2Reloaded = await db.Appointments.FindAsync(apt2.Id);
        Assert.Equal(AppointmentStatus.Confirmed, apt2Reloaded!.Status); // não virou InProgress
    }

    [Fact]
    public async Task Create_ProfissionalInProgressAgora_PermiteAgendamentoFuturoSemSobreposicao()
    {
        // Caso 3 — profissional em atendimento agora não pode bloquear um horário futuro livre.
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Igor");
        await TestFixture.SeedAvailabilityDayAsync(db, barber.Id, pro.Id, TestFixture.TestDayOfWeek, [(TimeSpan.FromHours(8), TimeSpan.FromHours(18))]);

        var clienteOcupandoUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Ocupando Agora");
        var clienteOcupandoProfileId = await TestFixture.GetClientProfileIdAsync(db, clienteOcupandoUserId);
        await TestFixture.SeedAppointmentAsync(db, clienteOcupandoProfileId, barber.Id, svc.Id,
            DateTime.UtcNow.AddMinutes(-5), 30, pro.Id, AppointmentStatus.InProgress);

        var novoClienteUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Futuro");

        // Horário bem no futuro, sem qualquer sobreposição com o agendamento em curso — passa pelo
        // fluxo real de agendamento público (CreateAsync), que só usa HasScheduledConflictAsync.
        // 14h UTC = 11h BRT, dentro da janela de disponibilidade (08h-18h BRT) semeada no shop.
        var horarioFuturo = TestFixture.TestDate + TimeSpan.FromHours(14);
        var dto = new CreateAppointmentDto(barber.Id, svc.Id, horarioFuturo, null, null, pro.Id);
        var result = await service.CreateAsync(novoClienteUserId, dto, CancellationToken.None);

        Assert.Equal(horarioFuturo, result.ScheduledAt); // criado sem erro — não foi bloqueado pelo InProgress atual
    }

    [Fact]
    public async Task Reschedule_NovoHorarioSobrepoeAgendamentoExistente_Bloqueia()
    {
        // Caso 4 — novo horário se sobrepõe a um agendamento já existente do mesmo profissional.
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Julia");

        var clienteAlvoUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Alvo Reagendar");
        var clienteAlvoProfileId = await TestFixture.GetClientProfileIdAsync(db, clienteAlvoUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clienteAlvoProfileId, barber.Id, svc.Id,
            TestFixture.TestDate + TimeSpan.FromHours(9), 30, pro.Id, AppointmentStatus.Confirmed);

        var clienteOcupandoUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Ocupando Futuro");
        var clienteOcupandoProfileId = await TestFixture.GetClientProfileIdAsync(db, clienteOcupandoUserId);
        await TestFixture.SeedAppointmentAsync(db, clienteOcupandoProfileId, barber.Id, svc.Id,
            TestFixture.TestDate + TimeSpan.FromHours(14), 30, pro.Id, AppointmentStatus.Confirmed);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.RescheduleAsync(
            appointment.Id, barber.UserId, TestFixture.TestDate + TimeSpan.FromHours(14), CancellationToken.None));

        var reloaded = await db.Appointments.FindAsync(appointment.Id);
        Assert.Equal(TestFixture.TestDate + TimeSpan.FromHours(9), reloaded!.ScheduledAt); // não mudou
    }

    [Fact]
    public async Task Reschedule_ProfissionalInProgressAgora_PermiteReagendarOutroClienteParaDataFuturaLivre()
    {
        // Caso 5 — profissional atendendo agora não pode bloquear reagendamento de outro cliente
        // pra uma data futura livre.
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Karina");

        var clienteOcupandoUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Ocupando Agora Reag");
        var clienteOcupandoProfileId = await TestFixture.GetClientProfileIdAsync(db, clienteOcupandoUserId);
        await TestFixture.SeedAppointmentAsync(db, clienteOcupandoProfileId, barber.Id, svc.Id,
            DateTime.UtcNow.AddMinutes(-5), 30, pro.Id, AppointmentStatus.InProgress);

        var clienteReagendandoUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Reagendando");
        var clienteReagendandoProfileId = await TestFixture.GetClientProfileIdAsync(db, clienteReagendandoUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clienteReagendandoProfileId, barber.Id, svc.Id,
            TestFixture.TestDate + TimeSpan.FromHours(9), 30, pro.Id, AppointmentStatus.Confirmed);

        var novoHorarioFuturo = TestFixture.TestDate + TimeSpan.FromHours(16);
        var resultado = await service.RescheduleAsync(appointment.Id, barber.UserId, novoHorarioFuturo, CancellationToken.None);

        Assert.Equal(novoHorarioFuturo, resultado.ScheduledAt);
    }

    [Fact]
    public async Task AssignProfessional_ProfissionalDestinoComInProgressAgora_BloqueiaTransferencia()
    {
        // Caso 6 — profissional de destino com InProgress agora bloqueia a transferência
        // operacional (troca de profissional) quando o agendamento em si também é "agora".
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var proOriginal = await TestFixture.AddProfessionalAsync(db, barber.Id, "Leo");
        var proDestino = await TestFixture.AddProfessionalAsync(db, barber.Id, "Marina");

        var clienteDestinoOcupandoUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Ocupando Marina");
        var clienteDestinoOcupandoProfileId = await TestFixture.GetClientProfileIdAsync(db, clienteDestinoOcupandoUserId);
        // Atendimento atrasado no destino — janela original já passou, mas continua InProgress.
        await TestFixture.SeedAppointmentAsync(db, clienteDestinoOcupandoProfileId, barber.Id, svc.Id,
            DateTime.UtcNow.AddHours(-2), 30, proDestino.Id, AppointmentStatus.InProgress);

        var clienteAlvoUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Alvo Transferencia");
        var clienteAlvoProfileId = await TestFixture.GetClientProfileIdAsync(db, clienteAlvoUserId);
        // Agendamento que está sendo transferido também é "agora" (ScheduledAt no passado recente).
        var appointment = await TestFixture.SeedAppointmentAsync(db, clienteAlvoProfileId, barber.Id, svc.Id,
            DateTime.UtcNow.AddMinutes(-5), 30, proOriginal.Id, AppointmentStatus.Confirmed);

        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.AssignProfessionalAsync(appointment.Id, barber.UserId, proDestino.Id, CancellationToken.None));

        var reloaded = await db.Appointments.FindAsync(appointment.Id);
        Assert.Equal(proOriginal.Id, reloaded!.ProfessionalId); // não foi transferido
    }

    [Fact]
    public async Task AssignProfessional_ReatribuirMesmoProfissionalAoProprioAgendamentoInProgress_NaoGeraFalsoPositivo()
    {
        // Caso 7 — o próprio agendamento (já InProgress) não pode ser contado como conflito
        // contra si mesmo quando HasActiveAttendanceAsync exclui excludeId.
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, "Nicolas");

        var clienteUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Proprio Registro");
        var clienteProfileId = await TestFixture.GetClientProfileIdAsync(db, clienteUserId);
        var appointment = await TestFixture.SeedAppointmentAsync(db, clienteProfileId, barber.Id, svc.Id,
            DateTime.UtcNow.AddMinutes(-5), 30, pro.Id, AppointmentStatus.InProgress);

        // "Reatribuir" o mesmo profissional ao próprio agendamento em curso — não deve achar
        // conflito consigo mesmo (excludeId exclui o próprio Id da checagem de InProgress).
        var resultado = await service.AssignProfessionalAsync(appointment.Id, barber.UserId, pro.Id, CancellationToken.None);

        Assert.Equal(pro.Id, resultado.ProfessionalId);
    }

    [Fact]
    public async Task CreateWalkIn_ProfissionalDeOutraBarbeariaInProgress_NaoBloqueiaProfissionalDeOutroTenant()
    {
        // Caso 8 — InProgress de uma barbearia não pode vazar e bloquear um profissional de
        // outra barbearia (isolamento multi-tenant), mesmo com carga simultânea no sistema.
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barberA, svcA) = await TestFixture.SeedShopAsync(db);
        var proA = await TestFixture.AddProfessionalAsync(db, barberA.Id, "Otavio (Barbearia A)");
        var clienteAUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Barbearia A");
        var clienteAProfileId = await TestFixture.GetClientProfileIdAsync(db, clienteAUserId);
        await TestFixture.SeedAppointmentAsync(db, clienteAProfileId, barberA.Id, svcA.Id,
            DateTime.UtcNow.AddHours(-2), 30, proA.Id, AppointmentStatus.InProgress);

        var (barberB, svcB) = await TestFixture.SeedShopAsync(db);
        var proB = await TestFixture.AddProfessionalAsync(db, barberB.Id, "Paula (Barbearia B)");

        var result = await service.CreateWalkInAsync(
            barberB.UserId,
            new CreateWalkInAppointmentDto("Walk-in Barbearia B", "11933334444", svcB.Id, null, proB.Id),
            CancellationToken.None);

        Assert.Equal("Confirmed", result.Status);
    }
}
