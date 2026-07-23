namespace BarberShop.Domain.Common;

// Todo agendamento é armazenado em UTC real, mas "o dia" pro dono/recepção/profissional é sempre
// o dia de calendário em horário de Brasília (BRT = UTC-3, sem horário de verão desde 2019).
// Usar `date.Date` direto como meia-noite UTC (sem esse ajuste) faz qualquer horário entre
// 21:00 e 23:59 BRT cair no dia UTC seguinte e sumir de consultas por "hoje".
public static class BrtDate
{
    private static readonly TimeSpan Offset = TimeSpan.FromHours(3);

    // Início (00:00 BRT) do dia de calendário informado, em UTC.
    public static DateTime DayStartUtc(DateTime calendarDate)
        => DateTime.SpecifyKind(calendarDate.Date, DateTimeKind.Utc).Add(Offset);

    // Fim exclusivo (00:00 BRT do dia seguinte), em UTC.
    public static DateTime DayEndUtc(DateTime calendarDate)
        => DayStartUtc(calendarDate).AddDays(1);

    // Dado um instante UTC (ex: appointment.ScheduledAt), retorna o dia de calendário BRT
    // correspondente (Kind Utc, hora zerada — pronto pra reusar em DayStartUtc/DayEndUtc).
    public static DateTime ToBrtCalendarDate(DateTime utcInstant)
        => DateTime.SpecifyKind((utcInstant - Offset).Date, DateTimeKind.Utc);
}
