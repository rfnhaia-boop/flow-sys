using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddAddedByBarberToClientProfile : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "AddedByBarberProfileId",
                table: "ClientProfiles",
                type: "TEXT",
                nullable: true);

            // Mesma causa raiz do FixGuidColumnsForPostgres: coluna Guid nasce como TEXT
            // por causa do design-time provider SQLite.
            if (migrationBuilder.ActiveProvider == "Npgsql.EntityFrameworkCore.PostgreSQL")
            {
                migrationBuilder.Sql("ALTER TABLE \"ClientProfiles\" ALTER COLUMN \"AddedByBarberProfileId\" TYPE uuid USING (\"AddedByBarberProfileId\"::uuid);");
            }
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AddedByBarberProfileId",
                table: "ClientProfiles");
        }
    }
}
