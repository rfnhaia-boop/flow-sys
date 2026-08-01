using BarberShop.Application.DTOs;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace BarberShop.Tests;

// Validação de concorrência GENUÍNA (não sequencial) contra PostgreSQL real via Testcontainers —
// complementa AppointmentGuardTests (SQLite, chamadas sequenciais). Cada operação concorrente usa
// seu próprio AppDbContext/AppointmentService, disparados via Barrier pra atingir a região crítica
// (checagem de conflito + gravação, dentro da transação Serializable) o mais próximo possível do
// mesmo instante real — reproduzindo duas requisições HTTP simultâneas de verdade.
[Collection("Postgres")]
public class AppointmentPostgresConcurrencyTests(PostgresConcurrencyFixture fixture)
{
    private static async Task<(bool Success, Exception? Error)> RunAsync(Barrier barrier, Func<Task> operation)
    {
        barrier.SignalAndWait();
        try
        {
            await operation();
            return (true, null);
        }
        catch (Exception ex)
        {
            return (false, ex);
        }
    }

    [Fact]
    public async Task CenarioA_DoisIniciosSimultaneos_ExatamenteUmVenceAOutroFicaEmEstadoValido()
    {
        Guid barberUserId, apt1Id, apt2Id, proId, barberProfileId;
        await using (var seedDb = fixture.NewContext())
        {
            var (barber, svc) = await TestFixture.SeedShopAsync(seedDb);
            var pro = await TestFixture.AddProfessionalAsync(seedDb, barber.Id, $"Pro-A-{Guid.NewGuid():N}");
            var cliente1 = await TestFixture.CreateClientUserAsync(seedDb, "Concorrencia Cliente 1");
            var cliente1ProfileId = await TestFixture.GetClientProfileIdAsync(seedDb, cliente1);
            var apt1 = await TestFixture.SeedAppointmentAsync(seedDb, cliente1ProfileId, barber.Id, svc.Id,
                DateTime.UtcNow.AddMinutes(-10), 30, pro.Id, AppointmentStatus.Confirmed);
            var cliente2 = await TestFixture.CreateClientUserAsync(seedDb, "Concorrencia Cliente 2");
            var cliente2ProfileId = await TestFixture.GetClientProfileIdAsync(seedDb, cliente2);
            var apt2 = await TestFixture.SeedAppointmentAsync(seedDb, cliente2ProfileId, barber.Id, svc.Id,
                DateTime.UtcNow.AddMinutes(-5), 30, pro.Id, AppointmentStatus.Confirmed);
            seedDb.OperationalJourneys.Add(OperationalJourney.Open(barber.Id, barber.UserId, 0m, null));
            await seedDb.SaveChangesAsync();

            barberUserId = barber.UserId;
            apt1Id = apt1.Id;
            apt2Id = apt2.Id;
            proId = pro.Id;
            barberProfileId = barber.Id;
        }

        var barrier = new Barrier(2);
        var task1 = Task.Run(() => RunAsync(barrier, async () =>
        {
            await using var db = fixture.NewContext();
            var service = TestFixture.BuildService(db);
            await service.StartAsync(apt1Id, barberUserId, CancellationToken.None);
        }));
        var task2 = Task.Run(() => RunAsync(barrier, async () =>
        {
            await using var db = fixture.NewContext();
            var service = TestFixture.BuildService(db);
            await service.StartAsync(apt2Id, barberUserId, CancellationToken.None);
        }));

        var results = await Task.WhenAll(task1, task2);

        Assert.Equal(1, results.Count(r => r.Success));
        Assert.Equal(1, results.Count(r => !r.Success));
        Assert.All(results.Where(r => !r.Success), r => Assert.IsType<InvalidOperationException>(r.Error));

        // Estado final direto no banco — não confia só no retorno do service.
        await using var verifyDb = fixture.NewContext();
        var emAndamento = await verifyDb.Appointments.CountAsync(a => a.ProfessionalId == proId && a.Status == AppointmentStatus.InProgress);
        Assert.Equal(1, emAndamento);
        var todos = await verifyDb.Appointments.Where(a => a.Id == apt1Id || a.Id == apt2Id).ToListAsync();
        Assert.All(todos, a => Assert.True(a.Status is AppointmentStatus.InProgress or AppointmentStatus.Confirmed));
    }

