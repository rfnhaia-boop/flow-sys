using BarberShop.Application.DTOs;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace BarberShop.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Barber")]
public class ServicesController(IBarberRepository barberRepo, IRepository<Service> serviceRepo) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpPost]
    public async Task<ActionResult<ServiceDto>> Create([FromBody] CreateServiceDto dto, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound("Perfil de barbeiro não encontrado.");

        var service = Service.Create(barber.Id, dto.Name, dto.Price, dto.DurationMinutes, dto.Description);
        await serviceRepo.AddAsync(service, ct);
        await serviceRepo.SaveChangesAsync(ct);

        return CreatedAtAction(null, new ServiceDto(service.Id, service.Name, service.Description, service.Price, service.DurationMinutes, service.ImageUrl));
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateServiceDto dto, CancellationToken ct)
    {
        var service = await serviceRepo.GetByIdAsync(id, ct);
        if (service == null) return NotFound();

        service.Update(dto.Name, dto.Price, dto.DurationMinutes, dto.Description, null);
        serviceRepo.Update(service);
        await serviceRepo.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var service = await serviceRepo.GetByIdAsync(id, ct);
        if (service == null) return NotFound();
        service.Deactivate();
        serviceRepo.Update(service);
        await serviceRepo.SaveChangesAsync(ct);
        return NoContent();
    }
}
