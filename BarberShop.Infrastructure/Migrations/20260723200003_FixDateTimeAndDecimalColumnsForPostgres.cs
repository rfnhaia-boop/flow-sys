using BarberShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations;

/// <summary>
/// Mesma causa raiz de FixBooleanColumnsForPostgres e FixGuidColumnsForPostgres: colunas
/// DateTime e decimal SEM HasColumnType explícito no OnModelCreating foram geradas com
/// type: "TEXT" (convenção do provider Sqlite em design-time) e aplicadas ao pé da letra
/// contra Postgres. Colunas decimal/DateTime que JÁ tinham HasColumnType explícito (ex.:
/// "decimal(10,2)") não têm esse problema — "decimal(N,M)" é sintaxe válida tanto em Sqlite
/// quanto em Postgres, só as que dependiam da convenção automática do provider quebraram.
/// Levantado comparando o schema real (Testcontainers, só migrations reais) contra o tipo
/// CLR de cada propriedade do model — não é uma lista redigitada à mão.
/// Não-op no SQLite pelos mesmos motivos das duas correções anteriores.
/// </summary>
[DbContext(typeof(AppDbContext))]
[Migration("20260723200003_FixDateTimeAndDecimalColumnsForPostgres")]
public partial class FixDateTimeAndDecimalColumnsForPostgres : Migration
{
    private static readonly (string Table, string Column)[] DateTimeColumns =
    [
        ("AppointmentEvents", "CreatedAt"), ("AppointmentEvents", "UpdatedAt"),
        ("Appointments", "ArrivedAt"), ("Appointments", "CalledAt"), ("Appointments", "CompletedAt"),
        ("Appointments", "CreatedAt"), ("Appointments", "EndsAt"), ("Appointments", "ScheduledAt"),
        ("Appointments", "SettledAt"), ("Appointments", "StartedAt"), ("Appointments", "UpdatedAt"),
        ("AppointmentUpsellItems", "CreatedAt"), ("AppointmentUpsellItems", "UpdatedAt"),
        ("Availabilities", "CreatedAt"), ("Availabilities", "UpdatedAt"),
        ("AvailabilityPeriod", "CreatedAt"), ("AvailabilityPeriod", "UpdatedAt"),
        ("BarberPhotos", "CreatedAt"), ("BarberPhotos", "UpdatedAt"),
        ("BarberProfiles", "CreatedAt"), ("BarberProfiles", "UpdatedAt"),
        ("BarberPromotions", "CreatedAt"), ("BarberPromotions", "UpdatedAt"),
        ("BarberStaffMemberships", "CreatedAt"), ("BarberStaffMemberships", "UpdatedAt"),
        ("BookingUpsells", "CreatedAt"), ("BookingUpsells", "UpdatedAt"),
        ("ClientProfiles", "CreatedAt"), ("ClientProfiles", "UpdatedAt"),
        ("Comments", "CreatedAt"), ("Comments", "UpdatedAt"),
        ("Coupons", "CreatedAt"), ("Coupons", "UpdatedAt"),
        ("DaysOff", "CreatedAt"), ("DaysOff", "DateFrom"), ("DaysOff", "DateTo"), ("DaysOff", "UpdatedAt"),
        ("Favorites", "CreatedAt"), ("Favorites", "UpdatedAt"),
        ("Likes", "CreatedAt"), ("Likes", "UpdatedAt"),
        ("Notifications", "CreatedAt"), ("Notifications", "UpdatedAt"),
        ("PostPhotos", "CreatedAt"), ("PostPhotos", "UpdatedAt"),
        ("Posts", "CreatedAt"), ("Posts", "UpdatedAt"),
        ("Products", "CreatedAt"), ("Products", "UpdatedAt"),
        ("ProfessionalPhotos", "CreatedAt"), ("ProfessionalPhotos", "UpdatedAt"),
        ("Professionals", "CreatedAt"), ("Professionals", "UpdatedAt"),
        ("ProfessionalServiceCommissions", "CreatedAt"), ("ProfessionalServiceCommissions", "UpdatedAt"),
        ("Promotions", "CreatedAt"), ("Promotions", "EndDate"), ("Promotions", "StartDate"), ("Promotions", "UpdatedAt"),
        ("Reviews", "CreatedAt"), ("Reviews", "UpdatedAt"),
        ("ScheduleBlocks", "CreatedAt"), ("ScheduleBlocks", "EndAt"), ("ScheduleBlocks", "StartAt"), ("ScheduleBlocks", "UpdatedAt"),
        ("Services", "CreatedAt"), ("Services", "UpdatedAt"),
        ("UserCoupons", "CreatedAt"), ("UserCoupons", "UpdatedAt"), ("UserCoupons", "UsedAt"),
        ("Users", "CreatedAt"), ("Users", "RefreshTokenExpiry"), ("Users", "UpdatedAt"),
    ];

    private static readonly (string Table, string Column)[] DecimalColumns =
    [
        ("Appointments", "ProfessionalAmount"),
        ("Appointments", "ProfessionalCommissionPercentSnapshot"),
        ("Appointments", "ShopAmount"),
        ("BarberProfiles", "MonthlyGoal"),
        ("Professionals", "MonthlyGoal"),
        ("Professionals", "ProductCommissionPercent"),
        ("Professionals", "ServiceCommissionPercent"),
    ];

    protected override void Up(MigrationBuilder migrationBuilder)
    {
        if (migrationBuilder.ActiveProvider != "Npgsql.EntityFrameworkCore.PostgreSQL")
            return;

        foreach (var (table, column) in DateTimeColumns)
        {
            migrationBuilder.Sql($"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" DROP DEFAULT;");
            migrationBuilder.Sql(
                $"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" TYPE timestamp with time zone USING (\"{column}\"::timestamptz);");
        }

        foreach (var (table, column) in DecimalColumns)
        {
            migrationBuilder.Sql($"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" DROP DEFAULT;");
            migrationBuilder.Sql(
                $"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" TYPE numeric USING (\"{column}\"::numeric);");
        }
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        if (migrationBuilder.ActiveProvider != "Npgsql.EntityFrameworkCore.PostgreSQL")
            return;

        foreach (var (table, column) in DateTimeColumns)
        {
            migrationBuilder.Sql($"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" DROP DEFAULT;");
            migrationBuilder.Sql(
                $"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" TYPE text USING (\"{column}\"::text);");
        }

        foreach (var (table, column) in DecimalColumns)
        {
            migrationBuilder.Sql($"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" DROP DEFAULT;");
            migrationBuilder.Sql(
                $"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" TYPE text USING (\"{column}\"::text);");
        }
    }
}
