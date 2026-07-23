using BarberShop.Application.Interfaces;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using BarberShop.Domain.Interfaces;
using BarberShop.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace BarberShop.API.Controllers;

[ApiController]
[Route("api/my-products")]
[Authorize(Roles = "Barber")]
public class MyProductsController(IBarberRepository barberRepo, IFileStorageService fileStorage) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet]
    public async Task<IActionResult> GetMine([FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound("Perfil de barbeiro não encontrado.");

        var products = await db.Products
            .Where(p => p.BarberProfileId == barber.Id && p.IsActive)
            .OrderByDescending(p => p.IsFeatured).ThenBy(p => p.Name)
            .ToListAsync(ct);

        return Ok(products.Select(MapToDto));
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromForm] CreateMyProductInput input, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound("Perfil de barbeiro não encontrado.");

        if (string.IsNullOrWhiteSpace(input.Name))
            return BadRequest("Nome é obrigatório.");
        if (input.Price <= 0) return BadRequest("O preço deve ser maior que zero.");
        if (input.Stock < 0) return BadRequest("O estoque não pode ser negativo.");

        string? imageUrl = null;
        if (input.Image is { Length: > 0 })
        {
            using var stream = input.Image.OpenReadStream();
            imageUrl = await fileStorage.UploadAsync(stream, input.Image.FileName, $"products/{barber.Id}", ct);
        }

        if (!Enum.TryParse<ProductCategory>(input.Category, true, out var cat))
            cat = ProductCategory.Outros;

        var product = Product.Create(input.Name.Trim(), input.Description, input.Price, cat, imageUrl, input.Stock, barber.Id, input.ListInCentralStore);
        db.Products.Add(product);
        await db.SaveChangesAsync(ct);

        return CreatedAtAction(nameof(GetMine), MapToDto(product));
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromForm] UpdateMyProductInput input, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var product = await db.Products.FindAsync([id], ct);
        if (product == null || product.BarberProfileId != barber.Id) return NotFound();

        if (string.IsNullOrWhiteSpace(input.Name))
            return BadRequest("Nome é obrigatório.");
        if (input.Price <= 0) return BadRequest("O preço deve ser maior que zero.");
        if (input.Stock < 0) return BadRequest("O estoque não pode ser negativo.");

        string? imageUrl = null;
        if (input.Image is { Length: > 0 })
        {
            using var stream = input.Image.OpenReadStream();
            imageUrl = await fileStorage.UploadAsync(stream, input.Image.FileName, $"products/{barber.Id}", ct);
        }

        if (!Enum.TryParse<ProductCategory>(input.Category, true, out var cat))
            cat = ProductCategory.Outros;

        product.Update(input.Name.Trim(), input.Description, input.Price, cat, imageUrl ?? product.ImageUrl, input.Stock, input.IsFeatured, input.ListInCentralStore);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var product = await db.Products.FindAsync([id], ct);
        if (product == null || product.BarberProfileId != barber.Id) return NotFound();

        product.Deactivate();
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private static object MapToDto(Product p) => new
    {
        p.Id, p.Name, p.Description, p.Price,
        category = p.Category.ToString(),
        p.ImageUrl, p.Stock, p.IsFeatured, p.ListInCentralStore,
    };
}

public record CreateMyProductInput(string Name, string? Description, decimal Price, string Category, int Stock, IFormFile? Image, bool ListInCentralStore = false);

public record UpdateMyProductInput(string Name, string? Description, decimal Price, string Category, int Stock, bool IsFeatured, IFormFile? Image, bool ListInCentralStore = false);
