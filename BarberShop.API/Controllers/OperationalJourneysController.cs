using System.Security.Claims;
using BarberShop.Application.DTOs;
using BarberShop.Application.OperationalJourneys;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BarberShop.API.Controllers;

[ApiController]
[Route("api/operational-journeys")]
[Authorize(Roles = "Barber,Receptionist")]
public class OperationalJourneysController(
    IGetCurrentOperationalJourneyHandler getCurrentHandler,
    IOpenOperationalJourneyHandler openHandler) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet("current")]
    public async Task<ActionResult<OperationalJourneyDto>> GetCurrent(CancellationToken ct)
    {
        try
        {
            var journey = await getCurrentHandler.HandleAsync(new GetCurrentOperationalJourneyQuery(UserId), ct);
            return journey is null
                ? NotFound(new { message = "Nenhuma jornada operacional ativa foi encontrada.", code = "OPERATIONAL_JOURNEY_NOT_FOUND" })
                : Ok(journey);
        }
        catch (OperationalJourneyForbiddenException)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Você não tem permissão para operar esta jornada.", code = "OPERATIONAL_JOURNEY_FORBIDDEN" });
        }
    }

    [HttpPost("open")]
    public async Task<ActionResult<OperationalJourneyDto>> Open([FromBody] OpenOperationalJourneyRequest request, CancellationToken ct)
    {
        try
        {
            var journey = await openHandler.HandleAsync(
                new OpenOperationalJourneyCommand(UserId, request.OpeningCashAmount, request.OpeningNotes), ct);
            return Ok(journey);
        }
        catch (OperationalJourneyValidationException exception)
        {
            return BadRequest(new { message = exception.Message, code = "INVALID_OPENING_CASH_AMOUNT" });
        }
        catch (OperationalJourneyForbiddenException)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Você não tem permissão para operar esta jornada.", code = "OPERATIONAL_JOURNEY_FORBIDDEN" });
        }
        catch (OperationalJourneyAlreadyActiveException)
        {
            return Conflict(new { message = "Já existe uma jornada operacional ativa para esta barbearia.", code = "OPERATIONAL_JOURNEY_ALREADY_ACTIVE" });
        }
    }
}
