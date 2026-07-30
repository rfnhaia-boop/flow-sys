using BarberShop.Application.DTOs.Coupons;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace BarberShop.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CouponsController(ICouponService couponService, IBarberRepository barberRepo) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetActiveCoupons(CancellationToken ct)
    {
        var coupons = await couponService.GetActiveCouponsAsync(ct);
        return Ok(coupons);
    }

    [Authorize]
    [HttpGet("my-coupons")]
    public async Task<IActionResult> GetMyCoupons(CancellationToken ct)
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(userIdClaim, out var userId))
            return Unauthorized();

        var coupons = await couponService.GetUserCouponsAsync(userId, ct);
        return Ok(coupons);
    }

    [Authorize]
    [HttpPost("{couponId:guid}/redeem")]
    public async Task<IActionResult> RedeemCoupon(Guid couponId, CancellationToken ct)
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(userIdClaim, out var userId))
            return Unauthorized();

        var result = await couponService.RedeemCouponAsync(userId, couponId, ct);
        if (!result.Success)
            return BadRequest(new { result.Message });

        return Ok(result);
    }

    [Authorize]
    [HttpPost("generate")]
    public async Task<IActionResult> GenerateRandomCoupon(CancellationToken ct)
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(userIdClaim, out var userId))
            return Unauthorized();

        var result = await couponService.GenerateRandomCouponAsync(userId, ct);
        if (!result.Success)
            return BadRequest(new { result.Message });

        return Ok(result);
    }

    [Authorize(Roles = "Barber")]
    [HttpPost]
    public async Task<IActionResult> CreateCoupon([FromBody] CouponDto dto, CancellationToken ct)
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(userIdClaim, out var userId))
            return Unauthorized();

        var barber = await barberRepo.GetByUserIdAsync(userId, ct);
        if (barber == null) return NotFound("Perfil de barbeiro não encontrado.");

        // Um barbeiro só pode criar cupom para a própria barbearia, nunca global ou de terceiros.
        dto.TargetBarberId = barber.Id;

        if (dto.TargetServiceId.HasValue && !barber.Services.Any(s => s.Id == dto.TargetServiceId.Value))
            return BadRequest("Esse serviço não pertence à sua barbearia.");

        var result = await couponService.CreateCouponAsync(dto, ct);
        return Ok(result);
    }

    [Authorize(Roles = "Barber")]
    [HttpPost("{couponId:guid}/grant")]
    public async Task<IActionResult> GrantCoupon(Guid couponId, [FromBody] GrantCouponDto dto, CancellationToken ct)
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(userIdClaim, out var userId))
            return Unauthorized();

        var result = await couponService.GrantCouponAsync(userId, couponId, dto.ClientUserId, ct);
        if (!result.Success)
            return BadRequest(new { result.Message });

        return Ok(result);
    }
}

public record GrantCouponDto(Guid ClientUserId);
