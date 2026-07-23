using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace BarberShop.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Barber")]
public class ServicesController(IBarberRepository barberRepo, IRepository<Service> serviceRepo, IFileStorageService fileStorage) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpPost]
    public async Task<ActionResult<ServiceDto>> Create([FromBody] CreateServiceDto dto, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound("Perfil de barbeiro não encontrado.");

        var service = Service.Create(barber.Id, dto.Name, dto.Price, dto.DurationMinutes, dto.Description, dto.Category);
        await serviceRepo.AddAsync(service, ct);
        await serviceRepo.SaveChangesAsync(ct);

        return CreatedAtAction(null, new ServiceDto(service.Id, service.Name, service.Description, service.Price, service.DurationMinutes, service.ImageUrl, service.Category));
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateServiceDto dto, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound("Perfil de barbeiro não encontrado.");

        var service = await serviceRepo.GetByIdAsync(id, ct);
        if (service == null) return NotFound();
        if (service.BarberProfileId != barber.Id) return Forbid();

        service.Update(dto.Name, dto.Price, dto.DurationMinutes, dto.Description, null, dto.Category);
        serviceRepo.Update(service);
        await serviceRepo.SaveChangesAsync(ct);
        return NoContent();
    }


    [HttpPost("{id:guid}/photo")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> UploadPhoto(Guid id, IFormFile file, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound("Perfil de barbeiro não encontrado.");

        var service = await serviceRepo.GetByIdAsync(id, ct);
        if (service == null) return NotFound();
        if (service.BarberProfileId != barber.Id) return Forbid();

        if (file.Length == 0) return BadRequest("Arquivo inválido");

        using var stream = file.OpenReadStream();
        var ext = Path.GetExtension(file.FileName);
        var url = await fileStorage.UploadAsync(stream, file.FileName, $"services/{id}", ct);

        service.Update(service.Name, service.Price, service.DurationMinutes, service.Description, url, service.Category);
        serviceRepo.Update(service);
        await serviceRepo.SaveChangesAsync(ct);

        return Ok(new { ImageUrl = url });
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound("Perfil de barbeiro não encontrado.");

        var service = await serviceRepo.GetByIdAsync(id, ct);
        if (service == null) return NotFound();
        if (service.BarberProfileId != barber.Id) return Forbid();
        service.Deactivate();
        serviceRepo.Update(service);
        await serviceRepo.SaveChangesAsync(ct);
        return NoContent();
    }
}
