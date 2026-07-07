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
    Task<IEnumerable<Domain.Entities.BarberProfile>> SearchAsync(string? query, decimal? minRating, int page, int pageSize, CancellationToken ct = default);
    Task<Domain.Entities.BarberProfile?> GetWithDetailsAsync(Guid id, CancellationToken ct = default);
    Task<Domain.Entities.BarberProfile?> GetByUserIdAsync(Guid userId, CancellationToken ct = default);
}

public interface IAppointmentRepository : IRepository<Domain.Entities.Appointment>
{
    Task<IEnumerable<Domain.Entities.Appointment>> GetByBarberAsync(Guid barberProfileId, DateTime date, CancellationToken ct = default);
    Task<IEnumerable<Domain.Entities.Appointment>> GetByClientAsync(Guid clientProfileId, CancellationToken ct = default);
    Task<bool> HasConflictAsync(Guid barberProfileId, DateTime start, DateTime end, Guid? excludeId = null, CancellationToken ct = default);
    Task<IEnumerable<Domain.Entities.Appointment>> GetPendingRemindersAsync(CancellationToken ct = default);
}
