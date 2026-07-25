using BarberShop.Application.DTOs;

namespace BarberShop.Application.OperationalJourneys;

public record OpenOperationalJourneyCommand(Guid ActingUserId, decimal OpeningCashAmount, string? OpeningNotes);

public record GetCurrentOperationalJourneyQuery(Guid ActingUserId);

public sealed class OperationalJourneyValidationException(string message) : ArgumentException(message);

public sealed class OperationalJourneyAlreadyActiveException : InvalidOperationException
{
    public OperationalJourneyAlreadyActiveException() : base("Já existe uma jornada operacional ativa para esta barbearia.") { }
}

public sealed class OperationalJourneyForbiddenException : UnauthorizedAccessException
{
    public OperationalJourneyForbiddenException() : base("Você não tem permissão para operar esta jornada.") { }
}

public static class OpenOperationalJourneyValidator
{
    public static void Validate(OpenOperationalJourneyCommand command)
    {
        if (command.OpeningCashAmount < 0)
            throw new OperationalJourneyValidationException("O caixa de abertura não pode ser negativo.");
        if (command.OpeningNotes?.Length > 1000)
            throw new OperationalJourneyValidationException("As observações de abertura podem ter no máximo 1000 caracteres.");
    }
}

public interface IOperationalJourneyAccessResolver
{
    Task<Guid> ResolveBarberProfileIdAsync(Guid actingUserId, CancellationToken ct = default);
}

public interface IOpenOperationalJourneyHandler
{
    Task<OperationalJourneyDto> HandleAsync(OpenOperationalJourneyCommand command, CancellationToken ct = default);
}

public interface IGetCurrentOperationalJourneyHandler
{
    Task<OperationalJourneyDto?> HandleAsync(GetCurrentOperationalJourneyQuery query, CancellationToken ct = default);
}
