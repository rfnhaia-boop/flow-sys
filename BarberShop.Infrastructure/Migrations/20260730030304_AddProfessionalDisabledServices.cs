using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations;

public partial class AddProfessionalDisabledServices : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        if (migrationBuilder.ActiveProvider == "Npgsql.EntityFrameworkCore.PostgreSQL")
        {
            migrationBuilder.Sql("""
                CREATE TABLE "ProfessionalDisabledServices" (
                    "Id" uuid NOT NULL PRIMARY KEY,
                    "ProfessionalId" uuid NOT NULL,
                    "ServiceId" uuid NOT NULL,
                    "CreatedAt" timestamp with time zone NOT NULL,
                    "UpdatedAt" timestamp with time zone NULL,
                    "IsActive" boolean NOT NULL,
                    CONSTRAINT "FK_ProfessionalDisabledServices_Professionals_ProfessionalId" FOREIGN KEY ("ProfessionalId") REFERENCES "Professionals" ("Id") ON DELETE CASCADE,
                    CONSTRAINT "FK_ProfessionalDisabledServices_Services_ServiceId" FOREIGN KEY ("ServiceId") REFERENCES "Services" ("Id") ON DELETE CASCADE
                );

                CREATE UNIQUE INDEX "IX_ProfessionalDisabledServices_ProfessionalId_ServiceId" ON "ProfessionalDisabledServices" ("ProfessionalId", "ServiceId");
                CREATE INDEX "IX_ProfessionalDisabledServices_ServiceId" ON "ProfessionalDisabledServices" ("ServiceId");
                """);
            return;
        }

        migrationBuilder.Sql("""
            CREATE TABLE "ProfessionalDisabledServices" (
                "Id" TEXT NOT NULL PRIMARY KEY,
                "ProfessionalId" TEXT NOT NULL,
                "ServiceId" TEXT NOT NULL,
                "CreatedAt" TEXT NOT NULL,
                "UpdatedAt" TEXT NULL,
                "IsActive" INTEGER NOT NULL,
                CONSTRAINT "FK_ProfessionalDisabledServices_Professionals_ProfessionalId" FOREIGN KEY ("ProfessionalId") REFERENCES "Professionals" ("Id") ON DELETE CASCADE,
                CONSTRAINT "FK_ProfessionalDisabledServices_Services_ServiceId" FOREIGN KEY ("ServiceId") REFERENCES "Services" ("Id") ON DELETE CASCADE
            );

            CREATE UNIQUE INDEX "IX_ProfessionalDisabledServices_ProfessionalId_ServiceId" ON "ProfessionalDisabledServices" ("ProfessionalId", "ServiceId");
            CREATE INDEX "IX_ProfessionalDisabledServices_ServiceId" ON "ProfessionalDisabledServices" ("ServiceId");
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "ProfessionalDisabledServices");
    }
}
