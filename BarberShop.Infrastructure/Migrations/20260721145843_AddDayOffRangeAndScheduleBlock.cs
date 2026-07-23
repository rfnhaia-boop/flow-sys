using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddDayOffRangeAndScheduleBlock : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_DaysOff_Availabilities_AvailabilityId",
                table: "DaysOff");

            migrationBuilder.DropIndex(
                name: "IX_DaysOff_AvailabilityId",
                table: "DaysOff");

            migrationBuilder.DropIndex(
                name: "IX_DaysOff_BarberProfileId_ProfessionalId_Date",
                table: "DaysOff");

            migrationBuilder.RenameColumn(
                name: "Date",
                table: "DaysOff",
                newName: "DateTo");

            migrationBuilder.RenameColumn(
                name: "AvailabilityId",
                table: "DaysOff",
                newName: "DateFrom");

            migrationBuilder.CreateTable(
                name: "ScheduleBlocks",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    BarberProfileId = table.Column<Guid>(type: "TEXT", nullable: false),
                    ProfessionalId = table.Column<Guid>(type: "TEXT", nullable: true),
                    StartAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    EndAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    Reason = table.Column<string>(type: "TEXT", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                    IsActive = table.Column<bool>(type: "INTEGER", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ScheduleBlocks", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ScheduleBlocks_BarberProfiles_BarberProfileId",
                        column: x => x.BarberProfileId,
                        principalTable: "BarberProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_DaysOff_BarberProfileId_ProfessionalId_DateFrom_DateTo",
                table: "DaysOff",
                columns: new[] { "BarberProfileId", "ProfessionalId", "DateFrom", "DateTo" });

            migrationBuilder.CreateIndex(
                name: "IX_ScheduleBlocks_BarberProfileId_ProfessionalId_StartAt_EndAt",
                table: "ScheduleBlocks",
                columns: new[] { "BarberProfileId", "ProfessionalId", "StartAt", "EndAt" });

            migrationBuilder.AddForeignKey(
                name: "FK_DaysOff_BarberProfiles_BarberProfileId",
                table: "DaysOff",
                column: "BarberProfileId",
                principalTable: "BarberProfiles",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_DaysOff_BarberProfiles_BarberProfileId",
                table: "DaysOff");

            migrationBuilder.DropTable(
                name: "ScheduleBlocks");

            migrationBuilder.DropIndex(
                name: "IX_DaysOff_BarberProfileId_ProfessionalId_DateFrom_DateTo",
                table: "DaysOff");

            migrationBuilder.RenameColumn(
                name: "DateTo",
                table: "DaysOff",
                newName: "Date");

            migrationBuilder.RenameColumn(
                name: "DateFrom",
                table: "DaysOff",
                newName: "AvailabilityId");

            migrationBuilder.CreateIndex(
                name: "IX_DaysOff_AvailabilityId",
                table: "DaysOff",
                column: "AvailabilityId");

            migrationBuilder.CreateIndex(
                name: "IX_DaysOff_BarberProfileId_ProfessionalId_Date",
                table: "DaysOff",
                columns: new[] { "BarberProfileId", "ProfessionalId", "Date" });

            migrationBuilder.AddForeignKey(
                name: "FK_DaysOff_Availabilities_AvailabilityId",
                table: "DaysOff",
                column: "AvailabilityId",
                principalTable: "Availabilities",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
