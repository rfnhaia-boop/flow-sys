using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddTargetServiceToCoupon : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "TargetServiceId",
                table: "Coupons",
                type: migrationBuilder.ActiveProvider == "Npgsql.EntityFrameworkCore.PostgreSQL" ? "uuid" : "TEXT",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Coupons_TargetServiceId",
                table: "Coupons",
                column: "TargetServiceId");

            migrationBuilder.AddForeignKey(
                name: "FK_Coupons_Services_TargetServiceId",
                table: "Coupons",
                column: "TargetServiceId",
                principalTable: "Services",
                principalColumn: "Id");

        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Coupons_Services_TargetServiceId",
                table: "Coupons");

            migrationBuilder.DropIndex(
                name: "IX_Coupons_TargetServiceId",
                table: "Coupons");

            migrationBuilder.DropColumn(
                name: "TargetServiceId",
                table: "Coupons");
        }
    }
}
