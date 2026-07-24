using System.Data;
using BarberShop.Application.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Npgsql;

namespace BarberShop.Infrastructure.Data;

public class UnitOfWork(AppDbContext db) : IUnitOfWork
{
    // SQLSTATE de falha de serialização (SSI) e de deadlock detectado pelo Postgres — os dois
    // casos genuínos de "duas transações concorrentes disputaram o mesmo recurso e uma perdeu",
    // que merecem virar a mensagem amigável de "tente novamente" em vez de um erro genérico.
    private const string SerializationFailureSqlState = "40001";
    private const string DeadlockDetectedSqlState = "40P01";

    public async Task<ITransactionScope> BeginTransactionAsync(CancellationToken ct = default)
    {
        var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        return new EfTransactionScope(transaction);
    }

    public bool IsConcurrencyConflict(Exception ex)
    {
        // DbUpdateException (e qualquer AggregateException no meio, ex.: Task.WhenAll) embrulha a
        // PostgresException real — precisa descer até achá-la, não fica só no primeiro nível.
        for (var current = ex; current != null; current = current.InnerException)
        {
            if (current is PostgresException pgEx)
                return pgEx.SqlState is SerializationFailureSqlState or DeadlockDetectedSqlState;
        }
        return false;
    }

    public string? GetSqlState(Exception ex)
    {
        for (var current = ex; current != null; current = current.InnerException)
        {
            if (current is PostgresException pgEx)
                return pgEx.SqlState;
        }
        return null;
    }
}

public class EfTransactionScope(IDbContextTransaction transaction) : ITransactionScope
{
    public Task CommitAsync(CancellationToken ct = default) => transaction.CommitAsync(ct);
    public Task RollbackAsync(CancellationToken ct = default) => transaction.RollbackAsync(ct);
    public ValueTask DisposeAsync() => transaction.DisposeAsync();
}
