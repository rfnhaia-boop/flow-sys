namespace BarberShop.Application.Interfaces;

// Abstração mínima de transação, pra Application poder pedir "tudo isso ou nada" sem
// depender de EF Core diretamente (isso continua sendo responsabilidade da Infrastructure).
public interface IUnitOfWork
{
    Task<ITransactionScope> BeginTransactionAsync(CancellationToken ct = default);

    // Provider-específico por baixo (Postgres: SQLSTATE 40001/40P01), mas a Application layer só
    // precisa saber "isso foi uma corrida de verdade entre duas transações?" — mantém a camada
    // agnóstica de banco (SQLite em dev/teste não tem esse conceito e simplesmente retorna false).
    bool IsConcurrencyConflict(Exception ex);
}

public interface ITransactionScope : IAsyncDisposable
{
    Task CommitAsync(CancellationToken ct = default);
    Task RollbackAsync(CancellationToken ct = default);
}
