using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations
{
    public partial class AddPaymentMethods : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "AcceptsPix",
                table: "BarberProfiles",
                type: "INTEGER",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "AcceptsCard",
                table: "BarberProfiles",
                type: "INTEGER",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "AcceptsCash",
                table: "BarberProfiles",
                type: "INTEGER",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<string>(
                name: "PixKey",
                table: "BarberProfiles",
                type: "TEXT",
                nullable: true);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "AcceptsPix",  table: "BarberProfiles");
            migrationBuilder.DropColumn(name: "AcceptsCard", table: "BarberProfiles");
            migrationBuilder.DropColumn(name: "AcceptsCash", table: "BarberProfiles");
            migrationBuilder.DropColumn(name: "PixKey",      table: "BarberProfiles");
        }
    }
}
