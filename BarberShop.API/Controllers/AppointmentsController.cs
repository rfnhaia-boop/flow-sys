using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace BarberShop.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class AppointmentsController(IAppointmentService appointmentService) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpPost]
    [Authorize(Roles = "Client")]
    public async Task<ActionResult<AppointmentDto>> Create([FromBody] CreateAppointmentDto dto, CancellationToken ct)
    {
        var result = await appointmentService.CreateAsync(UserId, dto, ct);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPost("walkin")]
    [Authorize(Roles = "Barber,Receptionist")]
    public async Task<ActionResult<AppointmentDto>> CreateWalkIn([FromBody] CreateWalkInAppointmentDto dto, CancellationToken ct)
    {
        var result = await appointmentService.CreateWalkInAsync(UserId, dto, ct);
        return Ok(result);
    }

    [HttpPost("scheduled")]
    [Authorize(Roles = "Barber,Receptionist")]
    public async Task<ActionResult<AppointmentDto>> CreateScheduledForClient([FromBody] CreateScheduledAppointmentDto dto, CancellationToken ct)
    {
        var result = await appointmentService.CreateScheduledForClientAsync(UserId, dto, ct);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<AppointmentDto>> GetById(Guid id, CancellationToken ct)
    {
        var appointments = await appointmentService.GetClientAppointmentsAsync(UserId, ct);
        var appointment = appointments.FirstOrDefault(a => a.Id == id);
        if (appointment == null) return NotFound();
        return Ok(appointment);
    }

    [HttpGet("my")]
    [Authorize(Roles = "Client")]
    public async Task<ActionResult<IEnumerable<AppointmentDto>>> GetMine(CancellationToken ct)
    {
        var result = await appointmentService.GetClientAppointmentsAsync(UserId, ct);
        return Ok(result);
    }

    [HttpGet("barber")]
    [Authorize(Roles = "Barber,Receptionist")]
    public async Task<ActionResult<IEnumerable<AppointmentDto>>> GetBarberAppointments(
        [FromQuery] DateTime? date, CancellationToken ct)
    {
        var result = await appointmentService.GetBarberAppointmentsAsync(UserId, date ?? BrtDate.ToBrtCalendarDate(DateTime.UtcNow), ct);
        return Ok(result);
    }

    [HttpGet("barber/pending")]
    [Authorize(Roles = "Barber,Receptionist")]
    public async Task<ActionResult<IEnumerable<AppointmentDto>>> GetPendingAppointments(CancellationToken ct)
    {
        var result = await appointmentService.GetPendingAppointmentsAsync(UserId, ct);
        return Ok(result);
    }

    // Bloco "seletor de cliente existente" no walk-in/agendamento pelo balcão — front usa isso pra
    // buscar/selecionar um cliente já atendido em vez de redigitar nome/telefone toda vez.
    [HttpGet("clients")]
    [Authorize(Roles = "Barber,Receptionist")]
    public async Task<ActionResult<IEnumerable<BookingClientDto>>> GetBookingClients(CancellationToken ct)
    {
        var result = await appointmentService.GetBookingClientsAsync(UserId, ct);
        return Ok(result);
    }

    [HttpGet("professional-clients")]
    [Authorize(Roles = "Professional")]
    public async Task<ActionResult<IEnumerable<BookingClientDto>>> GetProfessionalBookingClients(CancellationToken ct)
    {
        var result = await appointmentService.GetProfessionalBookingClientsAsync(UserId, ct);
        return Ok(result);
    }

    [HttpGet("slots")]
    [AllowAnonymous]
    public async Task<ActionResult<IEnumerable<TimeSlotDto>>> GetSlots(
        [FromQuery] Guid barberProfileId, [FromQuery] Guid serviceId,
        [FromQuery] DateTime date, [FromQuery] Guid? professionalId, CancellationToken ct)
    {
        var result = await appointmentService.GetAvailableSlotsAsync(barberProfileId, serviceId, date, professionalId, ct);
        return Ok(result);
    }

    [HttpPut("{id:guid}/confirm")]
    [Authorize(Roles = "Barber,Receptionist")]
    public async Task<ActionResult<AppointmentDto>> Confirm(Guid id, CancellationToken ct)
    {
        var result = await appointmentService.ConfirmAsync(id, UserId, ct);
        return Ok(result);
    }

    [HttpPut("{id:guid}/start")]
    [Authorize(Roles = "Barber,Receptionist")]
    public async Task<ActionResult<AppointmentDto>> Start(Guid id, CancellationToken ct)
    {
        var result = await appointmentService.StartAsync(id, UserId, ct);
        return Ok(result);
    }

    // Concluir fica só com Barber/Professional de propósito — envolve split financeiro e
    // pagamento, não é liberado pra recepção por padrão (ver decisão registrada no Bloco 2.14).
    [HttpPut("{id:guid}/complete")]
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<AppointmentDto>> Complete(Guid id, CancellationToken ct)
    {
        var result = await appointmentService.CompleteAsync(id, UserId, ct);
        return Ok(result);
    }

    [HttpPut("{id:guid}/checkin")]
    [Authorize(Roles = "Barber,Receptionist")]
    public async Task<ActionResult<AppointmentDto>> CheckIn(Guid id, CancellationToken ct)
    {
        var result = await appointmentService.CheckInAsync(id, UserId, ct);
        return Ok(result);
    }

    [HttpPut("{id:guid}/call")]
    [Authorize(Roles = "Barber,Receptionist")]
    public async Task<ActionResult<AppointmentDto>> Call(Guid id, CancellationToken ct)
    {
        var result = await appointmentService.MarkCalledAsync(id, UserId, ct);
        return Ok(result);
    }

    [HttpPut("{id:guid}/noshow")]
    [Authorize(Roles = "Barber,Receptionist")]
    public async Task<ActionResult<AppointmentDto>> NoShow(Guid id, CancellationToken ct)
    {
        var result = await appointmentService.MarkNoShowAsync(id, UserId, ct);
        return Ok(result);
    }

    [HttpGet("queue")]
    [Authorize(Roles = "Barber,Receptionist")]
    public async Task<ActionResult<IEnumerable<AppointmentDto>>> GetQueue([FromQuery] DateTime? date, CancellationToken ct)
    {
        var result = await appointmentService.GetQueueAsync(UserId, date ?? BrtDate.ToBrtCalendarDate(DateTime.UtcNow), ct);
        return Ok(result);
    }

    [HttpPost("{id:guid}/sell")]
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<AppointmentDto>> SellProduct(Guid id, [FromBody] SellProductDto dto, CancellationToken ct)
    {
        var result = await appointmentService.SellProductAsync(id, UserId, dto.ProductId, ct);
        return Ok(result);
    }

    [HttpDelete("{id:guid}/sell/{itemId:guid}")]
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<AppointmentDto>> RemoveSaleItem(Guid id, Guid itemId, CancellationToken ct)
    {
        var result = await appointmentService.RemoveSaleItemAsync(id, UserId, itemId, ct);
        return Ok(result);
    }

    [HttpPut("{id:guid}/professional")]
    [Authorize(Roles = "Barber,Receptionist")]
    public async Task<ActionResult<AppointmentDto>> AssignProfessional(Guid id, [FromBody] AssignProfessionalDto dto, CancellationToken ct)
    {
        var result = await appointmentService.AssignProfessionalAsync(id, UserId, dto.ProfessionalId, ct);
        return Ok(result);
    }

    [HttpPut("{id:guid}/cancel")]
    public async Task<IActionResult> Cancel(Guid id, [FromBody] CancelAppointmentDto dto, CancellationToken ct)
    {
        await appointmentService.CancelAsync(id, UserId, dto.Reason, ct);
        return NoContent();
    }

    [HttpPut("{id:guid}/reschedule")]
    public async Task<ActionResult<AppointmentDto>> Reschedule(Guid id, [FromBody] RescheduleAppointmentDto dto, CancellationToken ct)
    {
        var result = await appointmentService.RescheduleAsync(id, UserId, dto.NewScheduledAt, ct);
        return Ok(result);
    }

    [HttpPut("{id:guid}/pay")]
    [Authorize(Roles = "Client")]
    public async Task<ActionResult<AppointmentDto>> Pay(Guid id, CancellationToken ct)
    {
        var result = await appointmentService.MarkPaidAsync(id, UserId, ct);
        return Ok(result);
    }

    [HttpPost("professional-walkin")]
    [Authorize(Roles = "Professional")]
    public async Task<ActionResult<AppointmentDto>> ProfessionalCreateWalkIn([FromBody] CreateWalkInAppointmentDto dto, CancellationToken ct)
    {
        var result = await appointmentService.ProfessionalCreateWalkInAsync(UserId, dto, ct);
        return Ok(result);
    }

    [HttpPost("professional-scheduled")]
    [Authorize(Roles = "Professional")]
    public async Task<ActionResult<AppointmentDto>> ProfessionalCreateScheduled([FromBody] CreateScheduledAppointmentDto dto, CancellationToken ct)
    {
        var result = await appointmentService.ProfessionalCreateScheduledAsync(UserId, dto, ct);
        return Ok(result);
    }

    [HttpGet("professional/me")]
    [Authorize(Roles = "Professional")]
    public async Task<ActionResult<IEnumerable<AppointmentDto>>> GetProfessionalAgenda([FromQuery] DateTime? date, CancellationToken ct)
    {
        var result = await appointmentService.GetProfessionalAppointmentsAsync(UserId, date ?? BrtDate.ToBrtCalendarDate(DateTime.UtcNow), ct);
        return Ok(result);
    }

    [HttpPut("{id:guid}/professional-confirm")]
    [Authorize(Roles = "Professional")]
    public async Task<ActionResult<AppointmentDto>> ProfessionalConfirm(Guid id, CancellationToken ct)
    {
        var result = await appointmentService.ProfessionalConfirmAsync(id, UserId, ct);
        return Ok(result);
    }

    [HttpPut("{id:guid}/professional-start")]
    [Authorize(Roles = "Professional")]
    public async Task<ActionResult<AppointmentDto>> ProfessionalStart(Guid id, CancellationToken ct)
    {
        var result = await appointmentService.ProfessionalStartAsync(id, UserId, ct);
        return Ok(result);
    }

    [HttpPut("{id:guid}/professional-checkin")]
    [Authorize(Roles = "Professional")]
    public async Task<ActionResult<AppointmentDto>> ProfessionalCheckIn(Guid id, CancellationToken ct)
    {
        var result = await appointmentService.ProfessionalCheckInAsync(id, UserId, ct);
        return Ok(result);
    }

    [HttpPut("{id:guid}/professional-call")]
    [Authorize(Roles = "Professional")]
    public async Task<ActionResult<AppointmentDto>> ProfessionalCall(Guid id, CancellationToken ct)
    {
        var result = await appointmentService.ProfessionalMarkCalledAsync(id, UserId, ct);
        return Ok(result);
    }

    [HttpPut("{id:guid}/professional-noshow")]
    [Authorize(Roles = "Professional")]
    public async Task<ActionResult<AppointmentDto>> ProfessionalNoShow(Guid id, CancellationToken ct)
    {
        var result = await appointmentService.ProfessionalMarkNoShowAsync(id, UserId, ct);
        return Ok(result);
    }

    [HttpPut("{id:guid}/professional-complete")]
    [Authorize(Roles = "Professional")]
    public async Task<ActionResult<AppointmentDto>> ProfessionalComplete(Guid id, [FromBody] CompleteAppointmentDto dto, CancellationToken ct)
    {
        if (!Enum.TryParse<BarberShop.Domain.Enums.PaymentReceivedBy>(dto.PaymentReceivedBy, true, out var paymentReceivedBy))
            return BadRequest("Quem recebeu o pagamento é obrigatório.");

        var result = await appointmentService.ProfessionalCompleteAsync(id, UserId, paymentReceivedBy, ct);
        return Ok(result);
    }

    [HttpPost("{id:guid}/professional-sell")]
    [Authorize(Roles = "Professional")]
    public async Task<ActionResult<AppointmentDto>> ProfessionalSellProduct(Guid id, [FromBody] SellProductDto dto, CancellationToken ct)
    {
        var result = await appointmentService.ProfessionalSellProductAsync(id, UserId, dto.ProductId, ct);
        return Ok(result);
    }

    [HttpDelete("{id:guid}/professional-sell/{itemId:guid}")]
    [Authorize(Roles = "Professional")]
    public async Task<ActionResult<AppointmentDto>> ProfessionalRemoveSaleItem(Guid id, Guid itemId, CancellationToken ct)
    {
        var result = await appointmentService.ProfessionalRemoveSaleItemAsync(id, UserId, itemId, ct);
        return Ok(result);
    }

    [HttpPost("{id:guid}/professional-sell-service")]
    [Authorize(Roles = "Professional")]
    public async Task<ActionResult<AppointmentDto>> ProfessionalSellService(Guid id, [FromBody] SellServiceDto dto, CancellationToken ct)
    {
        var result = await appointmentService.ProfessionalSellServiceAsync(id, UserId, dto.ServiceId, ct);
        return Ok(result);
    }
}
