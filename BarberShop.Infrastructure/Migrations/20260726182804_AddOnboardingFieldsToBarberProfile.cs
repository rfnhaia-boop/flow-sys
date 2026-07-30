using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddOnboardingFieldsToBarberProfile : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // OperationalStatus (Professionals) é drift de outra mudança de modelo, não faz parte
            // deste onboarding — já existe na base de dev fora do histórico de migrations. Fora
            // de escopo aqui; deixado de propósito pra não duplicar coluna.

            migrationBuilder.AddColumn<bool>(
                name: "IsSoloOperation",
                table: "BarberProfiles",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<DateTime>(
                name: "OnboardingCompletedAt",
                table: "BarberProfiles",
                type: "TEXT",
                nullable: true);

            // Migrations deste repo são geradas com SQLite como provider de design-time (ver
            // FixBooleanColumnsForPostgres.cs) — AddColumn<bool> emite "INTEGER" mesmo quando o
            // runtime real é Postgres, que exige boolean nativo. Corrige só pra esta coluna nova.
            if (migrationBuilder.ActiveProvider == "Npgsql.EntityFrameworkCore.PostgreSQL")
            {
                migrationBuilder.Sql("ALTER TABLE \"BarberProfiles\" ALTER COLUMN \"IsSoloOperation\" DROP DEFAULT;");
                migrationBuilder.Sql("ALTER TABLE \"BarberProfiles\" ALTER COLUMN \"IsSoloOperation\" TYPE boolean USING (\"IsSoloOperation\"::int <> 0);");
                migrationBuilder.Sql("ALTER TABLE \"BarberProfiles\" ALTER COLUMN \"IsSoloOperation\" SET DEFAULT false;");

                // Mesmo problema pro DateTime? — SQLite emite "TEXT", Postgres precisa de timestamptz
                // nativo pra Npgsql conseguir gravar o DateTime sem erro de tipo.
                migrationBuilder.Sql("ALTER TABLE \"BarberProfiles\" ALTER COLUMN \"OnboardingCompletedAt\" TYPE timestamp with time zone USING (\"OnboardingCompletedAt\"::timestamp with time zone);");
            }
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsSoloOperation",
                table: "BarberProfiles");

            migrationBuilder.DropColumn(
                name: "OnboardingCompletedAt",
                table: "BarberProfiles");
        }
    }
}
