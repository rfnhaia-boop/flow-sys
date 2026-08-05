using BarberShop.Application.Services;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using BarberShop.Infrastructure.Data;
using BarberShop.Infrastructure.Repositories;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace BarberShop.Tests;

// Fixture de integração leve: banco SQLite real em memória (mesma engine usada em dev), com
// os repositórios reais e o AppointmentService real por cima — testa a lógica de negócio E a
// tradução das consultas LINQ pro banco, não uma reimplementação em memória à parte.
public static class TestFixture
{
    // Sempre a próxima segunda-feira, pelo menos 14 dias à frente de "agora" — DayOfWeek
    // previsível pra configurar a Availability de teste, mas nunca uma data fixa do calendário
    // (uma data absoluta no passado quebra silenciosamente todo teste que depende de "isso é
    // futuro" assim que o relógio real ultrapassa ela — foi exatamente o que aconteceu aqui).
    public static readonly DateTime TestDate = NextMondayAtLeast(DateTime.UtcNow.Date, 14);

    private static DateTime NextMondayAtLeast(DateTime fromDate, int minDaysAhead)
    {
        var candidate = fromDate.AddDays(minDaysAhead);
        var daysUntilMonday = ((int)DayOfWeek.Monday - (int)candidate.DayOfWeek + 7) % 7;
        return DateTime.SpecifyKind(candidate.AddDays(daysUntilMonday), DateTimeKind.Utc);
    }
    public static DayOfWeekEnum TestDayOfWeek => (DayOfWeekEnum)TestDate.DayOfWeek;

    public static (AppDbContext Db, SqliteConnection Connection) CreateDb()
    {
        var connection = new SqliteConnection("DataSource=:memory:");
        connection.Open();
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlite(connection).Options;
        var db = new AppDbContext(options);
        db.Database.EnsureCreated();
        return (db, connection);
    }

    public static AppointmentService BuildService(AppDbContext db) => BuildService(db, new FakeWhatsAppService());

    // Overload que expõe o fake do WhatsApp pro teste inspecionar chamadas/simular falha.
    public static AppointmentService BuildService(AppDbContext db, FakeWhatsAppService whatsApp) => new(
        new AppointmentRepository(db),
        new BarberRepository(db),
        new UserRepository(db),
        whatsApp,
        new BaseRepository<ClientProfile>(db),
        new FakeNotificationService(),
        new BaseRepository<BookingUpsell>(db),
        new BaseRepository<Product>(db),
        new BaseRepository<AppointmentUpsellItem>(db),
        new BaseRepository<Professional>(db),
        new BaseRepository<ProfessionalServiceCommission>(db),
        new BaseRepository<ProfessionalDisabledService>(db),
        new BaseRepository<UserCoupon>(db),
        new BaseRepository<Coupon>(db),
        new BaseRepository<ClientLoyaltySubscription>(db),
        new BaseRepository<LoyaltyPlan>(db),
        new BaseRepository<LoyaltyPlanService>(db),
        new BaseRepository<DayOff>(db),
        new BaseRepository<ScheduleBlock>(db),
        new BaseRepository<BarberStaffMembership>(db),
        new BaseRepository<AppointmentEvent>(db),
        new OperationalJourneyRepository(db),
        new UnitOfWork(db),
        NullLogger<AppointmentService>.Instance);

    // Barbearia com grade geral 08:00-18:00 no dia de teste (um período só), slot de 30min, e um
    // serviço de durationMinutes. Sem profissional nenhum ainda (cada teste adiciona o que precisar).
    public static async Task<(BarberProfile Barber, Service Service)> SeedShopAsync(AppDbContext db, int serviceDurationMinutes = 30)
    {
        var barberUser = User.CreateBarber("Dono", $"barber-{Guid.NewGuid():N}@test.com", "hash", "11999999999");
        db.Users.Add(barberUser);
        await db.SaveChangesAsync();

        var barber = BarberProfile.Create(barberUser.Id, "Barbearia Teste", "Dono", "11999999999");
        barber.CompleteOnboarding(isSoloOperation: true);
        db.BarberProfiles.Add(barber);

        var service = Service.Create(barber.Id, "Corte", 50m, serviceDurationMinutes);
        db.Services.Add(service);

        await SeedAvailabilityDayAsync(db, barber.Id, null, TestDayOfWeek, [(TimeSpan.FromHours(8), TimeSpan.FromHours(18))]);

        await db.SaveChangesAsync();
        return (barber, service);
    }

