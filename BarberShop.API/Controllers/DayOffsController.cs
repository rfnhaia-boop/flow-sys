using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace BarberShop.API.Controllers;

// Entrega 3, Bloco 1.5/1.6 — folga de um dia e férias por intervalo (mesma entidade DayOff,
// veja o comentário na entidade). Só o dono da barbearia gerencia, geral ou por profissional —
// mesmo padrão de ownership do AvailabilityController.
[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Barber")]
public class DayOffsController(IDayOffService dayOffService, IBarberRepository barberRepo) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet]
    public async Task<ActionResult<List<DayOffDto>>> GetGeneral(CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        return Ok(await dayOffService.GetGeneralAsync(barber.Id, ct));
    }

    [HttpPost]
    public async Task<ActionResult<DayOffDto>> CreateGeneral([FromBody] CreateDayOffDto dto, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        try { return Ok(await dayOffService.CreateGeneralAsync(barber.Id, dto, ct)); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpGet("professional/{professionalId:guid}")]
    public async Task<ActionResult<List<DayOffDto>>> GetProfessional(Guid professionalId, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        try { return Ok(await dayOffService.GetProfessionalAsync(barber.Id, professionalId, ct)); }
        catch (KeyNotFoundException) { return NotFound("Profissional não encontrado."); }
    }

    [HttpPost("professional/{professionalId:guid}")]
    public async Task<ActionResult<DayOffDto>> CreateProfessional(Guid professionalId, [FromBody] CreateDayOffDto dto, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        try { return Ok(await dayOffService.CreateProfessionalAsync(barber.Id, professionalId, dto, ct)); }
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
            await dayOffService.DeleteAsync(barber.Id, id, ct);
            return NoContent();
        }
        catch (KeyNotFoundException) { return NotFound("Folga/fechamento não encontrado."); }
    }
}
