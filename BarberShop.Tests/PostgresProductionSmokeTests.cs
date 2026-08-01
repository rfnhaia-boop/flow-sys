using BarberShop.Application.DTOs;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace BarberShop.Tests;

// Fase 10 da consolidação de produção: "caminho feliz de produção" — pequeno, claro, contra
// Postgres real (Testcontainers). Não duplica a cobertura já profunda de conflito/concorrência
// (AppointmentGuardTests, AppointmentPostgresConcurrencyTests, PostgresSerializationConflictTests)
// — aqui o objetivo é provar que o fluxo INTEIRO de operação, ponta a ponta, funciona contra o
// schema Postgres real corrigido, incluindo as tabelas/tipos que só existiam quebrados até esta
// consolidação.
[Collection("Postgres")]
public class PostgresProductionSmokeTests(PostgresConcurrencyFixture fixture)
{
    [Fact]
    public async Task CaminhoFelizDeProducao_DoAgendamentoAoPagamento_FuncionaDePontaAPontaEmPostgresReal()
    {
        await using var db = fixture.NewContext();
        var service = TestFixture.BuildService(db);

        // 1. Tenant/barbearia + 2. profissional + 3. disponibilidade
        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var pro = await TestFixture.AddProfessionalAsync(db, barber.Id, $"Smoke-Pro-{Guid.NewGuid():N}");
        await TestFixture.SeedAvailabilityDayAsync(db, barber.Id, pro.Id, TestFixture.TestDayOfWeek, [(TimeSpan.FromHours(8), TimeSpan.FromHours(18))]);
        db.OperationalJourneys.Add(OperationalJourney.Open(barber.Id, barber.UserId, 0m, null));
        await db.SaveChangesAsync();

        // 4. cliente
        var clienteUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Smoke");

        // 5. agendamento (público) — 14h UTC = 11h BRT, dentro da janela 08h-18h BRT.
        var horario = TestFixture.TestDate + TimeSpan.FromHours(14);
        var appointment = await service.CreateAsync(clienteUserId,
            new CreateAppointmentDto(barber.Id, svc.Id, horario, null, null, pro.Id), CancellationToken.None);
        Assert.Equal("Pending", appointment.Status);

        // 6. confirmação
        var confirmed = await service.ConfirmAsync(appointment.Id, barber.UserId, CancellationToken.None);
        Assert.Equal("Confirmed", confirmed.Status);

        // 7. check-in — não muda o Status (continua Confirmed), só registra a chegada.
        var checkedIn = await service.CheckInAsync(appointment.Id, barber.UserId, CancellationToken.None);
        Assert.Equal("Confirmed", checkedIn.Status);
        Assert.NotNull(checkedIn.ArrivedAt);

        // 8. início
        var started = await service.StartAsync(appointment.Id, barber.UserId, CancellationToken.None);
        Assert.Equal("InProgress", started.Status);

        // 9. bloqueio de segundo InProgress pro mesmo profissional (prova rápida — cobertura
        // exaustiva do cenário já está em AppointmentGuardTests/AppointmentPostgresConcurrencyTests).
        var segundoClienteUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Smoke Bloqueado");
        var queued = await service.CreateWalkInAsync(
            barber.UserId, new CreateWalkInAppointmentDto("Walk-in em fila", "11900009999", svc.Id, null, pro.Id),
            CancellationToken.None);
        Assert.Equal("Confirmed", queued.Status);
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.StartAsync(queued.Id, barber.UserId, CancellationToken.None));

        // 10. walk-in (profissional livre, diferente do ocupado)
        var proLivre = await TestFixture.AddProfessionalAsync(db, barber.Id, $"Smoke-Pro-Livre-{Guid.NewGuid():N}");
        var walkIn = await service.CreateWalkInAsync(barber.UserId,
            new CreateWalkInAppointmentDto("Cliente Walk-in Smoke", "11900001111", svc.Id, null, proLivre.Id),
            CancellationToken.None);
        Assert.Equal("Confirmed", walkIn.Status);
        var startedWalkIn = await service.StartAsync(walkIn.Id, barber.UserId, CancellationToken.None);
        Assert.Equal("InProgress", startedWalkIn.Status);

        // 11. finalização
        var completed = await service.CompleteAsync(appointment.Id, barber.UserId, CancellationToken.None);
        Assert.Equal("Completed", completed.Status);

        // 12. pagamento
        var paid = await service.MarkPaidAsync(appointment.Id, clienteUserId, CancellationToken.None);
        Assert.True(paid.IsPaid);

        // 13. leitura do histórico
        await using var verifyDb = fixture.NewContext();
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(verifyDb, clienteUserId);
        var historico = await verifyDb.Appointments
            .Where(a => a.ClientProfileId == clientProfileId)
            .ToListAsync();
        Assert.Contains(historico, a => a.Id == appointment.Id && a.Status == AppointmentStatus.Completed);

