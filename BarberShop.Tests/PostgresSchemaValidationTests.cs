using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace BarberShop.Tests;

// Fase 3 da missão de produção: garante que um Postgres VAZIO sobe integralmente só com
// Database.Migrate() (nunca EnsureCreated) e que o schema resultante bate com o model do EF
// pra toda entidade — não só as 6 que já sabíamos estar faltando. Se alguém adicionar uma
// entidade nova sem a migration correspondente, este teste falha nomeando exatamente o quê.
[Collection("Postgres")]
public class PostgresSchemaValidationTests(PostgresConcurrencyFixture fixture)
{
    private static readonly Dictionary<string, string[]> ExpectedPostgresTypeByClr = new()
    {
        ["Boolean"] = ["boolean"],
        ["Guid"] = ["uuid"],
        ["DateTime"] = ["timestamp with time zone", "timestamp without time zone", "date"],
        ["Int32"] = ["integer"],
        ["Int64"] = ["bigint"],
        ["Decimal"] = ["numeric"],
        ["String"] = ["text", "character varying"],
        ["TimeSpan"] = ["interval", "time without time zone"],
        ["Double"] = ["double precision", "real"],
        ["Single"] = ["real", "double precision"],
    };

    [Fact]
    public async Task EmptyDatabase_AfterMigrate_HasTableAndCorrectTypesForEveryModelEntity()
    {
        await using var db = fixture.NewContext();
        var entityTypes = db.Model.GetEntityTypes().ToList();

        await using var conn = new NpgsqlConnection(fixture.ConnectionString);
        await conn.OpenAsync();

        var failures = new List<string>();

        foreach (var entityType in entityTypes)
        {
            var table = entityType.GetTableName();
            if (table == null) continue;

            await using var tableCmd = new NpgsqlCommand(
                "SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=@t", conn);
            tableCmd.Parameters.AddWithValue("t", table);
            if (await tableCmd.ExecuteScalarAsync() == null)
            {
                failures.Add($"Tabela ausente pra entidade {entityType.ClrType.Name}: \"{table}\"");
                continue;
            }

            await using var colsCmd = new NpgsqlCommand(
                "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema='public' AND table_name=@t", conn);
            colsCmd.Parameters.AddWithValue("t", table);
            var realColumns = new Dictionary<string, string>();
            await using (var reader = await colsCmd.ExecuteReaderAsync())
                while (await reader.ReadAsync())
                    realColumns[reader.GetString(0)] = reader.GetString(1);

            foreach (var prop in entityType.GetProperties())
            {
                var column = prop.GetColumnName();
                var clrType = (Nullable.GetUnderlyingType(prop.ClrType) ?? prop.ClrType).Name;

                if (!realColumns.TryGetValue(column, out var actualType))
                {
                    failures.Add($"{table}.{column}: coluna ausente (entidade {entityType.ClrType.Name})");
                    continue;
                }

                if (ExpectedPostgresTypeByClr.TryGetValue(clrType, out var expected) && !expected.Contains(actualType))
                    failures.Add($"{table}.{column}: esperado [{string.Join("|", expected)}], real \"{actualType}\"");
            }
        }

        Assert.True(failures.Count == 0, "Divergências entre o model do EF e o schema Postgres real:\n" + string.Join("\n", failures));
    }

    [Fact]
    public async Task EmptyDatabase_AfterMigrate_CanSeedAndOperateOnPreviouslyMissingTables()
    {
        // As 6 tabelas que não tinham migration nenhuma até esta correção — prova que o
        // roundtrip completo (insert + FK + read) funciona de verdade, não só que a tabela existe.
        await using var db = fixture.NewContext();

        var adminRequest = AdminRequest.Create("Novo Admin", $"admin-{Guid.NewGuid():N}@test.com", "hash", "quero acesso");
        db.Set<AdminRequest>().Add(adminRequest);

        var storeInfo = StoreInfo.Create();
        db.Set<StoreInfo>().Add(storeInfo);

        var (barber, svc) = await TestFixture.SeedShopAsync(db);

        var order = Order.Create(null, barber.Id, 100m, "Cliente Loja", "cliente@teste.com");
        db.Set<Order>().Add(order);
        await db.SaveChangesAsync();

        var product = Product.Create("Produto Teste", "desc", 50m, ProductCategory.Outros, null, 10, barber.Id);
        db.Products.Add(product);
        await db.SaveChangesAsync();

        var orderItem = OrderItem.Create(order.Id, product.Id, 2, 50m, "Produto Teste");
        db.Set<OrderItem>().Add(orderItem);

        var commission = BarberCommission.Create(order.Id, barber.Id, 10m, 100m);
        db.Set<BarberCommission>().Add(commission);

        var subscription = BarberSubscription.Create(barber.Id, "pix");
        db.Set<BarberSubscription>().Add(subscription);

        await db.SaveChangesAsync();

        await using var verifyDb = fixture.NewContext();
        Assert.NotNull(await verifyDb.Set<AdminRequest>().FindAsync(adminRequest.Id));
        Assert.NotNull(await verifyDb.Set<StoreInfo>().FindAsync(storeInfo.Id));

        var reloadedOrder = await verifyDb.Set<Order>().Include(o => o.Items).FirstAsync(o => o.Id == order.Id);
        Assert.Single(reloadedOrder.Items);
        Assert.Equal(100m, reloadedOrder.Total);

        var reloadedCommission = await verifyDb.Set<BarberCommission>().FirstAsync(c => c.OrderId == order.Id);
        Assert.Equal(barber.Id, reloadedCommission.BarberProfileId);
        Assert.Equal(10m, reloadedCommission.Amount); // Math.Round(100 * 10 / 100, 2)

        var reloadedSubscription = await verifyDb.Set<BarberSubscription>().FirstAsync(s => s.BarberProfileId == barber.Id);
        Assert.Equal(SubscriptionStatus.Active, reloadedSubscription.Status);
    }
}
