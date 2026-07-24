using BarberShop.Domain.Entities;
using BarberShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Testcontainers.PostgreSql;

namespace BarberShop.Tests;

// Fase 4 da consolidação de produção: caminho de UPGRADE, não só banco vazio — simula um
// Postgres real que já rodou até a última migration ANTES das correções desta entrega
// (20260721220414), com dados de verdade gravados no schema antigo (bool como integer real,
// Guid/DateTime/decimal/TimeSpan como text real — exatamente como Database.Migrate() teria
// deixado em produção antes desta correção). Cada teste sobe seu PRÓPRIO container, porque
// precisa controlar em qual migration exata o banco está a cada passo.
public class PostgresMigrationUpgradeTests
{
    private const string BaselineMigration = "20260721220414_AddReceptionistRoleAndAppointmentEvents";

    private static async Task<PostgreSqlContainer> StartContainerAsync()
    {
        var container = new PostgreSqlBuilder()
            .WithImage("postgres:16-alpine")
            .WithDatabase($"upgrade_{Guid.NewGuid():N}")
            .WithUsername("test")
            .WithPassword("test")
            .Build();
        await container.StartAsync();
        return container;
    }

    private static AppDbContext NewContext(string connStr) => new(
        new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql(connStr, sql => sql.MigrationsAssembly("BarberShop.Infrastructure"))
            .Options);

    // Descobre em runtime quais colunas NOT NULL sem default a tabela realmente tem NO ESTADO
    // ATUAL do banco (baseline pré-fix) e monta um INSERT válido — evita ter que rastrear à mão
    // qual migration antiga adicionou qual coluna a cada tabela. Pra qualquer coluna não coberta
    // explicitamente, usa o TIPO CLR da propriedade no model do EF (não o data_type do Postgres —
    // no baseline pré-fix, bool/Guid/DateTime/decimal/TimeSpan são todos "text"/"integer" reais,
    // então o data_type sozinho não diz o que a coluna semanticamente representa).
    private static async Task InsertMinimalRowAsync(NpgsqlConnection conn, IEntityType entityType, Dictionary<string, string> explicitLiterals)
    {
        var table = entityType.GetTableName()!;
        var propByColumn = entityType.GetProperties().ToDictionary(p => p.GetColumnName());

        var requiredColumns = new List<string>();
        await using (var cmd = new NpgsqlCommand(
            "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=@t AND is_nullable='NO' AND column_default IS NULL", conn))
        {
            cmd.Parameters.AddWithValue("t", table);
            await using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
                requiredColumns.Add(reader.GetString(0));
        }

        var names = new List<string>();
        var values = new List<string>();
        foreach (var name in requiredColumns)
        {
            names.Add($"\"{name}\"");
            if (explicitLiterals.TryGetValue(name, out var literal))
            {
                values.Add(literal);
                continue;
            }

            propByColumn.TryGetValue(name, out var prop);
            var propType = prop != null ? (Nullable.GetUnderlyingType(prop.ClrType) ?? prop.ClrType) : typeof(string);
            var storedAsString = prop?.GetValueConverter()?.ProviderClrType == typeof(string);

            if (propType.IsEnum && !storedAsString)
            {
                // Enum sem HasConversion<string>() grava o int cru (ex.: User.UserType) — 0 é
                // sempre um valor válido pra coluna integer, não precisa bater com um enum member.
                // Enum COM HasConversion<string>() (ex.: AppointmentStatus) cai no default 'x' —
                // é texto livre, sem CHECK constraint validando o valor no banco.
                values.Add("0");
                continue;
            }
            values.Add(propType.Name switch
            {
                "Int32" or "Int64" => "0",
                "Boolean" => "1", // ainda como integer real no baseline pré-fix
                "Guid" => $"'{Guid.NewGuid()}'",
                "DateTime" => "'2026-01-01T00:00:00Z'",
                "TimeSpan" => "'00:00:00'",
                "Decimal" or "Double" or "Single" => "'0'",
                _ => "'x'",
            });
        }

        var sql = $"INSERT INTO \"{table}\" ({string.Join(",", names)}) VALUES ({string.Join(",", values)});";
        await using var insertCmd = new NpgsqlCommand(sql, conn);
        await insertCmd.ExecuteNonQueryAsync();
    }