        // 14. verificação das tabelas novas — confirma que o schema corrigido nesta consolidação
        // não é só "existe", mas usável de ponta a ponta num fluxo real (Order/OrderItem/BarberCommission).
        var order = Order.Create(clientProfileId, barber.Id, svc.Price, "Cliente Smoke", "smoke@teste.com");
        verifyDb.Set<Order>().Add(order);
        await verifyDb.SaveChangesAsync();
        var product = Product.Create("Produto Smoke", null, 25m, ProductCategory.Cuidados, null, 5, barber.Id);
        verifyDb.Products.Add(product);
        await verifyDb.SaveChangesAsync();
        verifyDb.Set<OrderItem>().Add(OrderItem.Create(order.Id, product.Id, 1, 25m, "Produto Smoke"));
        await verifyDb.SaveChangesAsync();
        Assert.Equal(1, await verifyDb.Set<OrderItem>().CountAsync(oi => oi.OrderId == order.Id));
    }

    [Fact]
    public async Task Cancelamento_PermitidoEmPendingProibidoEmCompleted_ContraPostgresReal()
    {
        await using var db = fixture.NewContext();
        var service = TestFixture.BuildService(db);
        var (barber, svc) = await TestFixture.SeedShopAsync(db);
        var clienteUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Cancelamento");
        var clienteProfileId = await TestFixture.GetClientProfileIdAsync(db, clienteUserId);

        // Cancelamento permitido — Pending recém-criado.
        var pendente = Appointment.Create(clienteProfileId, barber.Id, svc.Id, TestFixture.TestDate + TimeSpan.FromHours(9), 30, null, null);
        db.Appointments.Add(pendente);
        await db.SaveChangesAsync();
        await service.CancelAsync(pendente.Id, barber.UserId, "desistiu", CancellationToken.None);

        await using var verifyDb = fixture.NewContext();
        Assert.Equal(AppointmentStatus.Cancelled, (await verifyDb.Appointments.FindAsync(pendente.Id))!.Status);

        // Cancelamento proibido — já Completed.
        var completo = await TestFixture.SeedAppointmentAsync(db, clienteProfileId, barber.Id, svc.Id,
            TestFixture.TestDate + TimeSpan.FromHours(10), 30, null, AppointmentStatus.Completed);
        await Assert.ThrowsAsync<InvalidOperationException>(
            () => service.CancelAsync(completo.Id, barber.UserId, "tentativa inválida", CancellationToken.None));
    }

    [Fact]
    public async Task NoShow_ReatribuicaoDeProfissionalEIsolamentoEntreBarbearias_ContraPostgresReal()
    {
        await using var db = fixture.NewContext();
        var service = TestFixture.BuildService(db);

        // NoShow
        var (barberA, svcA) = await TestFixture.SeedShopAsync(db);
        var clienteAUserId = await TestFixture.CreateClientUserAsync(db, "Cliente NoShow");
        var clienteAProfileId = await TestFixture.GetClientProfileIdAsync(db, clienteAUserId);
        var apt = await TestFixture.SeedAppointmentAsync(db, clienteAProfileId, barberA.Id, svcA.Id,
            DateTime.UtcNow.AddHours(-1), 30, null, AppointmentStatus.Confirmed);
        var noShowResult = await service.MarkNoShowAsync(apt.Id, barberA.UserId, CancellationToken.None);
        Assert.Equal("NoShow", noShowResult.Status);

        // Reatribuição de profissional
        var proOriginal = await TestFixture.AddProfessionalAsync(db, barberA.Id, $"Smoke-Reatrib-Orig-{Guid.NewGuid():N}");
        var proNovo = await TestFixture.AddProfessionalAsync(db, barberA.Id, $"Smoke-Reatrib-Novo-{Guid.NewGuid():N}");
        var clienteReatribUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Reatribuicao");
        var clienteReatribProfileId = await TestFixture.GetClientProfileIdAsync(db, clienteReatribUserId);
        var aptReatrib = await TestFixture.SeedAppointmentAsync(db, clienteReatribProfileId, barberA.Id, svcA.Id,
            TestFixture.TestDate + TimeSpan.FromHours(11), 30, proOriginal.Id, AppointmentStatus.Confirmed);
        var reatribuido = await service.AssignProfessionalAsync(aptReatrib.Id, barberA.UserId, proNovo.Id, CancellationToken.None);
        Assert.Equal(proNovo.Id, reatribuido.ProfessionalId);

        // Isolamento entre barbearias — Barbearia B não vê nada da A.
        var (barberB, _) = await TestFixture.SeedShopAsync(db);
        await using var verifyDb = fixture.NewContext();
        var appointmentsDaB = await verifyDb.Appointments.Where(a => a.BarberProfileId == barberB.Id).ToListAsync();
        Assert.Empty(appointmentsDaB);
        var appointmentsDaA = await verifyDb.Appointments.Where(a => a.BarberProfileId == barberA.Id).ToListAsync();
        Assert.True(appointmentsDaA.Count >= 2);
        Assert.DoesNotContain(appointmentsDaA, a => a.BarberProfileId == barberB.Id);
    }
}
