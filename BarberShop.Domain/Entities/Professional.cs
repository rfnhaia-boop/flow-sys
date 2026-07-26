using BarberShop.Domain.Common;
using BarberShop.Domain.Enums;

namespace BarberShop.Domain.Entities;

public class Professional : BaseEntity
{
    public Guid BarberProfileId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string? Phone { get; private set; }
    public string? PhotoUrl { get; private set; }
    public Guid? UserId { get; private set; }
    public decimal ProductCommissionPercent { get; private set; }
    public decimal ServiceCommissionPercent { get; private set; }
    public decimal MonthlyGoal { get; private set; }
    public ProfessionalOperationalStatus OperationalStatus { get; private set; } = ProfessionalOperationalStatus.Offline;

    public BarberProfile BarberProfile { get; private set; } = null!;
    public User? User { get; private set; }

    protected Professional() { }

    public static Professional Create(Guid barberProfileId, string name, string? phone, string? photoUrl, decimal productCommissionPercent = 0, decimal serviceCommissionPercent = 0)
    {
        ValidateCommission(productCommissionPercent, nameof(productCommissionPercent));
        ValidateCommission(serviceCommissionPercent, nameof(serviceCommissionPercent));
        return new Professional
        {
            BarberProfileId = barberProfileId,
            Name = name,
            Phone = phone,
            PhotoUrl = photoUrl,
            ProductCommissionPercent = productCommissionPercent,
            ServiceCommissionPercent = serviceCommissionPercent,
        };
    }

    public void Update(string name, string? phone, string? photoUrl, decimal? productCommissionPercent = null, decimal? serviceCommissionPercent = null)
    {
        if (productCommissionPercent.HasValue) ValidateCommission(productCommissionPercent.Value, nameof(productCommissionPercent));
        if (serviceCommissionPercent.HasValue) ValidateCommission(serviceCommissionPercent.Value, nameof(serviceCommissionPercent));
        Name = name;
        Phone = phone;
        if (photoUrl != null) PhotoUrl = photoUrl;
        if (productCommissionPercent.HasValue) ProductCommissionPercent = productCommissionPercent.Value;
        if (serviceCommissionPercent.HasValue) ServiceCommissionPercent = serviceCommissionPercent.Value;
        SetUpdated();
    }

    private static void ValidateCommission(decimal value, string parameterName)
    {
        if (value is < 0 or > 100)
            throw new ArgumentOutOfRangeException(parameterName, "A comissão deve estar entre 0% e 100%.");
    }

    public void LinkUser(Guid userId)
    {
        UserId = userId;
        SetUpdated();
    }

    public void SetMonthlyGoal(decimal amount)
    {
        if (amount < 0) throw new ArgumentOutOfRangeException(nameof(amount), "A meta não pode ser negativa.");
        MonthlyGoal = amount;
        SetUpdated();
    }

    public void SetOperationalStatus(ProfessionalOperationalStatus status)
    {
        OperationalStatus = status;
        SetUpdated();
    }
}

public class ProfessionalPhoto : BaseEntity
{
    public Guid ProfessionalId { get; private set; }
    public string Url { get; private set; } = string.Empty;
    public string? Description { get; private set; }

    public Professional Professional { get; private set; } = null!;

    protected ProfessionalPhoto() { }

    public static ProfessionalPhoto Create(Guid professionalId, string url, string? description = null)
        => new() { ProfessionalId = professionalId, Url = url, Description = description };
}
