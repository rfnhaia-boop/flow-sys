using BarberShop.Application.DTOs;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;

namespace BarberShop.Application.OperationalJourneys;

public record OpenOperationalJourneyCommand(Guid ActingUserId, decimal OpeningCashAmount, string? OpeningNotes);

public record CloseOperationalJourneyCommand(Guid ActingUserId, decimal CountedCashAmount, string? ClosingNotes, string? ClosingJustification);

public record GetCurrentOperationalJourneyQuery(Guid ActingUserId);

public record GetOperationalJourneySummaryQuery(Guid ActingUserId);

public record GetOperationalCashMovementsQuery(Guid ActingUserId);

public record CreateOperationalCashMovementCommand(Guid ActingUserId, string Type, decimal Amount, string Description);

public sealed class OperationalJourneyValidationException(string message) : ArgumentException(message);

public sealed class OperationalJourneyAlreadyActiveException : InvalidOperationException
{
    public OperationalJourneyAlreadyActiveException() : base("Já existe uma jornada operacional ativa para esta barbearia.") { }
}

public sealed class OperationalJourneyForbiddenException : UnauthorizedAccessException
{
    public OperationalJourneyForbiddenException() : base("Você não tem permissão para operar esta jornada.") { }
}

public sealed class OnboardingNotCompletedException : InvalidOperationException
{
    public OnboardingNotCompletedException() : base("Conclua a configuração inicial da barbearia antes de abrir a operação.") { }
}

public sealed class OperationalReadinessException(IReadOnlyList<string> errors) : InvalidOperationException(
    "A configuração da barbearia está incompleta: " + string.Join(" ", errors))
{
    public IReadOnlyList<string> Errors { get; } = errors;
}

public static class OperationalReadinessValidator
{
    public static IReadOnlyList<string> Validate(BarberProfile barber, bool isSoloOperation, bool hasActiveProfessional)
    {
        var errors = new List<string>();

        if (string.IsNullOrWhiteSpace(barber.ShopName) || string.IsNullOrWhiteSpace(barber.BarberName) ||
            string.IsNullOrWhiteSpace(barber.WhatsApp))
            errors.Add("Preencha os dados obrigatórios da empresa.");

        if (!barber.Services.Any(service => service.IsActive && service.Price > 0 && service.DurationMinutes > 0))
            errors.Add("Cadastre ao menos um serviço ativo com preço e duração válidos.");

        var validWorkingDay = barber.Availabilities
            .Where(availability => availability.ProfessionalId == null && availability.IsWorking && availability.SlotIntervalMinutes > 0)
            .Any(availability =>
            {
                var periods = availability.Periods.OrderBy(period => period.StartTime).ToList();
                return periods.Count > 0 &&
                    periods.All(period => period.StartTime < period.EndTime) &&
                    periods.Zip(periods.Skip(1), (current, next) => current.EndTime <= next.StartTime).All(valid => valid);
            });
        if (!validWorkingDay)
            errors.Add("Configure ao menos um dia de funcionamento com horários válidos e sem sobreposição.");

        if (!barber.AcceptsPix && !barber.AcceptsCard && !barber.AcceptsCash)
            errors.Add("Selecione ao menos uma forma de pagamento.");

        if (!isSoloOperation && !hasActiveProfessional)
            errors.Add("Cadastre ao menos um profissional ativo para operar no modo equipe.");

        return errors;
    }
}

public sealed class OperationalJourneyNotFoundException : KeyNotFoundException
{
    public OperationalJourneyNotFoundException() : base("Nenhuma jornada operacional ativa foi encontrada.") { }
}

public sealed class OperationalJourneyAlreadyEndedException : InvalidOperationException
{
    public OperationalJourneyAlreadyEndedException() : base("A jornada operacional já está encerrada.") { }
}

public sealed class OperationalJourneyConcurrencyException : InvalidOperationException
{
    public OperationalJourneyConcurrencyException() : base("A jornada foi alterada por outra operação. Atualize e tente novamente.") { }
}

public sealed class InvalidCountedCashAmountException : ArgumentException
{
    public InvalidCountedCashAmountException() : base("O caixa contado não pode ser negativo.") { }
}

public sealed class CashDifferenceJustificationRequiredException : ArgumentException
{
    public CashDifferenceJustificationRequiredException() : base("A justificativa é obrigatória quando houver diferença de caixa.") { }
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

public static class CreateOperationalCashMovementValidator
{
    public static OperationalCashMovementType Validate(CreateOperationalCashMovementCommand command)
    {
        if (command.Amount <= 0)
            throw new OperationalJourneyValidationException("O valor do movimento deve ser maior que zero.");
        if (string.IsNullOrWhiteSpace(command.Description))
            throw new OperationalJourneyValidationException("A descrição do movimento é obrigatória.");
        if (command.Description.Trim().Length > 500)
            throw new OperationalJourneyValidationException("A descrição do movimento pode ter no máximo 500 caracteres.");
        if (!Enum.TryParse<OperationalCashMovementType>(command.Type, true, out var type) ||
            type is not (OperationalCashMovementType.Entry or OperationalCashMovementType.Withdrawal))
            throw new OperationalJourneyValidationException("O tipo do movimento deve ser ENTRY ou WITHDRAWAL.");
        return type;
    }
}

public static class CloseOperationalJourneyValidator
{
    public static void Validate(CloseOperationalJourneyCommand command)
    {
        if (command.CountedCashAmount < 0)
            throw new InvalidCountedCashAmountException();
        if (command.ClosingNotes?.Length > 1000)
            throw new OperationalJourneyValidationException("As observações de fechamento podem ter no máximo 1000 caracteres.");
        if (command.ClosingJustification?.Length > 1000)
            throw new OperationalJourneyValidationException("A justificativa de fechamento pode ter no máximo 1000 caracteres.");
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

public interface ICloseOperationalJourneyHandler
{
    Task<ClosedOperationalJourneyDto> HandleAsync(CloseOperationalJourneyCommand command, CancellationToken ct = default);
}

public interface IGetCurrentOperationalJourneyHandler
{
    Task<OperationalJourneyDto?> HandleAsync(GetCurrentOperationalJourneyQuery query, CancellationToken ct = default);
}

public interface IOperationalJourneySummaryService
{
    Task<OperationalJourneySummaryDto> GetCurrentAsync(GetOperationalJourneySummaryQuery query, CancellationToken ct = default);
}

public interface IOperationalCashMovementHandler
{
    Task<IReadOnlyList<OperationalCashMovementDto>> GetCurrentAsync(GetOperationalCashMovementsQuery query, CancellationToken ct = default);
    Task<OperationalCashMovementDto> CreateAsync(CreateOperationalCashMovementCommand command, CancellationToken ct = default);
}
