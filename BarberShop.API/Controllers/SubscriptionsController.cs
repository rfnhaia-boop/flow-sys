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
[Authorize(Roles = "Barber")]
public class SubscriptionsController(AppDbContext db) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet("status")]
    public async Task<IActionResult> GetStatus(CancellationToken ct)
    {
        var barber = await db.BarberProfiles
            .Include(b => b.Subscription)
            .FirstOrDefaultAsync(b => b.UserId == UserId, ct);

        if (barber == null) return NotFound();

        var sub = barber.Subscription;
        return Ok(new
        {
            hasSubscription = sub != null,
            isActive = sub?.IsValid ?? false,
            status = sub?.Status.ToString() ?? "None",
            planName = sub?.PlanName ?? "Gratuito",
            monthlyPrice = sub?.MonthlyPrice ?? 49m,
            expiresAt = sub?.ExpiresAt,
            startsAt = sub?.StartsAt,
            daysRemaining = sub?.IsValid == true
                ? (int)(sub.ExpiresAt - DateTime.UtcNow).TotalDays
                : 0,
        });
    }

    [HttpPost("subscribe")]
    public async Task<IActionResult> Subscribe([FromBody] SubscribeDto dto, CancellationToken ct)
    {
        var barber = await db.BarberProfiles
            .Include(b => b.Subscription)
            .FirstOrDefaultAsync(b => b.UserId == UserId, ct);

        if (barber == null) return NotFound();

        if (barber.Subscription != null)
        {
            barber.Subscription.Renew(dto.PaymentMethod);
            db.BarberSubscriptions.Update(barber.Subscription);
        }
        else
        {
            var sub = BarberSubscription.Create(barber.Id, dto.PaymentMethod);
            db.BarberSubscriptions.Add(sub);
        }

        await db.SaveChangesAsync(ct);
        return Ok(new { message = "Assinatura ativada com sucesso!", expiresAt = DateTime.UtcNow.AddMonths(1) });
    }

    [HttpGet("history")]
    public async Task<IActionResult> GetHistory(CancellationToken ct)
    {
        var barber = await db.BarberProfiles.FirstOrDefaultAsync(b => b.UserId == UserId, ct);
        if (barber == null) return NotFound();

        var subs = await db.BarberSubscriptions
            .Where(s => s.BarberProfileId == barber.Id)
            .OrderByDescending(s => s.CreatedAt)
            .ToListAsync(ct);

        return Ok(subs.Select(s => new
        {
            s.Id, s.PlanName, s.MonthlyPrice,
            status = s.Status.ToString(),
            s.StartsAt, s.ExpiresAt, s.PaymentMethod, s.CreatedAt
        }));
    }
}

// Endpoint público — retorna planos disponíveis
[ApiController]
[Route("api/plans")]
public class PlansController : ControllerBase
{
    [HttpGet]
    public IActionResult GetPlans()
    {
        return Ok(new[]
        {
            new {
                id = "free",
                name = "Gratuito",
                price = 0m,
                description = "Para começar",
                features = new[] {
                    "Perfil público na plataforma",
                    "Aparecer na busca e no mapa",
                    "Cadastro de serviços",
                    "Até 5 agendamentos/mês",
                },
                limitations = new[] { "Sem agendamentos ilimitados", "Sem relatórios", "Sem loja" },
                cta = "Começar grátis",
            },
            new {
                id = "pro",
                name = "Pro",
                price = 49m,
                description = "Para barbeiros profissionais",
                features = new[] {
                    "Agendamentos ilimitados",
                    "Dashboard e relatórios completos",
                    "Notificações automáticas",
                    "Lembretes para clientes",
                    "Acesso à loja com comissões",
                    "Fotos e galeria ilimitadas",
                    "Suporte prioritário",
                },
                limitations = Array.Empty<string>(),
                cta = "Assinar por R$49/mês",
            }
        });
    }
}

public record SubscribeDto(string PaymentMethod);
