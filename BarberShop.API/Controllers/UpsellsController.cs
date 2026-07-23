using BarberShop.Application.DTOs;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Interfaces;
using BarberShop.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace BarberShop.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class UpsellsController(IBarberRepository barberRepo) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet("barber/{barberProfileId:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<IEnumerable<UpsellDto>>> GetByBarber(
        Guid barberProfileId,
        [FromServices] AppDbContext db,
        CancellationToken ct)
    {
        var upsells = await db.Set<BookingUpsell>()
            .Include(u => u.Product)
            .Include(u => u.Service)
            .Where(u => u.BarberProfileId == barberProfileId && u.IsActive)
            .OrderBy(u => u.SortOrder)
            .ToListAsync(ct);

        var dtos = upsells.Select(MapToDto).ToList();
        return Ok(dtos);
    }

    [HttpGet("my")]
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<IEnumerable<UpsellDto>>> GetMine(
        [FromServices] AppDbContext db,
        CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound("Perfil de barbeiro não encontrado.");

        var upsells = await db.Set<BookingUpsell>()
            .Include(u => u.Product)
            .Include(u => u.Service)
            .Where(u => u.BarberProfileId == barber.Id && u.IsActive)
            .OrderBy(u => u.SortOrder)
            .ToListAsync(ct);

        return Ok(upsells.Select(MapToDto));
    }

    [HttpPost]
    [Authorize(Roles = "Barber")]
    public async Task<ActionResult<UpsellDto>> Create(
        [FromBody] CreateUpsellDto dto,
        [FromServices] AppDbContext db,
        CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound("Perfil de barbeiro não encontrado.");

        if (dto.DiscountPercent is <= 0 or > 100)
            return BadRequest("Desconto deve ser entre 1% e 100%.");

        BookingUpsell upsell;

        if (dto.ItemType.Equals("Product", StringComparison.OrdinalIgnoreCase))
        {
            var product = await db.Products.FindAsync([dto.ItemId], ct);
            if (product == null) return NotFound("Produto não encontrado.");
            if (product.BarberProfileId.HasValue && product.BarberProfileId != barber.Id)
                return Forbid();

            var exists = await db.Set<BookingUpsell>()
                .AnyAsync(u => u.BarberProfileId == barber.Id && u.ProductId == dto.ItemId && u.IsActive, ct);
            if (exists) return Conflict("Este produto já está nos upsells.");

            upsell = BookingUpsell.CreateForProduct(barber.Id, dto.ItemId, dto.DiscountPercent, dto.SortOrder);
        }
        else if (dto.ItemType.Equals("Service", StringComparison.OrdinalIgnoreCase))
        {
            var service = await db.Services.FindAsync([dto.ItemId], ct);
            if (service == null) return NotFound("Serviço não encontrado.");
            if (service.BarberProfileId != barber.Id) return Forbid();

            var exists = await db.Set<BookingUpsell>()
                .AnyAsync(u => u.BarberProfileId == barber.Id && u.ServiceId == dto.ItemId && u.IsActive, ct);
            if (exists) return Conflict("Este serviço já está nos upsells.");

            upsell = BookingUpsell.CreateForService(barber.Id, dto.ItemId, dto.DiscountPercent, dto.SortOrder);
        }
        else
        {
            return BadRequest("ItemType deve ser 'Product' ou 'Service'.");
        }

        await db.Set<BookingUpsell>().AddAsync(upsell, ct);
        await db.SaveChangesAsync(ct);

        await db.Entry(upsell).Reference(u => u.Product).LoadAsync(ct);
        await db.Entry(upsell).Reference(u => u.Service).LoadAsync(ct);

        return CreatedAtAction(nameof(GetByBarber), new { barberProfileId = barber.Id }, MapToDto(upsell));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> Update(
        Guid id,
        [FromBody] UpdateUpsellDto dto,
        [FromServices] AppDbContext db,
        CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var upsell = await db.Set<BookingUpsell>().FindAsync([id], ct);
        if (upsell == null || upsell.BarberProfileId != barber.Id) return NotFound();

        if (dto.DiscountPercent is <= 0 or > 100)
            return BadRequest("Desconto deve ser entre 1% e 100%.");

        upsell.Update(dto.DiscountPercent, dto.SortOrder);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> Delete(
        Guid id,
        [FromServices] AppDbContext db,
        CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var upsell = await db.Set<BookingUpsell>().FindAsync([id], ct);
        if (upsell == null || upsell.BarberProfileId != barber.Id) return NotFound();

        upsell.Deactivate();
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private static UpsellDto MapToDto(BookingUpsell u)
    {
        string name;
        string? description;
        string? imageUrl;
        decimal originalPrice;

        if (u.ItemType == UpsellItemType.Product && u.Product != null)
        {
            name = u.Product.Name;
            description = u.Product.Description;
            imageUrl = u.Product.ImageUrl;
            originalPrice = u.Product.Price;
        }
        else if (u.ItemType == UpsellItemType.Service && u.Service != null)
        {
            name = u.Service.Name;
            description = u.Service.Description;
            imageUrl = u.Service.ImageUrl;
            originalPrice = u.Service.Price;
        }
        else
        {
            name = "Item removido";
            description = null;
            imageUrl = null;
            originalPrice = 0;
        }

        var finalPrice = Math.Round(originalPrice * (1 - u.DiscountPercent / 100), 2);

        return new UpsellDto(
            u.Id,
            u.ItemType.ToString(),
            u.ProductId,
            u.ServiceId,
            name,
            description,
            imageUrl,
            originalPrice,
            u.DiscountPercent,
            finalPrice,
            u.SortOrder
        );
    }
}
