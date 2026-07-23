using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddProfessionalAvailabilityOverride : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Availabilities_BarberProfileId",
                table: "Availabilities");

            migrationBuilder.AddColumn<Guid>(
                name: "ProfessionalId",
                table: "DaysOff",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ProfessionalId",
                table: "Availabilities",
                type: "TEXT",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_DaysOff_BarberProfileId_ProfessionalId_Date",
                table: "DaysOff",
                columns: new[] { "BarberProfileId", "ProfessionalId", "Date" });

            migrationBuilder.CreateIndex(
                name: "IX_Availabilities_BarberProfileId_ProfessionalId_DayOfWeek",
                table: "Availabilities",
                columns: new[] { "BarberProfileId", "ProfessionalId", "DayOfWeek" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_DaysOff_BarberProfileId_ProfessionalId_Date",
                table: "DaysOff");

            migrationBuilder.DropIndex(
                name: "IX_Availabilities_BarberProfileId_ProfessionalId_DayOfWeek",
                table: "Availabilities");

            migrationBuilder.DropColumn(
                name: "ProfessionalId",
                table: "DaysOff");

            migrationBuilder.DropColumn(
                name: "ProfessionalId",
                table: "Availabilities");

            migrationBuilder.CreateIndex(
                name: "IX_Availabilities_BarberProfileId",
                table: "Availabilities",
                column: "BarberProfileId");
        }
    }
}
