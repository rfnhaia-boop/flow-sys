using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations;

public partial class AddOneInProgressAppointmentPerProfessional : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            CREATE UNIQUE INDEX "UX_Appointments_OneInProgressPerProfessional"
            ON "Appointments" ("ProfessionalId")
            WHERE "Status" = 'InProgress'
              AND "ProfessionalId" IS NOT NULL;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("DROP INDEX IF EXISTS \"UX_Appointments_OneInProgressPerProfessional\";");
    }
}
