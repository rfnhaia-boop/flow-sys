using BarberShop.Domain.Common;
using BarberShop.Domain.Enums;

namespace BarberShop.Domain.Entities;

public class Availability : BaseEntity
{
    public Guid BarberProfileId { get; private set; }
    public DayOfWeekEnum DayOfWeek { get; private set; }
    public TimeSpan StartTime { get; private set; }
    public TimeSpan EndTime { get; private set; }
    public int BreakStartMinutes { get; private set; }
    public int BreakEndMinutes { get; private set; }
    public int SlotIntervalMinutes { get; private set; } = 30;
    public bool IsWorking { get; private set; } = true;

    public BarberProfile BarberProfile { get; private set; } = null!;
    public ICollection<DayOff> DaysOff { get; private set; } = [];

    protected Availability() { }

    public static Availability Create(Guid barberProfileId, DayOfWeekEnum dayOfWeek,
        TimeSpan startTime, TimeSpan endTime, int slotIntervalMinutes = 30)
    {
        return new Availability
        {
            BarberProfileId = barberProfileId,
            DayOfWeek = dayOfWeek,
            StartTime = startTime,
            EndTime = endTime,
            SlotIntervalMinutes = slotIntervalMinutes
        };
    }

    public void Update(TimeSpan startTime, TimeSpan endTime, bool isWorking, int slotIntervalMinutes)
    {
        StartTime = startTime;
        EndTime = endTime;
        IsWorking = isWorking;
        SlotIntervalMinutes = slotIntervalMinutes;
        SetUpdated();
    }
}

public class DayOff : BaseEntity
{
    public Guid AvailabilityId { get; private set; }
    public Guid BarberProfileId { get; private set; }
    public DateTime Date { get; private set; }
    public string? Reason { get; private set; }

    public Availability Availability { get; private set; } = null!;

    protected DayOff() { }

    public static DayOff Create(Guid availabilityId, Guid barberProfileId, DateTime date, string? reason = null)
    {
        return new DayOff { AvailabilityId = availabilityId, BarberProfileId = barberProfileId, Date = date, Reason = reason };
    }
}
