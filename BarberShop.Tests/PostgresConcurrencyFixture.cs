using BarberShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Testcontainers.PostgreSql;

namespace BarberShop.Tests;

// Sobe UM container Postgres real (Testcontainers) compartilhado por toda a classe de testes de
// concorrência — caro demais pra recriar por teste. Cada teste, por sua vez, abre suas PRÓPRIAS
// instâncias de AppDbContext (NewContext()) por operação concorrente, pra reproduzir o cenário real
// de duas requisições HTTP simultâneas, cada uma com seu próprio DbContext/conexão/transação —
// nunca compartilhando o mesmo DbContext entre operações que precisam correr em paralelo.
public class PostgresConcurrencyFixture : IAsyncLifetime
{
    private PostgreSqlContainer? _container;

    public string ConnectionString => _container?.GetConnectionString()
        ?? throw new InvalidOperationException("Container Postgres ainda não foi inicializado.");

    public async Task InitializeAsync()
    {
        _container = new PostgreSqlBuilder()
            .WithImage("postgres:16-alpine")
            .WithDatabase("barbershop_concurrency_tests")
            .WithUsername("test")
            .WithPassword("test")
            .Build();

        await _container.StartAsync();

        // Migrations REAIS do projeto (as mesmas que rodam em produção), não EnsureCreated —
        // é exatamente isso que Testcontainers existe pra validar: o schema real, no motor real.
        await using var db = NewContext();
        await db.Database.MigrateAsync();
    }

    public async Task DisposeAsync()
    {
        if (_container != null)
            await _container.DisposeAsync();
    }

    public AppDbContext NewContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql(ConnectionString, sql => sql.MigrationsAssembly("BarberShop.Infrastructure"))
            .Options;
        return new AppDbContext(options);
    }
}

[CollectionDefinition("Postgres")]
public class PostgresCollection : ICollectionFixture<PostgresConcurrencyFixture>;
