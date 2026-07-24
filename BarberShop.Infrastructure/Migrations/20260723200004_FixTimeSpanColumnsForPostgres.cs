using BarberShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations;

/// <summary>
/// Última ocorrência da mesma causa raiz (ver FixBooleanColumnsForPostgres,
/// FixGuidColumnsForPostgres, FixDateTimeAndDecimalColumnsForPostgres):
/// AvailabilityPeriod.StartTime/EndTime (TimeSpan) foram criadas como "TEXT" em vez do tipo
/// nativo de intervalo do Postgres. Confirmado por checagem exaustiva comparando TODO tipo
/// CLR do model atual contra o schema real pós-migrations — não sobrou nenhum outro tipo
/// (bool/Guid/DateTime/decimal/TimeSpan) divergente fora das 6 tabelas já conhecidas como
/// nunca criadas (ver relatório de entrega).
/// Não-op no SQLite pelos mesmos motivos das correções anteriores.
/// </summary>
[DbContext(typeof(AppDbContext))]
[Migration("20260723200004_FixTimeSpanColumnsForPostgres")]
public partial class FixTimeSpanColumnsForPostgres : Migration
{
    private static readonly (string Table, string Column)[] TimeSpanColumns =
    [
        ("AvailabilityPeriod", "StartTime"),
        ("AvailabilityPeriod", "EndTime"),
    ];

    protected override void Up(MigrationBuilder migrationBuilder)
    {
        if (migrationBuilder.ActiveProvider != "Npgsql.EntityFrameworkCore.PostgreSQL")
            return;

        foreach (var (table, column) in TimeSpanColumns)
        {
            migrationBuilder.Sql($"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" DROP DEFAULT;");
            migrationBuilder.Sql(
                $"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" TYPE interval USING (\"{column}\"::interval);");
        }
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        if (migrationBuilder.ActiveProvider != "Npgsql.EntityFrameworkCore.PostgreSQL")
            return;

        foreach (var (table, column) in TimeSpanColumns)
        {
            migrationBuilder.Sql($"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" DROP DEFAULT;");
            migrationBuilder.Sql(
                $"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" TYPE text USING (\"{column}\"::text);");
        }
    }
}
