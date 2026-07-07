using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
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
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<IEnumerable<AppointmentDto>>> GetBarberAppointments(
        [FromQuery] DateTime? date, CancellationToken ct)
    {
        var result = await appointmentService.GetBarberAppointmentsAsync(UserId, date ?? DateTime.Today, ct);
        return Ok(result);
    }

    [HttpGet("slots")]
    [AllowAnonymous]
    public async Task<ActionResult<IEnumerable<TimeSlotDto>>> GetSlots(
        [FromQuery] Guid barberProfileId, [FromQuery] Guid serviceId,
        [FromQuery] DateTime date, CancellationToken ct)
    {
        var result = await appointmentService.GetAvailableSlotsAsync(barberProfileId, serviceId, date, ct);
        return Ok(result);
    }

    [HttpPut("{id:guid}/confirm")]
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<AppointmentDto>> Confirm(Guid id, CancellationToken ct)
    {
        var result = await appointmentService.ConfirmAsync(id, UserId, ct);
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
}