    // Cria um dia de disponibilidade (geral se professionalId for null, override se preenchido)
    // com um ou mais períodos — o jeito real de configurar horário desde a Entrega 3 (Bloco 1).
    public static async Task<Availability> SeedAvailabilityDayAsync(AppDbContext db, Guid barberProfileId, Guid? professionalId,
        DayOfWeekEnum dayOfWeek, List<(TimeSpan Start, TimeSpan End)> periods, int slotIntervalMinutes = 30, bool isWorking = true)
    {
        var availability = Availability.Create(barberProfileId, dayOfWeek, isWorking, slotIntervalMinutes, professionalId);
        db.Availabilities.Add(availability);
        await db.SaveChangesAsync();

        foreach (var (start, end) in periods)
            db.Set<AvailabilityPeriod>().Add(AvailabilityPeriod.Create(availability.Id, start, end));
        await db.SaveChangesAsync();

        return availability;
    }

    public static Application.Services.AvailabilityService BuildAvailabilityService(AppDbContext db) => new(
        new BarberRepository(db),
        new BaseRepository<Professional>(db),
        new BaseRepository<Availability>(db),
        new BaseRepository<AvailabilityPeriod>(db),
        new UnitOfWork(db));

    public static Application.Services.DayOffService BuildDayOffService(AppDbContext db) => new(
        new BaseRepository<Professional>(db),
        new BaseRepository<DayOff>(db));

    public static Application.Services.ScheduleBlockService BuildScheduleBlockService(AppDbContext db) => new(
        new BaseRepository<Professional>(db),
        new BaseRepository<ScheduleBlock>(db));

    public static async Task<DayOff> SeedDayOffAsync(AppDbContext db, Guid barberProfileId, DateTime dateFrom, DateTime? dateTo = null, Guid? professionalId = null, string? reason = null)
    {
        var dayOff = DayOff.Create(barberProfileId, dateFrom, dateTo, reason, professionalId);
        db.DaysOff.Add(dayOff);
        await db.SaveChangesAsync();
        return dayOff;
    }

    public static async Task<ScheduleBlock> SeedScheduleBlockAsync(AppDbContext db, Guid barberProfileId, DateTime startAt, DateTime endAt, Guid? professionalId = null, string? reason = null)
    {
        var block = ScheduleBlock.Create(barberProfileId, startAt, endAt, reason, professionalId);
        db.ScheduleBlocks.Add(block);
        await db.SaveChangesAsync();
        return block;
    }

    public static async Task<User> SeedReceptionistAsync(AppDbContext db, Guid barberProfileId, string name = "Recepcionista Teste", bool isActive = true)
    {
        var user = User.CreateReceptionist(name, $"recep-{Guid.NewGuid():N}@test.com", "hash", "11922221111");
        db.Users.Add(user);
        await db.SaveChangesAsync();

        var membership = BarberStaffMembership.Create(user.Id, barberProfileId, StaffRole.Receptionist);
        db.BarberStaffMemberships.Add(membership);
        if (!isActive) membership.Deactivate();
        await db.SaveChangesAsync();

        return user;
    }

    public static async Task<Professional> AddProfessionalAsync(AppDbContext db, Guid barberProfileId, string name)
    {
        var pro = Professional.Create(barberProfileId, name, null, null, 0, 50);
        db.Professionals.Add(pro);
        await db.SaveChangesAsync();
        return pro;
    }

    public static async Task<Guid> CreateClientUserAsync(AppDbContext db, string name = "Cliente Teste")
    {
        var user = User.CreateClient(name, $"client-{Guid.NewGuid():N}@test.com", "hash", "11988888888");
        db.Users.Add(user);
        await db.SaveChangesAsync();
        return user.Id;
    }

    // Cria um agendamento Confirmed direto no banco (bypassando o AppointmentService), pra
    // preparar o cenário ("profissional X já está ocupado às 10h") sem depender do fluxo de criação.
    public static async Task<Appointment> SeedAppointmentAsync(AppDbContext db, Guid clientProfileId, Guid barberProfileId,
        Guid serviceId, DateTime scheduledAtUtc, int durationMinutes, Guid? professionalId, AppointmentStatus status = AppointmentStatus.Confirmed)
    {
        var appointment = Appointment.Create(clientProfileId, barberProfileId, serviceId, scheduledAtUtc, durationMinutes, null, professionalId);
        switch (status)
        {
            case AppointmentStatus.Confirmed:
                appointment.Confirm();
                break;
            case AppointmentStatus.Cancelled:
                appointment.Cancel("teste");
                break;
            case AppointmentStatus.InProgress:
                appointment.Confirm();
                appointment.Start();
                break;
            case AppointmentStatus.Completed:
                appointment.Confirm();
                appointment.Start();
                appointment.Complete();
                break;
        }
        db.Appointments.Add(appointment);
        await db.SaveChangesAsync();
        return appointment;
    }

    public static async Task<Guid> GetClientProfileIdAsync(AppDbContext db, Guid clientUserId)
        => (await db.ClientProfiles.FirstAsync(p => p.UserId == clientUserId)).Id;
}
