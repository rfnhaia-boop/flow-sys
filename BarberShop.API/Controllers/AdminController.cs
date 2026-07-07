using BarberShop.Application.Interfaces;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using BarberShop.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace BarberShop.API.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "Admin")]
public class AdminController(AppDbContext db, IFileStorageService fileStorage) : ControllerBase
{
    // ── Produtos ───────────────────────────────────────────────────────────
    [HttpPost("products")]
    public async Task<IActionResult> CreateProduct([FromForm] CreateProductInput input, CancellationToken ct)
    {
        string? imageUrl = null;
        if (input.Image != null && input.Image.Length > 0)
        {
            using var stream = input.Image.OpenReadStream();
            imageUrl = await fileStorage.UploadAsync(stream, input.Image.FileName, "products", ct);
        }

        if (!Enum.TryParse<ProductCategory>(input.Category, true, out var cat))
            cat = ProductCategory.Outros;

        var product = Product.Create(input.Name, input.Description, input.Price, cat, imageUrl, input.Stock);
        db.Products.Add(product);
        await db.SaveChangesAsync(ct);
        return CreatedAtAction("GetProduct", "Store", new { id = product.Id }, new { product.Id });
    }

    [HttpPut("products/{id:guid}")]
    public async Task<IActionResult> UpdateProduct(Guid id, [FromForm] UpdateProductInput input, CancellationToken ct)
    {
        var product = await db.Products.FindAsync([id], ct);
        if (product == null) return NotFound();

        string? imageUrl = null;
        if (input.Image != null && input.Image.Length > 0)
        {
            using var stream = input.Image.OpenReadStream();
            imageUrl = await fileStorage.UploadAsync(stream, input.Image.FileName, "products", ct);
        }

        if (!Enum.TryParse<ProductCategory>(input.Category, true, out var cat))
            cat = ProductCategory.Outros;

        product.Update(input.Name, input.Description, input.Price, cat, imageUrl, input.Stock, input.IsFeatured);
        db.Products.Update(product);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpDelete("products/{id:guid}")]
    public async Task<IActionResult> DeleteProduct(Guid id, CancellationToken ct)
    {
        var product = await db.Products.FindAsync([id], ct);
        if (product == null) return NotFound();
        product.Deactivate();
        db.Products.Update(product);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // ── Informações da Loja ────────────────────────────────────────────────
    [HttpGet("store/info")]
    public async Task<IActionResult> GetStoreInfo(CancellationToken ct)
    {
        var info = await db.StoreInfos.FirstOrDefaultAsync(ct) ?? StoreInfo.Create();
        return Ok(MapStoreInfo(info));
    }

    [HttpPut("store/info")]
    public async Task<IActionResult> UpdateStoreInfo([FromForm] UpdateStoreInfoInput input, CancellationToken ct)
    {
        var info = await db.StoreInfos.FirstOrDefaultAsync(ct);
        bool isNew = info == null;
        info ??= StoreInfo.Create();

        string? bannerUrl = null;
        if (input.BannerImage != null && input.BannerImage.Length > 0)
        {
            using var stream = input.BannerImage.OpenReadStream();
            bannerUrl = await fileStorage.UploadAsync(stream, input.BannerImage.FileName, "store", ct);
        }

        info.Update(input.StoreName, input.Description, bannerUrl,
            input.PromoBannerText, input.PromoLinkUrl,
            input.ContactEmail, input.ContactWhatsApp, input.InstagramUrl,
            input.PromoActive);

        if (isNew) db.StoreInfos.Add(info);
        else db.StoreInfos.Update(info);

        await db.SaveChangesAsync(ct);
        return Ok(MapStoreInfo(info));
    }

    // ── Notificações broadcast ─────────────────────────────────────────────
    [HttpPost("notifications/broadcast")]
    public async Task<IActionResult> Broadcast([FromBody] BroadcastDto dto, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(dto.Title) || string.IsNullOrWhiteSpace(dto.Message))
            return BadRequest("Título e mensagem são obrigatórios.");

        var adminId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        IQueryable<BarberShop.Domain.Entities.User> query = db.Users.Where(u => u.IsActive);

        query = dto.Target switch
        {
            "barbers"  => query.Where(u => u.UserType == UserType.Barber),
            "clients"  => query.Where(u => u.UserType == UserType.Client),
            "specific" => query.Where(u => u.Email == dto.Email!.ToLower()),
            _          => query.Where(u => u.UserType != UserType.Admin),
        };

        var users = await query.Select(u => u.Id).ToListAsync(ct);
        if (users.Count == 0) return BadRequest("Nenhum usuário encontrado para o alvo selecionado.");

        var notifications = users.Select(userId => Notification.Create(
            userId,
            NotificationType.Promotional,
            dto.Title,
            dto.Message,
            dto.ActionUrl
        )).ToList();

        db.Notifications.AddRange(notifications);
        await db.SaveChangesAsync(ct);

        return Ok(new { sent = notifications.Count, message = $"Notificação enviada para {notifications.Count} usuário(s)." });
    }

