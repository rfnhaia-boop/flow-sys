using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddServiceFinancialSplit : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "CommissionPercent",
                table: "Professionals",
                newName: "ServiceCommissionPercent");

            migrationBuilder.AddColumn<decimal>(
                name: "ProductCommissionPercent",
                table: "Professionals",
                type: "TEXT",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<int>(
                name: "PaymentReceivedBy",
                table: "Appointments",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "ProfessionalAmount",
                table: "Appointments",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "ProfessionalCommissionPercentSnapshot",
                table: "Appointments",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "ShopAmount",
                table: "Appointments",
                type: "TEXT",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ProductCommissionPercent",
                table: "Professionals");

            migrationBuilder.DropColumn(
                name: "PaymentReceivedBy",
                table: "Appointments");

            migrationBuilder.DropColumn(
                name: "ProfessionalAmount",
                table: "Appointments");

            migrationBuilder.DropColumn(
                name: "ProfessionalCommissionPercentSnapshot",
                table: "Appointments");

            migrationBuilder.DropColumn(
                name: "ShopAmount",
                table: "Appointments");

            migrationBuilder.RenameColumn(
                name: "ServiceCommissionPercent",
                table: "Professionals",
                newName: "CommissionPercent");
        }
    }
}