    [Fact]
    public async Task Cenario1_MigrarAtePreFix_DepoisAplicarCorretivasENovasTabelas_SchemaFinalCorreto()
    {
        var container = await StartContainerAsync();
        try
        {
            var connStr = container.GetConnectionString();
            await using (var db = NewContext(connStr))
            {
                var migrator = db.GetInfrastructure().GetRequiredService<IMigrator>();
                await migrator.MigrateAsync(BaselineMigration);
            }

            // Confirma que realmente parou no baseline (Orders ainda não existe).
            await using (var conn = new NpgsqlConnection(connStr))
            {
                await conn.OpenAsync();
                await using var cmd = new NpgsqlCommand(
                    "SELECT 1 FROM information_schema.tables WHERE table_name='Orders'", conn);
                Assert.Null(await cmd.ExecuteScalarAsync());
            }

            // Aplica o resto (5 corretivas de tipo + AddMissingTables) numa tacada.
            await using (var db = NewContext(connStr))
                await db.Database.MigrateAsync();

            await using (var conn = new NpgsqlConnection(connStr))
            {
                await conn.OpenAsync();
                foreach (var table in new[] { "Orders", "OrderItems", "BarberCommissions", "BarberSubscriptions", "AdminRequests", "StoreInfos" })
                {
                    await using var cmd = new NpgsqlCommand(
                        "SELECT data_type FROM information_schema.columns WHERE table_name=@t AND column_name='Id'", conn);
                    cmd.Parameters.AddWithValue("t", table);
                    Assert.Equal("uuid", (string?)await cmd.ExecuteScalarAsync());
                }

                await using var boolCmd = new NpgsqlCommand(
                    "SELECT data_type FROM information_schema.columns WHERE table_name='Users' AND column_name='IsActive'", conn);
                Assert.Equal("boolean", (string?)await boolCmd.ExecuteScalarAsync());
            }
        }
        finally
        {
            await container.DisposeAsync();
        }
    }

    [Fact]
    public async Task Cenario2_MigrarAteFinal_RollbackAtePontoSeguro_ReaplicarAteFinal_IntegridadeOk()
    {
        var container = await StartContainerAsync();
        try
        {
            var connStr = container.GetConnectionString();
            await using (var db = NewContext(connStr))
                await db.Database.MigrateAsync();

            await using (var db = NewContext(connStr))
            {
                var migrator = db.GetInfrastructure().GetRequiredService<IMigrator>();
                await migrator.MigrateAsync(BaselineMigration);
            }

            await using (var conn = new NpgsqlConnection(connStr))
            {
                await conn.OpenAsync();
                await using var cmd = new NpgsqlCommand(
                    "SELECT 1 FROM information_schema.tables WHERE table_name='Orders'", conn);
                Assert.Null(await cmd.ExecuteScalarAsync()); // rollback realmente desfez
            }

            await using (var db = NewContext(connStr))
                await db.Database.MigrateAsync();

            await using (var db = NewContext(connStr))
            {
                var (barber, svc) = await TestFixture.SeedShopAsync(db);
                var service = TestFixture.BuildService(db);
                Assert.NotNull(barber);
                Assert.NotNull(svc);
            }
        }
        finally
        {
            await container.DisposeAsync();
        }
    }

    [Fact]
    public async Task Cenario3_BancoComDadosMinimosNoSchemaAntigo_AplicarCorretivas_DadosContinuamAcessiveis()
    {
        var container = await StartContainerAsync();
        try
        {
            var connStr = container.GetConnectionString();
            await using (var db = NewContext(connStr))
            {
                var migrator = db.GetInfrastructure().GetRequiredService<IMigrator>();
                await migrator.MigrateAsync(BaselineMigration);
            }

            // Dados gravados no schema ANTIGO: IsActive é integer real (1/0), Guid/DateTime são
            // text real — exatamente como uma gravação via EF antes desta correção teria deixado
            // (INSERT sempre funcionou; só leitura por igualdade/tipagem que quebrava).
            var userId = Guid.NewGuid();
            var barberId = Guid.NewGuid();
            await using (var modelDb = NewContext(connStr))
            await using (var conn = new NpgsqlConnection(connStr))
            {
                await conn.OpenAsync();
                await InsertMinimalRowAsync(conn, modelDb.Model.FindEntityType(typeof(User))!, new()
                {
                    ["Id"] = $"'{userId}'",
                    ["Name"] = "'Dono Pre-Fix'",
                    ["Email"] = "'prefix@teste.com'",
                    ["IsActive"] = "1",
                });
                await InsertMinimalRowAsync(conn, modelDb.Model.FindEntityType(typeof(BarberProfile))!, new()
                {
                    ["Id"] = $"'{barberId}'",
                    ["UserId"] = $"'{userId}'",
                    ["ShopName"] = "'Barbearia Pre-Fix'",
                    ["BarberName"] = "'Dono Pre-Fix'",
                    ["IsActive"] = "1",
                    ["IsVerified"] = "0",
                });
            }

            await using (var db = NewContext(connStr))
                await db.Database.MigrateAsync();

            await using (var db = NewContext(connStr))
            {
                var user = await db.Users.FindAsync(userId);
                Assert.NotNull(user);
                Assert.Equal("Dono Pre-Fix", user!.Name);
                Assert.True(user.IsActive);

                var barber = await db.BarberProfiles.FindAsync(barberId);
                Assert.NotNull(barber);
                Assert.Equal(userId, barber!.UserId); // FK preservada e legível via uuid real agora
                Assert.True(barber.IsActive);
                Assert.False(barber.IsVerified);
            }
        }
        finally
        {
            await container.DisposeAsync();
        }
    }

