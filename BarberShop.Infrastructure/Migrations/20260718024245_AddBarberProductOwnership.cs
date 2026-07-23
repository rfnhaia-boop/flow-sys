using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddBarberProductOwnership : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "BarberProfileId",
                table: "Products",
                type: "TEXT",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Products_BarberProfileId",
                table: "Products",
                column: "BarberProfileId");

            migrationBuilder.AddForeignKey(
                name: "FK_Products_BarberProfiles_BarberProfileId",
                table: "Products",
                column: "BarberProfileId",
                principalTable: "BarberProfiles",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Products_BarberProfiles_BarberProfileId",
                table: "Products");

            migrationBuilder.DropIndex(
                name: "IX_Products_BarberProfileId",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "BarberProfileId",
                table: "Products");
        }
    }
}
