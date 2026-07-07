using BarberShop.Application.Interfaces;
using BarberShop.Domain.Interfaces;
using BarberShop.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace BarberShop.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class UsersController(IUserRepository userRepo, AppDbContext db) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpPut("profile")]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileDto dto, CancellationToken ct)
    {
        var user = await userRepo.GetByIdAsync(UserId, ct);
        if (user == null) return NotFound();
        user.UpdateProfile(dto.Name, dto.Phone, null);
        userRepo.Update(user);
        await userRepo.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpGet("notifications")]
    public async Task<IActionResult> GetNotifications(CancellationToken ct)
    {
        var notifs = await db.Notifications
            .Where(n => n.UserId == UserId)
            .OrderByDescending(n => n.CreatedAt)
            .Take(30)
            .ToListAsync(ct);

        return Ok(notifs.Select(n => new {
            n.Id, type = n.Type.ToString(), n.Title, n.Message, n.IsRead, n.ActionUrl, n.CreatedAt
        }));
    }

    [HttpPost("profile-photo")]
    public async Task<ActionResult<string>> UploadProfilePhoto(IFormFile file,
        [FromServices] IFileStorageService fileStorage, CancellationToken ct)
    {
        if (file.Length == 0) return BadRequest("Arquivo inválido.");
        var user = await userRepo.GetByIdAsync(UserId, ct);
        if (user == null) return NotFound();
        using var stream = file.OpenReadStream();
        var url = await fileStorage.UploadAsync(stream, file.FileName, $"profiles/{UserId}", ct);
        user.UpdateProfile(user.Name, user.Phone, url);
        userRepo.Update(user);
        await userRepo.SaveChangesAsync(ct);
        return Ok(new { url });
    }

    [HttpPut("notifications/{id:guid}/read")]
    public async Task<IActionResult> MarkRead(Guid id, CancellationToken ct)
    {
        var notif = await db.Notifications.FindAsync([id], ct);
        if (notif == null || notif.UserId != UserId) return NotFound();
        notif.MarkRead();
        db.Notifications.Update(notif);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }
}

public record UpdateProfileDto(string Name, string Phone);
