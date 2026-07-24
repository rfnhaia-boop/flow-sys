using BarberShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations;

/// <summary>
/// Todas as migrations anteriores foram geradas com SQLite como provider ativo em design-time,
/// e a convenção do provider Sqlite anota colunas bool com HasColumnType("INTEGER") — esse
/// literal foi aplicado ao pé da letra em CreateTable/AddColumn mesmo quando a mesma migrations
/// assembly roda contra PostgreSQL em produção. Resultado: toda coluna booleana do schema virou
/// uma coluna "integer" de verdade no Postgres, incompatível com o valor bool que o EF tenta
/// gravar (erro 42804 "column is of type integer but expression is of type boolean").
/// Corrige convertendo essas colunas pro tipo boolean nativo do Postgres. Não-op no SQLite —
/// lá a coluna já funciona (o provider Sqlite lida com bool/INTEGER via conversão própria),
/// então não há motivo pra arriscar tocar no schema de dev/teste.
/// </summary>
[DbContext(typeof(AppDbContext))]
[Migration("20260723200000_FixBooleanColumnsForPostgres")]
public partial class FixBooleanColumnsForPostgres : Migration
{
    // (Tabela, Coluna) — levantado via reflexão sobre o model atual do EF (todo Property com
    // ClrType bool/bool?), não por leitura manual das migrations — garante que nenhuma coluna
    // booleana do schema ficou de fora.
    // NOTA: AdminRequests, BarberCommissions, BarberSubscriptions, Orders, OrderItems e StoreInfos
    // existem no modelo do EF mas NUNCA tiveram uma migration CreateTable em todo o histórico do
    // repositório (achado durante esta correção, fora do escopo da validação de concorrência —
    // ver relatório). Ficam de fora desta lista de propósito: a tabela não existe, então não há
    // coluna pra corrigir; incluir geraria "relation does not exist" ao aplicar a migration.
    //
    // NOTA 2: Appointments.IsPaid, BarberProfiles.AcceptsCard/AcceptsCash/AcceptsPix e
    // BarberProfiles.StoreEnabled também existem no modelo mas nunca foram de fato criadas —
    // a migration AddPaymentMethods que deveria criar as 3 primeiras não tem o atributo
    // [Migration(...)]/[DbContext(...)] que o EF exige pra reconhecê-la, então é ignorada
    // silenciosamente; StoreEnabled não tem migration nenhuma tentando criá-la. Mesmo tratamento:
    // fora da lista, fora do escopo desta correção, registrado no relatório como risco separado.
    private static readonly (string Table, string Column)[] BooleanColumns =
    [
        ("AppointmentEvents", "IsActive"),
        ("Appointments", "IsActive"),
        ("Appointments", "ReminderSent"),
        ("AppointmentUpsellItems", "IsActive"),
        ("AppointmentUpsellItems", "IsPdvSale"),
        ("Availabilities", "IsActive"),
        ("Availabilities", "IsWorking"),
        ("AvailabilityPeriod", "IsActive"),
        ("BarberPhotos", "IsActive"),
        ("BarberPhotos", "IsPortfolio"),
        ("BarberProfiles", "IsActive"),
        ("BarberProfiles", "IsVerified"),
        ("BarberPromotions", "IsActive"),
        ("BarberStaffMemberships", "IsActive"),
        ("BookingUpsells", "IsActive"),
        ("ClientProfiles", "IsActive"),
        ("Comments", "IsActive"),
        ("Coupons", "IsActive"),
        ("DaysOff", "IsActive"),
        ("Favorites", "IsActive"),
        ("Likes", "IsActive"),
        ("Notifications", "IsActive"),
        ("Notifications", "IsRead"),
        ("PostPhotos", "IsActive"),
        ("Posts", "IsActive"),
        ("Products", "IsActive"),
        ("Products", "IsFeatured"),
        ("Products", "ListInCentralStore"),
        ("ProfessionalPhotos", "IsActive"),
        ("Professionals", "IsActive"),
        ("ProfessionalServiceCommissions", "IsActive"),
        ("Promotions", "IsActive"),
        ("Reviews", "IsActive"),
        ("ScheduleBlocks", "IsActive"),
        ("Services", "IsActive"),
        ("UserCoupons", "IsActive"),
        ("Users", "IsActive"),
    ];

    protected override void Up(MigrationBuilder migrationBuilder)
    {
        if (migrationBuilder.ActiveProvider != "Npgsql.EntityFrameworkCore.PostgreSQL")
            return;

        foreach (var (table, column) in BooleanColumns)
        {
            // Postgres não recasta DEFAULT automaticamente numa troca de tipo — precisa soltar o
            // default (integer) antes de converter, senão dá "default cannot be cast automatically".
            // A aplicação sempre grava um valor explícito nessas colunas (nunca depende do default
            // do banco), então não recriar um novo default depois é seguro.
            migrationBuilder.Sql($"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" DROP DEFAULT;");
            migrationBuilder.Sql(
                $"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" TYPE boolean USING (\"{column}\"::int <> 0);");
        }
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        if (migrationBuilder.ActiveProvider != "Npgsql.EntityFrameworkCore.PostgreSQL")
            return;

        foreach (var (table, column) in BooleanColumns)
        {
            migrationBuilder.Sql($"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" DROP DEFAULT;");
            migrationBuilder.Sql(
                $"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" TYPE integer USING (\"{column}\"::int);");
        }
    }
}
