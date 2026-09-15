using BarberShop.Domain.Common;
using System.Linq.Expressions;

namespace BarberShop.Domain.Interfaces;

public interface IRepository<T> where T : BaseEntity
{
    Task<T?> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<IEnumerable<T>> GetAllAsync(CancellationToken ct = default);
    Task<IEnumerable<T>> FindAsync(Expression<Func<T, bool>> predicate, CancellationToken ct = default);
    Task AddAsync(T entity, CancellationToken ct = default);
    void Update(T entity);
    void Remove(T entity);
    Task<int> SaveChangesAsync(CancellationToken ct = default);
}

public interface IUserRepository : IRepository<Domain.Entities.User>
{
    Task<Domain.Entities.User?> GetByEmailAsync(string email, CancellationToken ct = default);
    Task<Domain.Entities.User?> GetByRefreshTokenAsync(string refreshToken, CancellationToken ct = default);
    Task<bool> EmailExistsAsync(string email, CancellationToken ct = default);
}

public interface IBarberRepository : IRepository<Domain.Entities.BarberProfile>
{
    Task<IEnumerable<Domain.Entities.BarberProfile>> SearchAsync(string? query, decimal? minRating, int page, int pageSize, double? lat = null, double? lng = null, CancellationToken ct = default);
    Task<Domain.Entities.BarberProfile?> GetWithDetailsAsync(Guid id, CancellationToken ct = default);
    Task<Domain.Entities.BarberProfile?> GetByUserIdAsync(Guid userId, CancellationToken ct = default);
}

public interface IAppointmentRepository : IRepository<Domain.Entities.Appointment>
{
    Task<IEnumerable<Domain.Entities.Appointment>> GetByBarberAsync(Guid barberProfileId, DateTime date, CancellationToken ct = default);
    Task<IEnumerable<Domain.Entities.Appointment>> GetByProfessionalAsync(Guid professionalId, DateTime date, CancellationToken ct = default);
    Task<IEnumerable<Domain.Entities.Appointment>> GetPendingByBarberAsync(Guid barberProfileId, CancellationToken ct = default);
    Task<IEnumerable<Domain.Entities.Appointment>> GetByClientAsync(Guid clientProfileId, CancellationToken ct = default);
    // professionalId nulo verifica conflito só entre agendamentos sem profissional atribuído
    // (mesma "raia" implícita) — reproduz o comportamento histórico para barbearias sem equipe cadastrada.
    // Checagem por INTERVALO (ScheduledAt/EndsAt) — vale pra agendamento futuro ou em curso, mas
    // não enxerga um atendimento que começou atrasado e já saiu da própria janela original
    // (ver HasActiveAttendanceAsync).
    Task<bool> HasScheduledConflictAsync(Guid barberProfileId, Guid? professionalId, DateTime start, DateTime end, Guid? excludeId = null, CancellationToken ct = default);
    // Ocupação real "agora": profissional tem QUALQUER agendamento InProgress, independente de
    // ScheduledAt/EndsAt. Só usar em operações que representam ocupação imediata (walk-in, iniciar
    // atendimento, troca/reagendamento pra "agora") — nunca pra checar disponibilidade futura.
    Task<bool> HasActiveAttendanceAsync(Guid barberProfileId, Guid professionalId, Guid? excludeId = null, CancellationToken ct = default);
    Task<IEnumerable<Domain.Entities.Appointment>> GetPendingRemindersAsync(CancellationToken ct = default);
    Task<IEnumerable<Domain.Entities.Appointment>> GetForOperationalSummaryAsync(Guid barberProfileId, DateTime openedAt, DateTime until, CancellationToken ct = default);
    // Bloco "seletor de cliente existente" no walk-in/agendamento pelo balcão — lista os clientes
    // que já passaram por essa barbearia (ou, com professionalId, especificamente por esse
    // profissional) pra permitir busca/seleção em vez de redigitar nome/telefone toda vez.
    Task<IEnumerable<Domain.Entities.Appointment>> GetDistinctClientsAsync(Guid barberProfileId, Guid? professionalId, CancellationToken ct = default);
}

public interface IOperationalJourneyRepository : IRepository<Domain.Entities.OperationalJourney>
{
    Task<Domain.Entities.OperationalJourney?> GetActiveByBarberProfileIdAsync(Guid barberProfileId, CancellationToken ct = default);
    Task<Domain.Entities.OperationalJourney?> GetMostRecentByBarberProfileIdAsync(Guid barberProfileId, CancellationToken ct = default);
    Task<IEnumerable<Domain.Entities.OperationalCashMovement>> GetCashMovementsAsync(Guid operationalJourneyId, CancellationToken ct = default);
}
