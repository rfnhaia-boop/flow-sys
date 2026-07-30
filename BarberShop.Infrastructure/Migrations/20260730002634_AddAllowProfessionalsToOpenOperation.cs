using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddAllowProfessionalsToOpenOperation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "AllowProfessionalsToOpenOperation",
                table: "BarberProfiles",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            // Mesma causa raiz do FixBooleanColumnsForPostgres: coluna bool nasce como
            // INTEGER por causa do design-time provider SQLite, mas o runtime real é
            // Postgres, que exige boolean nativo.
            if (migrationBuilder.ActiveProvider == "Npgsql.EntityFrameworkCore.PostgreSQL")
            {
                migrationBuilder.Sql("ALTER TABLE \"BarberProfiles\" ALTER COLUMN \"AllowProfessionalsToOpenOperation\" DROP DEFAULT;");
                migrationBuilder.Sql("ALTER TABLE \"BarberProfiles\" ALTER COLUMN \"AllowProfessionalsToOpenOperation\" TYPE boolean USING (\"AllowProfessionalsToOpenOperation\"::int <> 0);");
                migrationBuilder.Sql("ALTER TABLE \"BarberProfiles\" ALTER COLUMN \"AllowProfessionalsToOpenOperation\" SET DEFAULT false;");
            }
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AllowProfessionalsToOpenOperation",
                table: "BarberProfiles");
        }
    }
}
