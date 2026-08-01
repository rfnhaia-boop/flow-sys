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

// Entrega 3, Bloco 2.14 — fluxo de criação/gestão de acesso pra recepção. Mesmo padrão de
// ProfessionalsController (User + hash direto, sem serviço de aplicação à parte). "id" nas rotas
// é o Id do BarberStaffMembership, não do User — é o vínculo que pertence à barbearia.
[ApiController]
[Route("api/staff")]
[Authorize]
public class StaffController(
    IBarberRepository barberRepo,
    IUserRepository userRepo,
    IAuthService authService,
    IRepository<BarberStaffMembership> staffMembershipRepo) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    // Contexto mínimo pro Painel de Recepção: barbearia do vínculo ativo + lista de profissionais
    // SEM campos financeiros (comissão/meta) — a recepção não pode ver isso, então o DTO nem
    // inclui, em vez de confiar só na UI pra esconder.
    [HttpGet("context")]
    [Authorize(Roles = "Barber,Receptionist")]
    public async Task<IActionResult> GetContext([FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        Guid barberProfileId;
        string shopName;

        if (barber != null)
        {
            barberProfileId = barber.Id;
            shopName = barber.ShopName;
        }
        else
        {
            var membership = (await staffMembershipRepo.FindAsync(m => m.UserId == UserId && m.IsActive, ct)).FirstOrDefault();
            if (membership == null) return NotFound("Nenhum vínculo ativo com barbearia encontrado.");

            var shop = await barberRepo.GetByIdAsync(membership.BarberProfileId, ct);
            if (shop == null) return NotFound();

            barberProfileId = shop.Id;
            shopName = shop.ShopName;
        }

        var professionals = await db.Set<Professional>()
            .Where(p => p.BarberProfileId == barberProfileId && p.IsActive)
            .OrderBy(p => p.Name)
            .Select(p => new { p.Id, p.Name, p.PhotoUrl, p.OperationalStatus })
            .ToListAsync(ct);

        return Ok(new
        {
            barberProfileId,
            shopName,
            professionals = professionals.Select(p => new { id = p.Id, name = p.Name, photoUrl = p.PhotoUrl, operationalStatus = p.OperationalStatus.ToString() })
        });
    }

    [HttpGet("receptionists")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> GetReceptionists([FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var memberships = await db.Set<BarberStaffMembership>()
            .Where(m => m.BarberProfileId == barber.Id && m.Role == StaffRole.Receptionist)
            .ToListAsync(ct);

        var userIds = memberships.Select(m => m.UserId).ToList();
        var users = await db.Users.Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, ct);

        return Ok(memberships.Select(m => new
        {
            membershipId = m.Id,
            name = users.GetValueOrDefault(m.UserId)?.Name,
            email = users.GetValueOrDefault(m.UserId)?.Email,
            isActive = m.IsActive,
        }));
    }

    [HttpPost("receptionists")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> CreateReceptionist([FromBody] CreateReceptionistInput input, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        if (string.IsNullOrWhiteSpace(input.Name) || string.IsNullOrWhiteSpace(input.Email) || string.IsNullOrWhiteSpace(input.Password))
            return BadRequest("Nome, e-mail e senha são obrigatórios.");

        if (input.Password.Length < 12)
            return BadRequest("A senha precisa ter pelo menos 12 caracteres.");

        if (await userRepo.EmailExistsAsync(input.Email, ct))
            return BadRequest("Esse e-mail já está em uso.");

        var user = Domain.Entities.User.CreateReceptionist(input.Name, input.Email, authService.HashPassword(input.Password), input.Phone ?? "");
        await userRepo.AddAsync(user, ct);
        await userRepo.SaveChangesAsync(ct);

        var membership = BarberStaffMembership.Create(user.Id, barber.Id, StaffRole.Receptionist);
        db.Set<BarberStaffMembership>().Add(membership);
        await db.SaveChangesAsync(ct);

        return Ok(new { membershipId = membership.Id, email = user.Email });
    }

    [HttpPost("receptionists/{membershipId:guid}/reset-password")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> ResetPassword(Guid membershipId, [FromBody] ResetStaffPasswordInput input, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var membership = await db.Set<BarberStaffMembership>().FirstOrDefaultAsync(m => m.Id == membershipId && m.BarberProfileId == barber.Id, ct);
        if (membership == null) return NotFound();

        if (string.IsNullOrWhiteSpace(input.Password) || input.Password.Length < 12)
            return BadRequest("A senha precisa ter pelo menos 12 caracteres.");

        var user = await userRepo.GetByIdAsync(membership.UserId, ct);
        if (user == null) return NotFound();

        user.SetPasswordHash(authService.HashPassword(input.Password));
        await userRepo.SaveChangesAsync(ct);

        return NoContent();
    }

    // Desativa o vínculo, não exclui o User — a pessoa pode ser reativada ou ganhar vínculo com
    // outra barbearia depois sem perder login nem histórico de ações já registradas.
    [HttpPut("receptionists/{membershipId:guid}/deactivate")]
    [Authorize(Roles = "Barber")]
    public async Task<IActionResult> Deactivate(Guid membershipId, [FromServices] AppDbContext db, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(UserId, ct);
        if (barber == null) return NotFound();

        var membership = await db.Set<BarberStaffMembership>().FirstOrDefaultAsync(m => m.Id == membershipId && m.BarberProfileId == barber.Id, ct);
        if (membership == null) return NotFound();

        membership.Deactivate();
        await db.SaveChangesAsync(ct);

        return NoContent();
    }
}

public record CreateReceptionistInput(string Name, string Email, string Password, string? Phone);
public record ResetStaffPasswordInput(string Password);
