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
[Route("api/admin/auth")]
public class AdminAuthController(AppDbContext db, IAuthService auth) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    // ── Solicitação de acesso (público) ───────────────────────────────────
    [HttpPost("request")]
    public async Task<IActionResult> RequestAccess([FromBody] AdminAccessRequestDto dto, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(dto.Name) || string.IsNullOrWhiteSpace(dto.Email) || string.IsNullOrWhiteSpace(dto.Password))
            return BadRequest("Nome, e-mail e senha são obrigatórios.");

        var emailExists = await db.Users.AnyAsync(u => u.Email == dto.Email.ToLower(), ct)
                       || await db.AdminRequests.AnyAsync(r => r.Email == dto.Email.ToLower() && r.Status == AdminRequestStatus.Pending, ct);
        if (emailExists)
            return Conflict("E-mail já em uso ou já existe uma solicitação pendente com esse e-mail.");

        var hash = auth.HashPassword(dto.Password);
        var request = AdminRequest.Create(dto.Name, dto.Email.ToLower(), hash, dto.Reason);
        db.AdminRequests.Add(request);
        await db.SaveChangesAsync(ct);

        return Ok(new { message = "Solicitação enviada! Aguarde a aprovação de um administrador.", requestId = request.Id });
    }

    // ── Listar solicitações (admin existente) ─────────────────────────────
    [HttpGet("requests")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> ListRequests([FromQuery] string? status, CancellationToken ct)
    {
        var query = db.AdminRequests.AsQueryable();
        if (status == "pending")  query = query.Where(r => r.Status == AdminRequestStatus.Pending);
        if (status == "approved") query = query.Where(r => r.Status == AdminRequestStatus.Approved);
        if (status == "rejected") query = query.Where(r => r.Status == AdminRequestStatus.Rejected);

        var requests = await query.OrderByDescending(r => r.CreatedAt).ToListAsync(ct);
        return Ok(requests.Select(r => new
        {
            r.Id, r.Name, r.Email, r.Reason,
            status = r.Status.ToString(),
            r.ReviewedAt, r.ReviewNote, r.CreatedAt,
        }));
    }

    // ── Aprovar solicitação ───────────────────────────────────────────────
    [HttpPost("requests/{id:guid}/approve")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Approve(Guid id, [FromBody] AdminReviewDto dto, CancellationToken ct)
    {
        var request = await db.AdminRequests.FindAsync([id], ct);
        if (request == null) return NotFound();
        if (request.Status != AdminRequestStatus.Pending)
            return BadRequest("Solicitação já foi processada.");

        // Cria o usuário admin
        var adminUser = BarberShop.Domain.Entities.User.CreateAdmin(request.Name, request.Email, request.PasswordHash, "00000000000");
        db.Users.Add(adminUser);

        request.Approve(UserId, dto.Note);
        db.AdminRequests.Update(request);
        await db.SaveChangesAsync(ct);

        return Ok(new { message = $"Acesso de administrador concedido a {request.Name}.", userId = adminUser.Id });
    }

    // ── Rejeitar solicitação ──────────────────────────────────────────────
    [HttpPost("requests/{id:guid}/reject")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Reject(Guid id, [FromBody] AdminReviewDto dto, CancellationToken ct)
    {
        var request = await db.AdminRequests.FindAsync([id], ct);
        if (request == null) return NotFound();
        if (request.Status != AdminRequestStatus.Pending)
            return BadRequest("Solicitação já foi processada.");

        request.Reject(UserId, dto.Note);
        db.AdminRequests.Update(request);
        await db.SaveChangesAsync(ct);

        return Ok(new { message = "Solicitação rejeitada." });
    }

    // ── Listar admins ─────────────────────────────────────────────────────
    [HttpGet("admins")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> ListAdmins(CancellationToken ct)
    {
        var admins = await db.Users
            .Where(u => u.UserType == UserType.Admin && u.IsActive)
            .OrderBy(u => u.Name)
            .Select(u => new { u.Id, u.Name, u.Email, u.CreatedAt })
            .ToListAsync(ct);
        return Ok(admins);
    }
}

public record AdminAccessRequestDto(string Name, string Email, string Password, string? Reason);
public record AdminReviewDto(string? Note);