    [Fact]
    public async Task Cenario4_RegistrosComTodosOsTiposCriticos_MigrarPreservaValoresExatos()
    {
        var container = await StartContainerAsync();
        try
        {
            var connStr = container.GetConnectionString();
            await using (var db = NewContext(connStr))
            {
                var migrator = db.GetInfrastructure().GetRequiredService<IMigrator>();
                await migrator.MigrateAsync(BaselineMigration);
            }

            var userId = Guid.NewGuid();
            var barberId = Guid.NewGuid();
            var serviceId = Guid.NewGuid();
            var availId = Guid.NewGuid();
            var periodId = Guid.NewGuid();

            await using (var modelDb = NewContext(connStr))
            await using (var conn = new NpgsqlConnection(connStr))
            {
                await conn.OpenAsync();
                await InsertMinimalRowAsync(conn, modelDb.Model.FindEntityType(typeof(User))!, new()
                {
                    ["Id"] = $"'{userId}'",
                    ["Name"] = "'Dono Tipos'",
                    ["Email"] = "'tipos@teste.com'",
                    ["IsActive"] = "1",
                });
                await InsertMinimalRowAsync(conn, modelDb.Model.FindEntityType(typeof(BarberProfile))!, new()
                {
                    ["Id"] = $"'{barberId}'",
                    ["UserId"] = $"'{userId}'",
                    ["ShopName"] = "'Barbearia Tipos'",
                    ["BarberName"] = "'Dono Tipos'",
                    ["IsActive"] = "1",
                });
                await InsertMinimalRowAsync(conn, modelDb.Model.FindEntityType(typeof(Service))!, new()
                {
                    ["Id"] = $"'{serviceId}'",
                    ["BarberProfileId"] = $"'{barberId}'",
                    ["Name"] = "'Corte Tipos'",
                    ["Price"] = "'60.00'",
                    ["DurationMinutes"] = "30",
                    ["IsActive"] = "1",
                });
                await InsertMinimalRowAsync(conn, modelDb.Model.FindEntityType(typeof(Availability))!, new()
                {
                    ["Id"] = $"'{availId}'",
                    ["BarberProfileId"] = $"'{barberId}'",
                    ["DayOfWeek"] = "'Monday'",
                    ["IsWorking"] = "1",
                    ["IsActive"] = "1",
                });
                await InsertMinimalRowAsync(conn, modelDb.Model.FindEntityType(typeof(AvailabilityPeriod))!, new()
                {
                    ["Id"] = $"'{periodId}'",
                    ["AvailabilityId"] = $"'{availId}'",
                    ["StartTime"] = "'08:00:00'",
                    ["EndTime"] = "'18:00:00'",
                    ["IsActive"] = "1",
                });
            }

            await using (var db = NewContext(connStr))
                await db.Database.MigrateAsync();

            await using (var db = NewContext(connStr))
            {
                var barber = await db.BarberProfiles.FindAsync(barberId);
                Assert.NotNull(barber);
                Assert.Equal(10m, barber!.CommissionPercent); // coluna criada pela migration nova, com o default do model (10m)

                var service = await db.Services.FindAsync(serviceId);
                Assert.NotNull(service);
                Assert.Equal(60.00m, service!.Price);

                var availability = await db.Availabilities
                    .Include(a => a.Periods)
                    .FirstAsync(a => a.Id == availId);
                Assert.True(availability.IsWorking);
                Assert.Single(availability.Periods);
                var period = availability.Periods.First();
                Assert.Equal(TimeSpan.FromHours(8), period.StartTime); // TimeSpan preservado
                Assert.Equal(TimeSpan.FromHours(18), period.EndTime);
            }
        }
        finally
        {
            await container.DisposeAsync();
        }
    }
}
