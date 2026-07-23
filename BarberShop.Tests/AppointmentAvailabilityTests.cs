using BarberShop.Application.DTOs;
using BarberShop.Domain.Enums;

namespace BarberShop.Tests;

// Cenários da Entrega 1 (motor de disponibilidade multiprofissional). Cada teste sobe um
// banco SQLite em memória isolado, roda o AppointmentService de verdade por cima dos
// repositórios reais, e derruba tudo no fim — sem mocks de banco, sem estado compartilhado.
public class AppointmentAvailabilityTests
{
    // Converte "hora em Brasília" pro instante UTC real, do mesmo jeito que o motor de slots calcula.
    private static DateTime Brt(int hour, int minute = 0)
        => TestFixture.TestDate + TimeSpan.FromHours(hour) + TimeSpan.FromMinutes(minute) + TimeSpan.FromHours(3);

    // CENÁRIO 1: Profissional A ocupado às 10h, B livre às 10h — consulta de slots de B retorna 10h.
    [Fact]
    public async Task Slots_DoProfissionalEspecifico_NaoBloqueiaPorConflitoDeOutroProfissional()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db, serviceDurationMinutes: 30);
        var proA = await TestFixture.AddProfessionalAsync(db, barber.Id, "Ana");
        var proB = await TestFixture.AddProfessionalAsync(db, barber.Id, "Bruno");

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(10), 30, proA.Id);

        var slotsForB = (await service.GetAvailableSlotsAsync(barber.Id, svc.Id, TestFixture.TestDate, proB.Id)).ToList();

        var tenAmSlot = slotsForB.Single(s => s.DateTime == Brt(10));
        Assert.True(tenAmSlot.IsAvailable);
    }

    // CENÁRIO 2: mesmo cenário acima — "qualquer profissional" também retorna 10h (B está livre).
    [Fact]
    public async Task Slots_QualquerProfissional_RetornaHorarioSeAoMenosUmEstiverLivre()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db, serviceDurationMinutes: 30);
        var proA = await TestFixture.AddProfessionalAsync(db, barber.Id, "Ana");
        await TestFixture.AddProfessionalAsync(db, barber.Id, "Bruno");

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(10), 30, proA.Id);

        var anySlots = (await service.GetAvailableSlotsAsync(barber.Id, svc.Id, TestFixture.TestDate, professionalId: null)).ToList();

        var tenAmSlot = anySlots.Single(s => s.DateTime == Brt(10));
        Assert.True(tenAmSlot.IsAvailable);
    }

    // CENÁRIO 3: A e B livres nesse horário; A já tem 240min agendados no dia, B tem 90min —
    // autoatribuição escolhe B (menor carga).
    [Fact]
    public async Task Create_QualquerProfissional_EscolheQuemTemMenosCargaNoDia()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db, serviceDurationMinutes: 30);
        var proA = await TestFixture.AddProfessionalAsync(db, barber.Id, "Ana");
        var proB = await TestFixture.AddProfessionalAsync(db, barber.Id, "Bruno");

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);

        // A: 240 minutos agendados (4x 60min, fora do horário-alvo das 14h)
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(8), 60, proA.Id);
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(9), 60, proA.Id);
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(16), 60, proA.Id);
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(17), 60, proA.Id);
        // B: 90 minutos agendados (3x 30min, fora do horário-alvo das 14h)
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(8), 30, proB.Id);
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(8, 30), 30, proB.Id);
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(9), 30, proB.Id);

        var newClientUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Novo");
        var dto = new CreateAppointmentDto(barber.Id, svc.Id, Brt(14), null);

        var result = await service.CreateAsync(newClientUserId, dto);

        Assert.Equal(proB.Id, result.ProfessionalId);
    }

    // CENÁRIO 4: A e B com a mesma carga — desempate determinístico (nunca aleatório).
    [Fact]
    public async Task Create_QualquerProfissional_ComEmpateDeCarga_DesempataDeFormaDeterministica()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db, serviceDurationMinutes: 30);
        // Nomes escolhidos de propósito: "Ana" vem antes de "Bruno" no desempate alfabético.
        await TestFixture.AddProfessionalAsync(db, barber.Id, "Ana");
        await TestFixture.AddProfessionalAsync(db, barber.Id, "Bruno");

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var dto = new CreateAppointmentDto(barber.Id, svc.Id, Brt(11), null);

        var result1 = await service.CreateAsync(clientUserId, dto);

        // Repete em um banco novo, do zero, com o mesmo cenário — tem que dar o mesmo resultado.
        var (db2, connection2) = TestFixture.CreateDb();
        await using var _2 = connection2;
        var service2 = TestFixture.BuildService(db2);
        var (barber2, svc2) = await TestFixture.SeedShopAsync(db2, serviceDurationMinutes: 30);
        await TestFixture.AddProfessionalAsync(db2, barber2.Id, "Ana");
        await TestFixture.AddProfessionalAsync(db2, barber2.Id, "Bruno");
        var clientUserId2 = await TestFixture.CreateClientUserAsync(db2);
        var result2 = await service2.CreateAsync(clientUserId2, new CreateAppointmentDto(barber2.Id, svc2.Id, Brt(11), null));

        var chosenName1 = (await db.Professionals.FindAsync(result1.ProfessionalId))!.Name;
        var chosenName2 = (await db2.Professionals.FindAsync(result2.ProfessionalId))!.Name;

        Assert.Equal("Ana", chosenName1);
        Assert.Equal(chosenName1, chosenName2);
    }

    // CENÁRIO 5: todos ocupados — criação retorna erro claro e nada é persistido.
    [Fact]
    public async Task Create_QualquerProfissional_SemNinguemDisponivel_LancaErroENaoPersisteNada()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db, serviceDurationMinutes: 30);
        var proA = await TestFixture.AddProfessionalAsync(db, barber.Id, "Ana");
        var proB = await TestFixture.AddProfessionalAsync(db, barber.Id, "Bruno");

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(15), 30, proA.Id);
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(15), 30, proB.Id);

        var newClientUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Novo");
        var dto = new CreateAppointmentDto(barber.Id, svc.Id, Brt(15), null);

        var beforeCount = db.Appointments.Count();
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CreateAsync(newClientUserId, dto));
        var afterCount = db.Appointments.Count();

        Assert.Equal(beforeCount, afterCount);
    }

    // CENÁRIO 6: dois agendamentos cruzam parcialmente (10h-11h existente x 10h30-11h novo) — conflito.
    [Fact]
    public async Task Create_ComSobreposicaoParcialDeIntervalo_EDetectadaComoConflito()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db, serviceDurationMinutes: 30);
        var proC = await TestFixture.AddProfessionalAsync(db, barber.Id, "Carlos");

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        // Existente: 10h-11h (60 min)
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(10), 60, proC.Id);

        var newClientUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Novo");
        // Novo: 10h30-11h (30 min) — cruza os últimos 30min do existente.
        var dto = new CreateAppointmentDto(barber.Id, svc.Id, Brt(10, 30), null, ProfessionalId: proC.Id);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.CreateAsync(newClientUserId, dto));
        Assert.Single(db.Appointments); // só o agendamento existente, nada novo foi criado
    }

    // CENÁRIO 7: agendamento Cancelled no intervalo — horário permanece disponível.
    [Fact]
    public async Task Slots_ComAgendamentoCancelado_HorarioContinuaDisponivel()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db, serviceDurationMinutes: 30);
        var proD = await TestFixture.AddProfessionalAsync(db, barber.Id, "Daniela");

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(10), 30, proD.Id, AppointmentStatus.Cancelled);

        var slots = (await service.GetAvailableSlotsAsync(barber.Id, svc.Id, TestFixture.TestDate, proD.Id)).ToList();
        var tenAmSlot = slots.Single(s => s.DateTime == Brt(10));

        Assert.True(tenAmSlot.IsAvailable);
    }

    // Fechamento da Entrega 1: Completed é histórico e não deve bloquear nem em GetAvailableSlots
    // nem na criação de um novo agendamento — mesmo caindo sobre o intervalo do atendimento já concluído.
    [Fact]
    public async Task Completed_NaoBloqueiaSlotNemImpedeNovaCriacaoNoMesmoIntervalo()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db, serviceDurationMinutes: 30);
        var proE = await TestFixture.AddProfessionalAsync(db, barber.Id, "Elisa");

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(10), 30, proE.Id, AppointmentStatus.Completed);

        var slots = (await service.GetAvailableSlotsAsync(barber.Id, svc.Id, TestFixture.TestDate, proE.Id)).ToList();
        var tenAmSlot = slots.Single(s => s.DateTime == Brt(10));
        Assert.True(tenAmSlot.IsAvailable);

        var newClientUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Novo");
        var dto = new CreateAppointmentDto(barber.Id, svc.Id, Brt(10), null, ProfessionalId: proE.Id);
        var result = await service.CreateAsync(newClientUserId, dto);

        Assert.Equal(proE.Id, result.ProfessionalId);
        Assert.Equal(2, db.Appointments.Count()); // o Completed antigo + o novo, sem erro nenhum
    }

    // Ajuste final: Completed não bloqueia horário (BlocksSlot), mas CONTA como carga diária
    // (CountsTowardDailyLoad) — são duas regras deliberadamente diferentes, não a mesma reaproveitada.
    [Fact]
    public async Task Create_QualquerProfissional_CompletedContaComoCargaMasNaoBloqueiaHorario()
    {
        var (db, connection) = TestFixture.CreateDb();
        await using var _ = connection;
        var service = TestFixture.BuildService(db);

        var (barber, svc) = await TestFixture.SeedShopAsync(db, serviceDurationMinutes: 30);
        var proA = await TestFixture.AddProfessionalAsync(db, barber.Id, "Ana");
        var proB = await TestFixture.AddProfessionalAsync(db, barber.Id, "Bruno");

        var clientUserId = await TestFixture.CreateClientUserAsync(db);
        var clientProfileId = await TestFixture.GetClientProfileIdAsync(db, clientUserId);
        // A já concluiu 120 minutos exatamente no horário que será solicitado de novo.
        await TestFixture.SeedAppointmentAsync(db, clientProfileId, barber.Id, svc.Id, Brt(10), 120, proA.Id, AppointmentStatus.Completed);

        // Confirma que o Completed de A não bloqueia o horário solicitado.
        var slotsForA = (await service.GetAvailableSlotsAsync(barber.Id, svc.Id, TestFixture.TestDate, proA.Id)).ToList();
        var tenAmSlotForA = slotsForA.Single(s => s.DateTime == Brt(10));
        Assert.True(tenAmSlotForA.IsAvailable);

        // "Qualquer profissional" no mesmo horário: A tem 120min de carga (Completed conta), B tem 0 —
        // mesmo os dois estando livres ali, a autoatribuição deve preferir B.
        var newClientUserId = await TestFixture.CreateClientUserAsync(db, "Cliente Novo");
        var dto = new CreateAppointmentDto(barber.Id, svc.Id, Brt(10), null);
        var result = await service.CreateAsync(newClientUserId, dto);

        Assert.Equal(proB.Id, result.ProfessionalId);
    }
}
