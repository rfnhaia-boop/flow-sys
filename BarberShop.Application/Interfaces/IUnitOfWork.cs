namespace BarberShop.Application.Interfaces;

// Abstração mínima de transação, pra Application poder pedir "tudo isso ou nada" sem
// depender de EF Core diretamente (isso continua sendo responsabilidade da Infrastructure).
public interface IUnitOfWork
{
    Task<ITransactionScope> BeginTransactionAsync(CancellationToken ct = default);
}

public interface ITransactionScope : IAsyncDisposable
{
    Task CommitAsync(CancellationToken ct = default);
    Task RollbackAsync(CancellationToken ct = default);
}
