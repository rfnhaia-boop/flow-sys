using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using BarberShop.Domain.Interfaces;
namespace BarberShop.Application.Services;

public class AppointmentService(
    IAppointmentRepository appointmentRepo,
    IBarberRepository barberRepo,
    IUserRepository userRepo,
    IWhatsAppService whatsApp,
    IRepository<ClientProfile> clientProfileRepo,
    INotificationService notificationService) : IAppointmentService
{
    public async Task<AppointmentDto> CreateAsync(Guid clientUserId, CreateAppointmentDto dto, CancellationToken ct = default)
    {
        var clientUser = await userRepo.GetByIdAsync(clientUserId, ct)
            ?? throw new KeyNotFoundException("Cliente não encontrado.");

        var barber = await barberRepo.GetWithDetailsAsync(dto.BarberProfileId, ct)
            ?? throw new KeyNotFoundException("Barbeiro não encontrado.");

        var service = barber.Services.FirstOrDefault(s => s.Id == dto.ServiceId)
            ?? throw new KeyNotFoundException("Serviço não encontrado.");

        var endTime = dto.ScheduledAt.AddMinutes(service.DurationMinutes);
        if (await appointmentRepo.HasConflictAsync(dto.BarberProfileId, dto.ScheduledAt, endTime, null, ct))
            throw new InvalidOperationException("Horário não disponível.");

        var profiles = await clientProfileRepo.FindAsync(p => p.UserId == clientUserId, ct);
        var clientProfile = profiles.FirstOrDefault()
            ?? throw new InvalidOperationException("Perfil de cliente não encontrado.");

        var appointment = Appointment.Create(clientProfile.Id, dto.BarberProfileId, dto.ServiceId,
            dto.ScheduledAt, service.DurationMinutes, dto.Notes);

        await appointmentRepo.AddAsync(appointment, ct);
        await appointmentRepo.SaveChangesAsync(ct);

        // Notifica o barbeiro sobre o novo agendamento
        await notificationService.NotifyBarberNewAppointment(
            barber.UserId, clientUser.Name, dto.ScheduledAt, service.Name, ct);

        // Tenta enviar WhatsApp (não bloqueia se falhar)
        try { await whatsApp.SendConfirmationAsync(clientUser.Phone, clientUser.Name, barber.BarberName, dto.ScheduledAt, service.Name); }
        catch { /* WhatsApp é opcional */ }

        return BuildDto(appointment, clientUser.Name, clientUser.Phone, barber.BarberName, barber.ShopName, service);
    }

    public async Task<AppointmentDto> ConfirmAsync(Guid appointmentId, Guid barberUserId, CancellationToken ct = default)
    {
        var barber = await barberRepo.GetByUserIdAsync(barberUserId, ct)
            ?? throw new KeyNotFoundException("Barbeiro não encontrado.");

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.BarberProfileId != barber.Id)
            throw new UnauthorizedAccessException("Sem permissão.");

        appointment.Confirm();
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);

        // Descobre o userId do cliente para notificar
        var clientProfiles = await clientProfileRepo.FindAsync(p => p.Id == appointment.ClientProfileId, ct);
        var clientProfile = clientProfiles.FirstOrDefault();
        if (clientProfile != null)
        {
            await notificationService.NotifyClientConfirmed(
                clientProfile.UserId, barber.BarberName, appointment.ScheduledAt, "", ct);
        }

        var dayAppts = await appointmentRepo.GetByBarberAsync(barber.Id, appointment.ScheduledAt.Date, ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barber.BarberName, barber.ShopName);
        return BuildDto(appointment, "", null, barber.BarberName, barber.ShopName, null);
    }

    public async Task CancelAsync(Guid appointmentId, Guid userId, string? reason, CancellationToken ct = default)
    {
        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        // Descobre quem cancelou e notifica o outro lado
        var barber = await barberRepo.GetByUserIdAsync(userId, ct);
        if (barber != null && barber.Id == appointment.BarberProfileId)
        {
            // Barbeiro cancelou → notifica cliente
            var clientProfiles = await clientProfileRepo.FindAsync(p => p.Id == appointment.ClientProfileId, ct);
            var cp = clientProfiles.FirstOrDefault();
            if (cp != null)
                await notificationService.NotifyClientCancelled(cp.UserId, barber.BarberName, appointment.ScheduledAt, ct);
        }
        else
        {
            // Cliente cancelou → notifica barbeiro
            var apptBarber = await barberRepo.GetByIdAsync(appointment.BarberProfileId, ct);
            if (apptBarber != null)
            {
                var clientUser = await userRepo.GetByIdAsync(userId, ct);
                if (clientUser != null)
                    await notificationService.NotifyBarberClientCancelled(apptBarber.UserId, clientUser.Name, appointment.ScheduledAt, ct);
            }
        }

        appointment.Cancel(reason);
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);
    }

    public async Task<AppointmentDto> RescheduleAsync(Guid appointmentId, Guid userId, DateTime newDateTime, CancellationToken ct = default)
    {
        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        var barber = await barberRepo.GetWithDetailsAsync(appointment.BarberProfileId, ct)!;
        var service = barber!.Services.FirstOrDefault(s => s.Id == appointment.ServiceId)
            ?? throw new KeyNotFoundException("Serviço não encontrado.");

        var endTime = newDateTime.AddMinutes(service.DurationMinutes);
        if (await appointmentRepo.HasConflictAsync(appointment.BarberProfileId, newDateTime, endTime, appointmentId, ct))
            throw new InvalidOperationException("Horário não disponível.");

        appointment.Reschedule(newDateTime, service.DurationMinutes);
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);

        return BuildDto(appointment, "", null, barber.BarberName, barber.ShopName, service);
    }

    public async Task<IEnumerable<TimeSlotDto>> GetAvailableSlotsAsync(Guid barberProfileId, Guid serviceId, DateTime date, CancellationToken ct = default)
    {
        var barber = await barberRepo.GetWithDetailsAsync(barberProfileId, ct)
            ?? throw new KeyNotFoundException("Barbeiro não encontrado.");

        var service = barber.Services.FirstOrDefault(s => s.Id == serviceId)
            ?? throw new KeyNotFoundException("Serviço não encontrado.");

        var dayOfWeek = (DayOfWeekEnum)date.DayOfWeek;
        var availability = barber.Availabilities.FirstOrDefault(a => a.DayOfWeek == dayOfWeek && a.IsWorking);
        if (availability == null) return [];

        var existingAppointments = await appointmentRepo.GetByBarberAsync(barberProfileId, date, ct);
        var slots = new List<TimeSlotDto>();
        var current = date.Date + availability.StartTime;
        var end = date.Date + availability.EndTime;

        while (current.AddMinutes(service.DurationMinutes) <= end)
        {
            var slotEnd = current.AddMinutes(service.DurationMinutes);
            var isOccupied = existingAppointments.Any(a =>
                a.Status != AppointmentStatus.Cancelled &&
                current < a.EndsAt && slotEnd > a.ScheduledAt);

            slots.Add(new TimeSlotDto(current, !isOccupied));
            current = current.AddMinutes(availability.SlotIntervalMinutes);
        }
        return slots;
    }

    public async Task<AppointmentDto> MarkPaidAsync(Guid appointmentId, Guid clientUserId, CancellationToken ct = default)
    {
        var profiles = await clientProfileRepo.FindAsync(p => p.UserId == clientUserId, ct);
        var clientProfile = profiles.FirstOrDefault()
            ?? throw new KeyNotFoundException("Perfil de cliente não encontrado.");

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.ClientProfileId != clientProfile.Id)
            throw new UnauthorizedAccessException("Sem permissão.");

        appointment.MarkPaid();
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);

        var barber = await barberRepo.GetByIdAsync(appointment.BarberProfileId, ct);
        return BuildDto(appointment, clientProfile?.User?.Name ?? "", null,
            barber?.BarberName ?? "", barber?.ShopName ?? "", null);
    }

    public async Task<IEnumerable<AppointmentDto>> GetClientAppointmentsAsync(Guid clientUserId, CancellationToken ct = default)
    {
        var profiles = await clientProfileRepo.FindAsync(p => p.UserId == clientUserId, ct);
        var clientProfile = profiles.FirstOrDefault();
        if (clientProfile == null) return [];

        var appointments = await appointmentRepo.GetByClientAsync(clientProfile.Id, ct);
        return appointments.Select(a => MapFromLoaded(a,
            a.BarberProfile?.BarberName ?? "",
            a.BarberProfile?.ShopName ?? "")).ToList();
    }

    public async Task<IEnumerable<AppointmentDto>> GetBarberAppointmentsAsync(Guid barberUserId, DateTime date, CancellationToken ct = default)
    {
        var barber = await barberRepo.GetByUserIdAsync(barberUserId, ct)
            ?? throw new KeyNotFoundException("Barbeiro não encontrado.");

        var appointments = await appointmentRepo.GetByBarberAsync(barber.Id, date, ct);
        return appointments.Select(a => MapFromLoaded(a, barber.BarberName, barber.ShopName)).ToList();
    }

    private static AppointmentDto MapFromLoaded(Appointment a, string barberName, string shopName) => new(
        a.Id, a.ClientProfileId,
        a.ClientProfile?.User?.Name ?? "",
        a.ClientProfile?.User?.Phone,
        a.BarberProfileId, barberName, shopName,
        a.ServiceId, a.Service?.Name ?? "", a.Service?.Price ?? 0, a.Service?.DurationMinutes ?? 0,
        a.ScheduledAt, a.EndsAt, a.Status.ToString(), a.Notes, a.CancellationReason,
        a.Review != null, a.IsPaid, a.PaidAt);

    private static AppointmentDto BuildDto(Appointment a, string clientName, string? clientPhone,
        string barberName, string shopName, Service? service) => new(
        a.Id, a.ClientProfileId, clientName, clientPhone,
        a.BarberProfileId, barberName, shopName,
        a.ServiceId, service?.Name ?? "", service?.Price ?? 0, service?.DurationMinutes ?? 0,
        a.ScheduledAt, a.EndsAt, a.Status.ToString(), a.Notes, a.CancellationReason,
        false, a.IsPaid, a.PaidAt);
}
