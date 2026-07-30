using System.Security.Claims;
using BarberShop.Application.DTOs;
using BarberShop.Application.OperationalJourneys;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BarberShop.API.Controllers;

// Sem [Authorize] de classe de propósito: múltiplos atributos [Authorize] (classe +
// método) se combinam com E, não se sobrescrevem — uma classe restrita a
// Barber/Receptionist bloquearia Professional mesmo com o método liberando esse role.
// Cada action declara seu próprio [Authorize] explicitamente.
[ApiController]
[Route("api/operational-journeys")]
[Authorize]
public class OperationalJourneysController(
    IGetCurrentOperationalJourneyHandler getCurrentHandler,
    IOpenOperationalJourneyHandler openHandler,
    ICloseOperationalJourneyHandler closeHandler,
    IOperationalCashMovementHandler cashMovementHandler,
    IOperationalJourneySummaryService summaryService) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet("current")]
    [Authorize(Roles = "Barber,Receptionist,Professional")]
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
    [Authorize(Roles = "Barber,Receptionist,Professional")]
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
        catch (OnboardingNotCompletedException exception)
        {
            return Conflict(new { message = exception.Message, code = "ONBOARDING_NOT_COMPLETED" });
        }
    }

    [HttpPost("current/close")]
    [Authorize(Roles = "Barber,Receptionist,Professional")]
    public async Task<ActionResult<ClosedOperationalJourneyDto>> Close([FromBody] CloseOperationalJourneyRequest request, CancellationToken ct)
    {
        try
        {
            return Ok(await closeHandler.HandleAsync(
                new CloseOperationalJourneyCommand(UserId, request.CountedCashAmount, request.ClosingNotes, request.ClosingJustification), ct));
        }
        catch (InvalidCountedCashAmountException exception)
        {
            return BadRequest(new { message = exception.Message, code = "INVALID_COUNTED_CASH_AMOUNT" });
        }
        catch (CashDifferenceJustificationRequiredException exception)
        {
            return BadRequest(new { message = exception.Message, code = "CASH_DIFFERENCE_JUSTIFICATION_REQUIRED" });
        }
        catch (OperationalJourneyValidationException exception)
        {
            return BadRequest(new { message = exception.Message, code = "INVALID_OPERATIONAL_JOURNEY_CLOSING" });
        }
        catch (OperationalJourneyForbiddenException)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Você não tem permissão para operar esta jornada.", code = "OPERATIONAL_JOURNEY_FORBIDDEN" });
        }
        catch (OperationalJourneyNotFoundException)
        {
            return NotFound(new { message = "Nenhuma jornada operacional ativa foi encontrada.", code = "OPERATIONAL_JOURNEY_NOT_FOUND" });
        }
        catch (OperationalJourneyAlreadyEndedException exception)
        {
            return Conflict(new { message = exception.Message, code = "OPERATIONAL_JOURNEY_ALREADY_ENDED" });
        }
        catch (OperationalJourneyConcurrencyException exception)
        {
            return Conflict(new { message = exception.Message, code = "OPERATIONAL_JOURNEY_CONCURRENCY_CONFLICT" });
        }
    }

    [HttpGet("current/summary")]
    [Authorize(Roles = "Barber,Receptionist,Professional")]
    public async Task<ActionResult<OperationalJourneySummaryDto>> GetSummary(CancellationToken ct)
    {
        try
        {
            return Ok(await summaryService.GetCurrentAsync(new GetOperationalJourneySummaryQuery(UserId), ct));
        }
        catch (OperationalJourneyNotFoundException)
        {
            return NotFound(new { message = "Nenhuma jornada operacional ativa foi encontrada.", code = "OPERATIONAL_JOURNEY_NOT_FOUND" });
        }
        catch (OperationalJourneyForbiddenException)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Você não tem permissão para operar esta jornada.", code = "OPERATIONAL_JOURNEY_FORBIDDEN" });
        }
    }

    [HttpGet("current/cash-movements")]
    [Authorize(Roles = "Barber,Receptionist,Professional")]
    public async Task<ActionResult<IReadOnlyList<OperationalCashMovementDto>>> GetCashMovements(CancellationToken ct)
    {
        try
        {
            return Ok(await cashMovementHandler.GetCurrentAsync(new GetOperationalCashMovementsQuery(UserId), ct));
        }
        catch (OperationalJourneyNotFoundException)
        {
            return NotFound(new { message = "Nenhuma jornada operacional ativa foi encontrada.", code = "OPERATIONAL_JOURNEY_NOT_FOUND" });
        }
        catch (OperationalJourneyForbiddenException)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Você não tem permissão para operar esta jornada.", code = "OPERATIONAL_JOURNEY_FORBIDDEN" });
        }
    }

    [HttpPost("current/cash-movements")]
    [Authorize(Roles = "Barber,Receptionist")]
    public async Task<ActionResult<OperationalCashMovementDto>> CreateCashMovement([FromBody] CreateOperationalCashMovementRequest request, CancellationToken ct)
    {
        try
        {
            var movement = await cashMovementHandler.CreateAsync(
                new CreateOperationalCashMovementCommand(UserId, request.Type, request.Amount, request.Description), ct);
            return Ok(movement);
        }
        catch (OperationalJourneyValidationException exception)
        {
            return BadRequest(new { message = exception.Message, code = "INVALID_CASH_MOVEMENT" });
        }
        catch (OperationalJourneyNotFoundException)
        {
            return NotFound(new { message = "Nenhuma jornada operacional ativa foi encontrada.", code = "OPERATIONAL_JOURNEY_NOT_FOUND" });
        }
        catch (OperationalJourneyForbiddenException)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Você não tem permissão para operar esta jornada.", code = "OPERATIONAL_JOURNEY_FORBIDDEN" });
        }
        catch (OperationalJourneyConcurrencyException exception)
        {
            return Conflict(new { message = exception.Message, code = "OPERATIONAL_JOURNEY_CONCURRENCY_CONFLICT" });
        }
    }
}