    [Fact]
    public async Task CenarioB_DoisWalkInsSimultaneos_AmbosEntramNaFilaSemOcuparOProfissional()
    {
        Guid barberUserId, proId, svcId;
        await using (var seedDb = fixture.NewContext())
        {
            var (barber, svc) = await TestFixture.SeedShopAsync(seedDb);
            var pro = await TestFixture.AddProfessionalAsync(seedDb, barber.Id, $"Pro-B-{Guid.NewGuid():N}");
            barberUserId = barber.UserId;
            proId = pro.Id;
            svcId = svc.Id;
        }

        var barrier = new Barrier(2);
        var task1 = Task.Run(() => RunAsync(barrier, async () =>
        {
            await using var db = fixture.NewContext();
            var service = TestFixture.BuildService(db);
            await service.CreateWalkInAsync(barberUserId,
                new CreateWalkInAppointmentDto("Walk-in Concorrente 1", "11900000001", svcId, null, proId),
                CancellationToken.None);
        }));
        var task2 = Task.Run(() => RunAsync(barrier, async () =>
        {
            await using var db = fixture.NewContext();
            var service = TestFixture.BuildService(db);
            await service.CreateWalkInAsync(barberUserId,
                new CreateWalkInAppointmentDto("Walk-in Concorrente 2", "11900000002", svcId, null, proId),
                CancellationToken.None);
        }));

        var results = await Task.WhenAll(task1, task2);

        Assert.Equal(2, results.Count(r => r.Success));

        await using var verifyDb = fixture.NewContext();
        var emAndamento = await verifyDb.Appointments.CountAsync(a => a.ProfessionalId == proId && a.Status == AppointmentStatus.InProgress);
        var confirmados = await verifyDb.Appointments.CountAsync(a => a.ProfessionalId == proId && a.Status == AppointmentStatus.Confirmed);
        Assert.Equal(0, emAndamento);
        Assert.Equal(2, confirmados);
    }

    [Fact]
    public async Task CenarioC_AtendimentoAtivoAtrasado_BloqueiaInicioEWalkInSobCargaConcorrente()
    {
        Guid barberUserId, proId, svcId, aptFolgaId;
        await using (var seedDb = fixture.NewContext())
        {
            var (barber, svc) = await TestFixture.SeedShopAsync(seedDb);
            var pro = await TestFixture.AddProfessionalAsync(seedDb, barber.Id, $"Pro-C-{Guid.NewGuid():N}");

            // Atendimento InProgress cuja janela original (ScheduledAt/EndsAt) já está no passado —
            // exatamente o cenário que causava o bug original.
            var clienteAtrasado = await TestFixture.CreateClientUserAsync(seedDb, "Cliente Atrasado Postgres");
            var clienteAtrasadoProfileId = await TestFixture.GetClientProfileIdAsync(seedDb, clienteAtrasado);
            await TestFixture.SeedAppointmentAsync(seedDb, clienteAtrasadoProfileId, barber.Id, svc.Id,
                DateTime.UtcNow.AddHours(-3), 30, pro.Id, AppointmentStatus.InProgress);

            var clienteFolga = await TestFixture.CreateClientUserAsync(seedDb, "Cliente Tentando Iniciar");
            var clienteFolgaProfileId = await TestFixture.GetClientProfileIdAsync(seedDb, clienteFolga);
            var aptFolga = await TestFixture.SeedAppointmentAsync(seedDb, clienteFolgaProfileId, barber.Id, svc.Id,
                DateTime.UtcNow.AddMinutes(-2), 30, pro.Id, AppointmentStatus.Confirmed);
            seedDb.OperationalJourneys.Add(OperationalJourney.Open(barber.Id, barber.UserId, 0m, null));
            await seedDb.SaveChangesAsync();

            barberUserId = barber.UserId;
            proId = pro.Id;
            svcId = svc.Id;
            aptFolgaId = aptFolga.Id;
        }

        var barrier = new Barrier(2);
        var taskStart = Task.Run(() => RunAsync(barrier, async () =>
        {
            await using var db = fixture.NewContext();
            var service = TestFixture.BuildService(db);
            await service.StartAsync(aptFolgaId, barberUserId, CancellationToken.None);
        }));
        var taskWalkIn = Task.Run(() => RunAsync(barrier, async () =>
        {
            await using var db = fixture.NewContext();
            var service = TestFixture.BuildService(db);
            await service.CreateWalkInAsync(barberUserId,
                new CreateWalkInAppointmentDto("Walk-in Enquanto Atrasado Postgres", "11900000003", svcId, null, proId),
                CancellationToken.None);
        }));

        var results = await Task.WhenAll(taskStart, taskWalkIn);

        // Iniciar falha porque o profissional já está ocupado. O walk-in apenas entra na fila
        // (Confirmed + check-in), portanto não tenta ocupar o profissional imediatamente.
        Assert.False(results[0].Success);
        Assert.IsType<InvalidOperationException>(results[0].Error);
        Assert.True(results[1].Success);

        await using var verifyDb = fixture.NewContext();
        var emAndamento = await verifyDb.Appointments.CountAsync(a => a.ProfessionalId == proId && a.Status == AppointmentStatus.InProgress);
        Assert.Equal(1, emAndamento); // continua só o atendimento atrasado original
        var aptFolgaReloaded = await verifyDb.Appointments.FindAsync(aptFolgaId);
        Assert.Equal(AppointmentStatus.Confirmed, aptFolgaReloaded!.Status); // não virou InProgress
    }

