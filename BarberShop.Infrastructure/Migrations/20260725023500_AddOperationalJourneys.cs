using BarberShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20260725023500_AddOperationalJourneys")]
public partial class AddOperationalJourneys : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        if (migrationBuilder.ActiveProvider == "Npgsql.EntityFrameworkCore.PostgreSQL")
        {
            migrationBuilder.Sql("""
                CREATE TABLE "OperationalJourneys" (
                    "Id" uuid NOT NULL PRIMARY KEY,
                    "BarberProfileId" uuid NOT NULL,
                    "Status" text NOT NULL,
                    "OpenedAt" timestamp with time zone NOT NULL,
                    "OpenedByUserId" uuid NOT NULL,
                    "OpeningCashAmount" numeric(10,2) NOT NULL,
                    "OpeningNotes" text NULL,
                    "ClosedAt" timestamp with time zone NULL,
                    "ClosedByUserId" uuid NULL,
                    "ExpectedCashAmount" numeric(10,2) NULL,
                    "CountedCashAmount" numeric(10,2) NULL,
                    "CashDifference" numeric(10,2) NULL,
                    "ClosingNotes" text NULL,
                    "ClosingJustification" text NULL,
                    "CreatedAt" timestamp with time zone NOT NULL,
                    "UpdatedAt" timestamp with time zone NULL,
                    "IsActive" boolean NOT NULL,
                    CONSTRAINT "CK_OperationalJourneys_OpeningCashAmount_NonNegative" CHECK ("OpeningCashAmount" >= 0),
                    CONSTRAINT "CK_OperationalJourneys_Status" CHECK ("Status" IN ('Active', 'Ended')),
                    CONSTRAINT "FK_OperationalJourneys_BarberProfiles_BarberProfileId" FOREIGN KEY ("BarberProfileId") REFERENCES "BarberProfiles" ("Id") ON DELETE RESTRICT,
                    CONSTRAINT "FK_OperationalJourneys_Users_OpenedByUserId" FOREIGN KEY ("OpenedByUserId") REFERENCES "Users" ("Id") ON DELETE RESTRICT,
                    CONSTRAINT "FK_OperationalJourneys_Users_ClosedByUserId" FOREIGN KEY ("ClosedByUserId") REFERENCES "Users" ("Id") ON DELETE RESTRICT
                );

                CREATE TABLE "OperationalCashMovements" (
                    "Id" uuid NOT NULL PRIMARY KEY,
                    "OperationalJourneyId" uuid NOT NULL,
                    "Type" text NOT NULL,
                    "Amount" numeric(10,2) NOT NULL,
                    "Description" character varying(500) NOT NULL,
                    "CreatedByUserId" uuid NOT NULL,
                    "CreatedAt" timestamp with time zone NOT NULL,
                    "UpdatedAt" timestamp with time zone NULL,
                    "IsActive" boolean NOT NULL,
                    CONSTRAINT "CK_OperationalCashMovements_Amount_Positive" CHECK ("Amount" > 0),
                    CONSTRAINT "CK_OperationalCashMovements_Type" CHECK ("Type" IN ('Entry', 'Withdrawal')),
                    CONSTRAINT "FK_OperationalCashMovements_OperationalJourneys_OperationalJourneyId" FOREIGN KEY ("OperationalJourneyId") REFERENCES "OperationalJourneys" ("Id") ON DELETE CASCADE,
                    CONSTRAINT "FK_OperationalCashMovements_Users_CreatedByUserId" FOREIGN KEY ("CreatedByUserId") REFERENCES "Users" ("Id") ON DELETE RESTRICT
                );

                CREATE INDEX "IX_OperationalJourneys_BarberProfileId_Status" ON "OperationalJourneys" ("BarberProfileId", "Status");
                CREATE INDEX "IX_OperationalJourneys_OpenedByUserId" ON "OperationalJourneys" ("OpenedByUserId");
                CREATE INDEX "IX_OperationalJourneys_ClosedByUserId" ON "OperationalJourneys" ("ClosedByUserId");
                CREATE UNIQUE INDEX "UX_OperationalJourneys_OneActivePerBarberProfile" ON "OperationalJourneys" ("BarberProfileId") WHERE "Status" = 'Active';
                CREATE INDEX "IX_OperationalCashMovements_OperationalJourneyId_CreatedAt" ON "OperationalCashMovements" ("OperationalJourneyId", "CreatedAt");
                CREATE INDEX "IX_OperationalCashMovements_CreatedByUserId" ON "OperationalCashMovements" ("CreatedByUserId");
                """);
            return;
        }

        migrationBuilder.Sql("""
            CREATE TABLE "OperationalJourneys" (
                "Id" TEXT NOT NULL PRIMARY KEY,
                "BarberProfileId" TEXT NOT NULL,
                "Status" TEXT NOT NULL,
                "OpenedAt" TEXT NOT NULL,
                "OpenedByUserId" TEXT NOT NULL,
                "OpeningCashAmount" decimal(10,2) NOT NULL,
                "OpeningNotes" TEXT NULL,
                "ClosedAt" TEXT NULL,
                "ClosedByUserId" TEXT NULL,
                "ExpectedCashAmount" decimal(10,2) NULL,
                "CountedCashAmount" decimal(10,2) NULL,
                "CashDifference" decimal(10,2) NULL,
                "ClosingNotes" TEXT NULL,
                "ClosingJustification" TEXT NULL,
                "CreatedAt" TEXT NOT NULL,
                "UpdatedAt" TEXT NULL,
                "IsActive" INTEGER NOT NULL,
                CONSTRAINT "CK_OperationalJourneys_OpeningCashAmount_NonNegative" CHECK ("OpeningCashAmount" >= 0),
                CONSTRAINT "CK_OperationalJourneys_Status" CHECK ("Status" IN ('Active', 'Ended')),
                CONSTRAINT "FK_OperationalJourneys_BarberProfiles_BarberProfileId" FOREIGN KEY ("BarberProfileId") REFERENCES "BarberProfiles" ("Id") ON DELETE RESTRICT,
                CONSTRAINT "FK_OperationalJourneys_Users_OpenedByUserId" FOREIGN KEY ("OpenedByUserId") REFERENCES "Users" ("Id") ON DELETE RESTRICT,
                CONSTRAINT "FK_OperationalJourneys_Users_ClosedByUserId" FOREIGN KEY ("ClosedByUserId") REFERENCES "Users" ("Id") ON DELETE RESTRICT
            );

            CREATE TABLE "OperationalCashMovements" (
                "Id" TEXT NOT NULL PRIMARY KEY,
                "OperationalJourneyId" TEXT NOT NULL,
                "Type" TEXT NOT NULL,
                "Amount" decimal(10,2) NOT NULL,
                "Description" TEXT NOT NULL,
                "CreatedByUserId" TEXT NOT NULL,
                "CreatedAt" TEXT NOT NULL,
                "UpdatedAt" TEXT NULL,
                "IsActive" INTEGER NOT NULL,
                CONSTRAINT "CK_OperationalCashMovements_Amount_Positive" CHECK ("Amount" > 0),
                CONSTRAINT "CK_OperationalCashMovements_Type" CHECK ("Type" IN ('Entry', 'Withdrawal')),
                CONSTRAINT "FK_OperationalCashMovements_OperationalJourneys_OperationalJourneyId" FOREIGN KEY ("OperationalJourneyId") REFERENCES "OperationalJourneys" ("Id") ON DELETE CASCADE,
                CONSTRAINT "FK_OperationalCashMovements_Users_CreatedByUserId" FOREIGN KEY ("CreatedByUserId") REFERENCES "Users" ("Id") ON DELETE RESTRICT
            );

            CREATE INDEX "IX_OperationalJourneys_BarberProfileId_Status" ON "OperationalJourneys" ("BarberProfileId", "Status");
            CREATE INDEX "IX_OperationalJourneys_OpenedByUserId" ON "OperationalJourneys" ("OpenedByUserId");
            CREATE INDEX "IX_OperationalJourneys_ClosedByUserId" ON "OperationalJourneys" ("ClosedByUserId");
            CREATE UNIQUE INDEX "UX_OperationalJourneys_OneActivePerBarberProfile" ON "OperationalJourneys" ("BarberProfileId") WHERE "Status" = 'Active';
            CREATE INDEX "IX_OperationalCashMovements_OperationalJourneyId_CreatedAt" ON "OperationalCashMovements" ("OperationalJourneyId", "CreatedAt");
            CREATE INDEX "IX_OperationalCashMovements_CreatedByUserId" ON "OperationalCashMovements" ("CreatedByUserId");
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "OperationalCashMovements");
        migrationBuilder.DropTable(name: "OperationalJourneys");
    }
}
