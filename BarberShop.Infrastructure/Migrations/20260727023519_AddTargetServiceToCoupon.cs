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
                type: "TEXT",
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

            // Mesma causa raiz do FixGuidColumnsForPostgres — essa coluna nasceu depois daquela
            // correção, então herda de novo o "TEXT" do SQLite. Postgres não deixa mudar o tipo
            // de uma coluna com FK ativa, então derruba a FK, converte, recria.
            if (migrationBuilder.ActiveProvider == "Npgsql.EntityFrameworkCore.PostgreSQL")
            {
                migrationBuilder.Sql("ALTER TABLE \"Coupons\" DROP CONSTRAINT \"FK_Coupons_Services_TargetServiceId\";");
                migrationBuilder.Sql("ALTER TABLE \"Coupons\" ALTER COLUMN \"TargetServiceId\" TYPE uuid USING (\"TargetServiceId\"::uuid);");
                migrationBuilder.Sql(
                    "ALTER TABLE \"Coupons\" ADD CONSTRAINT \"FK_Coupons_Services_TargetServiceId\" " +
                    "FOREIGN KEY (\"TargetServiceId\") REFERENCES \"Services\" (\"Id\");");
            }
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
