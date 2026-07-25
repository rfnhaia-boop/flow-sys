using BarberShop.Domain.Common;
using BarberShop.Domain.Enums;

namespace BarberShop.Domain.Entities;

public class OperationalJourney : BaseEntity
{
    public Guid BarberProfileId { get; private set; }
    public OperationalJourneyStatus Status { get; private set; } = OperationalJourneyStatus.Active;
    public DateTime OpenedAt { get; private set; }
    public Guid OpenedByUserId { get; private set; }
    public decimal OpeningCashAmount { get; private set; }
    public string? OpeningNotes { get; private set; }
    public DateTime? ClosedAt { get; private set; }
    public Guid? ClosedByUserId { get; private set; }
    public decimal? ExpectedCashAmount { get; private set; }
    public decimal? CountedCashAmount { get; private set; }
    public decimal? CashDifference { get; private set; }
    public string? ClosingNotes { get; private set; }
    public string? ClosingJustification { get; private set; }

    public BarberProfile BarberProfile { get; private set; } = null!;
    public ICollection<OperationalCashMovement> CashMovements { get; private set; } = [];

    protected OperationalJourney() { }

    public static OperationalJourney Open(Guid barberProfileId, Guid openedByUserId, decimal openingCashAmount, string? openingNotes)
    {
        if (openingCashAmount < 0)
            throw new ArgumentOutOfRangeException(nameof(openingCashAmount), "O caixa de abertura não pode ser negativo.");

        return new OperationalJourney
        {
            BarberProfileId = barberProfileId,
            OpenedByUserId = openedByUserId,
            OpeningCashAmount = decimal.Round(openingCashAmount, 2, MidpointRounding.AwayFromZero),
            OpeningNotes = NormalizeNotes(openingNotes),
            OpenedAt = DateTime.UtcNow,
        };
    }

    public void Close(
        Guid closedByUserId,
        decimal expectedCashAmount,
        decimal countedCashAmount,
        string? closingNotes,
        string? closingJustification)
    {
        if (Status != OperationalJourneyStatus.Active)
            throw new InvalidOperationException("A jornada operacional já está encerrada.");
        if (countedCashAmount < 0)
            throw new ArgumentOutOfRangeException(nameof(countedCashAmount), "O caixa contado não pode ser negativo.");

        var expected = decimal.Round(expectedCashAmount, 2, MidpointRounding.AwayFromZero);
        var counted = decimal.Round(countedCashAmount, 2, MidpointRounding.AwayFromZero);
        var difference = decimal.Round(counted - expected, 2, MidpointRounding.AwayFromZero);
        var justification = NormalizeNotes(closingJustification);

        if (difference != 0 && justification is null)
            throw new ArgumentException("A justificativa é obrigatória quando houver diferença de caixa.", nameof(closingJustification));

        Status = OperationalJourneyStatus.Ended;
        ClosedAt = DateTime.UtcNow;
        ClosedByUserId = closedByUserId;
        ExpectedCashAmount = expected;
        CountedCashAmount = counted;
        CashDifference = difference;
        ClosingNotes = NormalizeNotes(closingNotes);
        ClosingJustification = justification;
        SetUpdated();
    }

    private static string? NormalizeNotes(string? notes)
        => string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
}

public class OperationalCashMovement : BaseEntity
{
    public Guid OperationalJourneyId { get; private set; }
    public OperationalCashMovementType Type { get; private set; }
    public decimal Amount { get; private set; }
    public string Description { get; private set; } = string.Empty;
    public Guid CreatedByUserId { get; private set; }

    public OperationalJourney OperationalJourney { get; private set; } = null!;

    protected OperationalCashMovement() { }

    public static OperationalCashMovement Create(Guid operationalJourneyId, OperationalCashMovementType type, decimal amount, string description, Guid createdByUserId)
    {
        if (type is not (OperationalCashMovementType.Entry or OperationalCashMovementType.Withdrawal))
            throw new ArgumentOutOfRangeException(nameof(type), "Tipo de movimento inválido.");
        if (amount <= 0)
            throw new ArgumentOutOfRangeException(nameof(amount), "O valor do movimento deve ser maior que zero.");
        if (string.IsNullOrWhiteSpace(description))
            throw new ArgumentException("A descrição do movimento é obrigatória.", nameof(description));

        return new OperationalCashMovement
        {
            OperationalJourneyId = operationalJourneyId,
            Type = type,
            Amount = decimal.Round(amount, 2, MidpointRounding.AwayFromZero),
            Description = description.Trim(),
            CreatedByUserId = createdByUserId,
        };
    }
}
