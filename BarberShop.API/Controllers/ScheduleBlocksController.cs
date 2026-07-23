using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace BarberShop.API.Controllers;

// Entrega 3, Bloco 1.7 — bloqueio de intervalo específico (reunião, manutenção etc.), não um
// agendamento fake. Mesmo padrão de ownership do DayOffsController/AvailabilityController.
[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Barber")]
public class ScheduleBlocksController(IScheduleBlockService scheduleBlockService, IBarberRepository barberRepo) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet]
    public async Task<ActionResult<List<ScheduleBlockDto>>> GetGeneral(CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        return Ok(await scheduleBlockService.GetGeneralAsync(barber.Id, ct));
    }

    [HttpPost]
    public async Task<ActionResult<ScheduleBlockDto>> CreateGeneral([FromBody] CreateScheduleBlockDto dto, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        try { return Ok(await scheduleBlockService.CreateGeneralAsync(barber.Id, dto, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpGet("professional/{professionalId:guid}")]
    public async Task<ActionResult<List<ScheduleBlockDto>>> GetProfessional(Guid professionalId, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        try { return Ok(await scheduleBlockService.GetProfessionalAsync(barber.Id, professionalId, ct)); }
        catch (KeyNotFoundException) { return NotFound("Profissional não encontrado."); }
    }

    [HttpPost("professional/{professionalId:guid}")]
    public async Task<ActionResult<ScheduleBlockDto>> CreateProfessional(Guid professionalId, [FromBody] CreateScheduleBlockDto dto, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        try { return Ok(await scheduleBlockService.CreateProfessionalAsync(barber.Id, professionalId, dto, ct)); }
        catch (KeyNotFoundException) { return NotFound("Profissional não encontrado."); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        try
        {
            await scheduleBlockService.DeleteAsync(barber.Id, id, ct);
            return NoContent();
        }
        catch (KeyNotFoundException) { return NotFound("Bloqueio não encontrado."); }
    }
}