    [Fact]
    public async Task CenarioD_OperacoesConcorrentesEmBarbeariasDiferentes_IsolamentoNaoVazaSobCarga()
    {
        Guid barberAUserId, proAId, aptAId;
        Guid barberBUserId, proBId, aptBId;
        await using (var seedDb = fixture.NewContext())
        {
            var (barberA, svcA) = await TestFixture.SeedShopAsync(seedDb);
            var proA = await TestFixture.AddProfessionalAsync(seedDb, barberA.Id, $"Pro-D-A-{Guid.NewGuid():N}");
            var clienteOcupandoA = await TestFixture.CreateClientUserAsync(seedDb, "Cliente Ocupando Barbearia A");
            var clienteOcupandoAProfileId = await TestFixture.GetClientProfileIdAsync(seedDb, clienteOcupandoA);
            await TestFixture.SeedAppointmentAsync(seedDb, clienteOcupandoAProfileId, barberA.Id, svcA.Id,
                DateTime.UtcNow.AddHours(-2), 30, proA.Id, AppointmentStatus.InProgress);
            var clienteTentandoA = await TestFixture.CreateClientUserAsync(seedDb, "Cliente Tentando Barbearia A");
            var clienteTentandoAProfileId = await TestFixture.GetClientProfileIdAsync(seedDb, clienteTentandoA);
            var aptA = await TestFixture.SeedAppointmentAsync(seedDb, clienteTentandoAProfileId, barberA.Id, svcA.Id,
                DateTime.UtcNow, 30, proA.Id, AppointmentStatus.Confirmed);

            var (barberB, svcB) = await TestFixture.SeedShopAsync(seedDb);
            var proB = await TestFixture.AddProfessionalAsync(seedDb, barberB.Id, $"Pro-D-B-{Guid.NewGuid():N}");
            var clienteB = await TestFixture.CreateClientUserAsync(seedDb, "Cliente Barbearia B");
            var clienteBProfileId = await TestFixture.GetClientProfileIdAsync(seedDb, clienteB);
            var aptB = await TestFixture.SeedAppointmentAsync(seedDb, clienteBProfileId, barberB.Id, svcB.Id,
                DateTime.UtcNow, 30, proB.Id, AppointmentStatus.Confirmed);
            seedDb.OperationalJourneys.AddRange(
                OperationalJourney.Open(barberA.Id, barberA.UserId, 0m, null),
                OperationalJourney.Open(barberB.Id, barberB.UserId, 0m, null));
            await seedDb.SaveChangesAsync();

            barberAUserId = barberA.UserId;
            proAId = proA.Id;
            aptAId = aptA.Id;
            barberBUserId = barberB.UserId;
            proBId = proB.Id;
            aptBId = aptB.Id;
        }

        var barrier = new Barrier(2);
        var taskA = Task.Run(() => RunAsync(barrier, async () =>
        {
            await using var db = fixture.NewContext();
            var service = TestFixture.BuildService(db);
            // Barbearia A: profissional já ocupado (InProgress atrasado) — início bloqueado.
            await service.StartAsync(aptAId, barberAUserId, CancellationToken.None);
        }));
        var taskB = Task.Run(() => RunAsync(barrier, async () =>
        {
            await using var db = fixture.NewContext();
            var service = TestFixture.BuildService(db);
            // Barbearia B: profissional livre, tenant diferente — não pode ser afetado pela A.
            await service.StartAsync(aptBId, barberBUserId, CancellationToken.None);
        }));

        var results = await Task.WhenAll(taskA, taskB);

        Assert.False(results[0].Success); // Barbearia A bloqueada
        Assert.True(results[1].Success);  // Barbearia B não afetada, mesmo disparada no mesmo instante

        await using var verifyDb = fixture.NewContext();
        var emAndamentoA = await verifyDb.Appointments.CountAsync(a => a.ProfessionalId == proAId && a.Status == AppointmentStatus.InProgress);
        var emAndamentoB = await verifyDb.Appointments.CountAsync(a => a.ProfessionalId == proBId && a.Status == AppointmentStatus.InProgress);
        Assert.Equal(1, emAndamentoA); // só o atendimento original — walk-in não entrou
        Assert.Equal(1, emAndamentoB); // o atendimento da B iniciou normalmente
    }
}