    [HttpGet("notifications/history")]
    public async Task<IActionResult> GetNotificationHistory(CancellationToken ct)
    {
        var history = await db.Notifications
            .Where(n => n.Type == NotificationType.Promotional)
            .GroupBy(n => new { n.Title, n.Message, n.CreatedAt.Date })
            .Select(g => new
            {
                title = g.Key.Title,
                message = g.Key.Message,
                sentAt = g.Key.Date,
                count = g.Count(),
            })
            .OrderByDescending(x => x.sentAt)
            .Take(50)
            .ToListAsync(ct);

        return Ok(history);
    }

    [HttpGet("orders")]
    public async Task<IActionResult> GetAllOrders([FromQuery] int page = 1, CancellationToken ct = default)
    {
        var orders = await db.Orders
            .Include(o => o.Items)
            .Include(o => o.Commission)
            .OrderByDescending(o => o.CreatedAt)
            .Skip((page - 1) * 20).Take(20)
            .ToListAsync(ct);

        return Ok(orders.Select(o => new
        {
            o.Id, total = o.Total, status = o.Status.ToString(),
            o.CustomerName, o.CustomerEmail, o.PaymentMethod, o.CreatedAt,
            itemCount = o.Items.Count,
            commission = o.Commission == null ? null : new { o.Commission.Amount, o.Commission.Percentage, o.Commission.IsPaid }
        }));
    }

    // ── Clientes ───────────────────────────────────────────────────────────────
    [HttpGet("clients")]
    public async Task<IActionResult> GetClients(
        [FromQuery] string? search,
        [FromQuery] int page = 1,
        CancellationToken ct = default)
    {
        var query = db.Users
            .Where(u => u.UserType == UserType.Client && u.IsActive)
            .Include(u => u.ClientProfile)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
            query = query.Where(u => u.Name.ToLower().Contains(search.ToLower()) || u.Email.ToLower().Contains(search.ToLower()));

        var total = await query.CountAsync(ct);
        var users = await query
            .OrderBy(u => u.Name)
            .Skip((page - 1) * 20).Take(20)
            .ToListAsync(ct);

        var ids = users.Select(u => u.Id).ToList();

        var appointmentCounts = await db.Appointments
            .Join(db.ClientProfiles,
                a => a.ClientProfileId,
                cp => cp.Id,
                (a, cp) => new { cp.UserId, a.Id })
            .Where(x => ids.Contains(x.UserId))
            .GroupBy(x => x.UserId)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToListAsync(ct);

        var countMap = appointmentCounts.ToDictionary(x => x.UserId, x => x.Count);

        return Ok(new
        {
            total,
            page,
            pages = (int)Math.Ceiling(total / 20.0),
            data = users.Select(u => new
            {
                u.Id, u.Name, u.Email, u.Phone, u.ProfilePhotoUrl,
                appointmentCount = countMap.TryGetValue(u.Id, out var c) ? c : 0,
            })
        });
    }

    private static object MapStoreInfo(StoreInfo s) => new
    {
        s.Id, s.StoreName, s.Description, s.BannerUrl,
        s.PromoBannerText, s.PromoLinkUrl, s.PromoActive,
        s.ContactEmail, s.ContactWhatsApp, s.InstagramUrl,
    };
}

public record CreateProductInput(
    string Name, string? Description, decimal Price,
    string Category, int Stock, IFormFile? Image);

public record UpdateProductInput(
    string Name, string? Description, decimal Price,
    string Category, int Stock, bool IsFeatured, IFormFile? Image);

public record UpdateStoreInfoInput(
    string StoreName, string? Description, string? PromoBannerText,
    string? PromoLinkUrl, bool PromoActive,
    string? ContactEmail, string? ContactWhatsApp, string? InstagramUrl,
    IFormFile? BannerImage);

public record BroadcastDto(
    string Title, string Message, string Target,
    string? ActionUrl, string? Email);
