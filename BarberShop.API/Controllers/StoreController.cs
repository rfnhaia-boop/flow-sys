using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using BarberShop.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace BarberShop.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class StoreController(AppDbContext db) : ControllerBase
{
    private Guid? UserId => User.Identity?.IsAuthenticated == true
        ? Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!)
        : null;

    // ── Produtos públicos ──────────────────────────────────────────────────
    [HttpGet("info")]
    public async Task<IActionResult> GetStoreInfo(CancellationToken ct)
    {
        var info = await db.StoreInfos.FirstOrDefaultAsync(ct);
        if (info == null) return Ok(new { storeName = "BarberShop Loja", promoActive = false });
        return Ok(new
        {
            info.StoreName, info.Description, info.BannerUrl,
            info.PromoBannerText, info.PromoLinkUrl, info.PromoActive,
            info.ContactEmail, info.ContactWhatsApp, info.InstagramUrl,
        });
    }

    [HttpGet("products")]
    public async Task<IActionResult> GetProducts(
        [FromQuery] string? category,
        [FromQuery] string? q,
        [FromQuery] bool? featured,
        CancellationToken ct = default)
    {
        var query = db.Products.Where(p => p.IsActive);
        if (!string.IsNullOrWhiteSpace(category) &&
            Enum.TryParse<ProductCategory>(category, true, out var cat))
            query = query.Where(p => p.Category == cat);
        if (!string.IsNullOrWhiteSpace(q))
            query = query.Where(p => p.Name.ToLower().Contains(q.ToLower()) ||
                                     (p.Description != null && p.Description.ToLower().Contains(q.ToLower())));
        if (featured == true)
            query = query.Where(p => p.IsFeatured);

        var products = await query.OrderByDescending(p => p.IsFeatured).ThenBy(p => p.Name).ToListAsync(ct);
        return Ok(products.Select(MapProduct));
    }

    [HttpGet("products/{id:guid}")]
    public async Task<IActionResult> GetProduct(Guid id, CancellationToken ct)
    {
        var p = await db.Products.FindAsync([id], ct);
        if (p == null || !p.IsActive) return NotFound();
        return Ok(MapProduct(p));
    }

    // ── Pedidos ────────────────────────────────────────────────────────────
    [HttpPost("orders")]
    public async Task<IActionResult> CreateOrder([FromBody] CreateOrderDto dto, CancellationToken ct)
    {
        // Valida itens
        if (dto.Items == null || dto.Items.Count == 0)
            return BadRequest("Carrinho vazio.");

        var productIds = dto.Items.Select(i => i.ProductId).ToList();
        var products = await db.Products.Where(p => productIds.Contains(p.Id) && p.IsActive).ToListAsync(ct);

        decimal total = 0;
        var items = new List<(Product p, int qty)>();
        foreach (var item in dto.Items)
        {
            var product = products.FirstOrDefault(p => p.Id == item.ProductId);
            if (product == null) return BadRequest($"Produto não encontrado: {item.ProductId}");
            if (product.Stock < item.Quantity) return BadRequest($"Estoque insuficiente: {product.Name}");
            total += product.Price * item.Quantity;
            items.Add((product, item.Quantity));
        }

        // Descobre clientProfile se logado
        Guid? clientProfileId = null;
        if (UserId.HasValue)
        {
            var cp = await db.ClientProfiles.FirstOrDefaultAsync(c => c.UserId == UserId, ct);
            clientProfileId = cp?.Id;
        }

        // Descobre barbeiro referral
        Guid? referralBarberId = dto.ReferralBarberId;
        decimal commissionPct = 0;
        if (referralBarberId.HasValue)
        {
            var barber = await db.BarberProfiles.FindAsync([referralBarberId.Value], ct);
            if (barber == null || !barber.StoreEnabled) referralBarberId = null;
            else commissionPct = barber.CommissionPercent;
        }

        var order = Order.Create(clientProfileId, referralBarberId, total, dto.CustomerName, dto.CustomerEmail);
        db.Orders.Add(order);
        await db.SaveChangesAsync(ct); // gera o Id

        foreach (var (p, qty) in items)
        {
            var oi = OrderItem.Create(order.Id, p.Id, qty, p.Price, p.Name);
            db.OrderItems.Add(oi);
            p.ReduceStock(qty);
        }

        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(GetOrder), new { id = order.Id }, new { orderId = order.Id, total });
    }

    [HttpPut("orders/{id:guid}/pay")]
    public async Task<IActionResult> PayOrder(Guid id, [FromBody] PayOrderDto dto, CancellationToken ct)
    {
        var order = await db.Orders.Include(o => o.Commission).FirstOrDefaultAsync(o => o.Id == id, ct);
        if (order == null) return NotFound();
        if (order.Status != OrderStatus.Pending) return BadRequest("Pedido já processado.");

        order.MarkPaid(dto.PaymentMethod);

        // Gera comissão se houver barbeiro referral
        if (order.ReferralBarberId.HasValue && order.Commission == null)
        {
            var barber = await db.BarberProfiles.FindAsync([order.ReferralBarberId.Value], ct);
            if (barber != null && barber.StoreEnabled)
            {
                var commission = BarberCommission.Create(order.Id, barber.Id, barber.CommissionPercent, order.Total);
                db.BarberCommissions.Add(commission);
            }
        }

        await db.SaveChangesAsync(ct);
        return Ok(new { orderId = order.Id, status = order.Status.ToString() });
    }

    [HttpGet("orders/{id:guid}")]
    public async Task<IActionResult> GetOrder(Guid id, CancellationToken ct)
    {
        var order = await db.Orders
            .Include(o => o.Items).ThenInclude(i => i.Product)
            .FirstOrDefaultAsync(o => o.Id == id, ct);
        if (order == null) return NotFound();
        return Ok(MapOrder(order));
    }

    [HttpGet("orders/my")]
    [Authorize]
    public async Task<IActionResult> GetMyOrders(CancellationToken ct)
    {
        if (!UserId.HasValue) return Unauthorized();
        var cp = await db.ClientProfiles.FirstOrDefaultAsync(c => c.UserId == UserId, ct);
        if (cp == null) return Ok(Array.Empty<object>());

        var orders = await db.Orders
            .Include(o => o.Items).ThenInclude(i => i.Product)
            .Where(o => o.ClientProfileId == cp.Id)
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync(ct);

        return Ok(orders.Select(MapOrder));
    }

    [HttpGet("commissions")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> GetMyCommissions(CancellationToken ct)
    {
        var barber = await db.BarberProfiles.FirstOrDefaultAsync(b => b.UserId == UserId, ct);
        if (barber == null) return NotFound();

        var commissions = await db.BarberCommissions
            .Include(c => c.Order).ThenInclude(o => o.Items)
            .Where(c => c.BarberProfileId == barber.Id)
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync(ct);

        var total = commissions.Where(c => !c.IsPaid).Sum(c => c.Amount);
        var paid  = commissions.Where(c => c.IsPaid).Sum(c => c.Amount);

        return Ok(new
        {
            pendingAmount = total,
            paidAmount = paid,
            commissionPercent = barber.CommissionPercent,
            storeEnabled = barber.StoreEnabled,
            items = commissions.Select(c => new
            {
                c.Id, c.Amount, c.Percentage, c.IsPaid, c.CreatedAt,
                orderId = c.OrderId,
                orderTotal = c.Order.Total,
                itemCount = c.Order.Items.Count,
            })
        });
    }

    [HttpPut("barber-store")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> UpdateStoreSettings([FromBody] UpdateStoreDto dto, CancellationToken ct)
    {
        var barber = await db.BarberProfiles.FirstOrDefaultAsync(b => b.UserId == UserId, ct);
        if (barber == null) return NotFound();
        barber.UpdateStore(dto.StoreEnabled, dto.CommissionPercent);
        db.BarberProfiles.Update(barber);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private static object MapProduct(Product p) => new
    {
        p.Id, p.Name, p.Description, p.Price,
        category = p.Category.ToString(),
        p.ImageUrl, p.Stock, p.IsFeatured, p.IsActive
    };

    private static object MapOrder(Order o) => new
    {
        o.Id, total = o.Total, status = o.Status.ToString(),
        o.CustomerName, o.CustomerEmail, o.PaymentMethod,
        o.CreatedAt, o.ReferralBarberId,
        items = o.Items.Select(i => new
        {
            i.ProductId, i.ProductName, i.Quantity, i.UnitPrice,
            subtotal = i.Quantity * i.UnitPrice,
            imageUrl = i.Product?.ImageUrl
        })
    };
}

public record CreateOrderDto(
    List<OrderItemInput> Items,
    Guid? ReferralBarberId,
    string? CustomerName,
    string? CustomerEmail
);
public record OrderItemInput(Guid ProductId, int Quantity);
public record PayOrderDto(string PaymentMethod);
public record UpdateStoreDto(bool StoreEnabled, decimal CommissionPercent);
