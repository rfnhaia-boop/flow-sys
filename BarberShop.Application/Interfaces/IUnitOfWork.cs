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

    // SQLSTATE bruto (ex.: "40001"), quando a exceção (ou algo na cadeia de InnerException)
    // vier de fato do Postgres — só pra observabilidade/log, null em qualquer outro caso
    // (incluindo SQLite, que não tem esse conceito).
    string? GetSqlState(Exception ex);
}

public interface ITransactionScope : IAsyncDisposable
{
    Task CommitAsync(CancellationToken ct = default);
    Task RollbackAsync(CancellationToken ct = default);
}
