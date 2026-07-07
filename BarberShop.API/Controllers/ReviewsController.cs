using BarberShop.Application.DTOs;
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
[Route("api/[controller]")]
[Authorize(Roles = "Client")]
public class ReviewsController(AppDbContext db, IBarberRepository barberRepo) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpPost("appointments/{appointmentId:guid}")]
    public async Task<ActionResult<ReviewDto>> Create(Guid appointmentId, [FromBody] CreateReviewDto dto, CancellationToken ct)
    {
        var user = await db.Users.Include(u => u.ClientProfile).FirstOrDefaultAsync(u => u.Id == UserId, ct);
        if (user?.ClientProfile == null) return Forbid();

        var appointment = await db.Appointments.FindAsync([appointmentId], ct);
        if (appointment == null) return NotFound();
        if (appointment.ClientProfileId != user.ClientProfile.Id) return Forbid();
        if (appointment.Status != AppointmentStatus.Completed) return BadRequest("Somente agendamentos concluídos podem ser avaliados.");

        var exists = await db.Reviews.AnyAsync(r => r.AppointmentId == appointmentId, ct);
        if (exists) return Conflict("Agendamento já avaliado.");

        var review = Review.Create(appointmentId, user.ClientProfile.Id, appointment.BarberProfileId, dto.Rating, dto.Comment);
        db.Reviews.Add(review);
        await db.SaveChangesAsync(ct);

        // Update barber average rating
        await UpdateBarberRatingAsync(appointment.BarberProfileId, ct);

        return Ok(new ReviewDto(review.Id, appointmentId, user.Name, user.ProfilePhotoUrl, dto.Rating, dto.Comment, review.CreatedAt));
    }

    private async Task UpdateBarberRatingAsync(Guid barberProfileId, CancellationToken ct)
    {
        var barber = await barberRepo.GetByIdAsync(barberProfileId, ct);
        if (barber == null) return;

        var reviews = await db.Reviews.Where(r => r.BarberProfileId == barberProfileId).ToListAsync(ct);
        var avg = reviews.Count > 0 ? (decimal)reviews.Average(r => r.Rating) : 0;
        barber.UpdateRating(avg, reviews.Count);
        barberRepo.Update(barber);
        await barberRepo.SaveChangesAsync(ct);
    }
}
