using BarberShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20260725033000_AddProfessionalOperationalStatus")]
public partial class AddProfessionalOperationalStatus : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // Profissionais já cadastrados começam offline: somente o próprio profissional
        // pode registrar início de trabalho, pausa ou encerramento.
        migrationBuilder.AddColumn<string>(
            name: "OperationalStatus",
            table: "Professionals",
            nullable: false,
            defaultValue: "Offline");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "OperationalStatus", table: "Professionals");
    }
}
