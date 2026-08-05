using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations;

public partial class AddLoyaltyPrograms : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        if (migrationBuilder.ActiveProvider == "Npgsql.EntityFrameworkCore.PostgreSQL")
        {
            migrationBuilder.Sql("""
                CREATE TABLE "LoyaltyPlans" (
                    "Id" uuid NOT NULL PRIMARY KEY,
                    "BarberProfileId" uuid NOT NULL,
                    "Name" character varying(200) NOT NULL,
                    "Description" text NULL,
                    "MonthlyPrice" numeric(10,2) NOT NULL,
                    "CutsPerMonth" integer NULL,
                    "IsActive" boolean NOT NULL,
                    "CreatedAt" timestamp with time zone NOT NULL,
                    "UpdatedAt" timestamp with time zone NULL,
                    CONSTRAINT "FK_LoyaltyPlans_BarberProfiles_BarberProfileId" FOREIGN KEY ("BarberProfileId") REFERENCES "BarberProfiles" ("Id") ON DELETE CASCADE
                );

                CREATE TABLE "LoyaltyPlanServices" (
                    "Id" uuid NOT NULL PRIMARY KEY,
                    "LoyaltyPlanId" uuid NOT NULL,
                    "ServiceId" uuid NOT NULL,
                    "CreatedAt" timestamp with time zone NOT NULL,
                    "UpdatedAt" timestamp with time zone NULL,
                    "IsActive" boolean NOT NULL,
                    CONSTRAINT "FK_LoyaltyPlanServices_LoyaltyPlans_LoyaltyPlanId" FOREIGN KEY ("LoyaltyPlanId") REFERENCES "LoyaltyPlans" ("Id") ON DELETE CASCADE,
                    CONSTRAINT "FK_LoyaltyPlanServices_Services_ServiceId" FOREIGN KEY ("ServiceId") REFERENCES "Services" ("Id") ON DELETE CASCADE
                );

                CREATE TABLE "ClientLoyaltySubscriptions" (
                    "Id" uuid NOT NULL PRIMARY KEY,
                    "ClientProfileId" uuid NOT NULL,
                    "LoyaltyPlanId" uuid NOT NULL,
                    "BarberProfileId" uuid NOT NULL,
                    "Status" text NOT NULL,
                    "StartedAt" timestamp with time zone NULL,
                    "CurrentPeriodStart" timestamp with time zone NOT NULL,
                    "CurrentPeriodEnd" timestamp with time zone NOT NULL,
                    "CutsUsedThisPeriod" integer NOT NULL,
                    "ConfirmedByUserId" uuid NULL,
                    "ConfirmedAt" timestamp with time zone NULL,
                    "CreatedAt" timestamp with time zone NOT NULL,
                    "UpdatedAt" timestamp with time zone NULL,
                    "IsActive" boolean NOT NULL,
                    CONSTRAINT "CK_ClientLoyaltySubscriptions_Status" CHECK ("Status" IN ('PendingPayment', 'Active', 'Cancelled', 'Expired')),
                    CONSTRAINT "FK_ClientLoyaltySubscriptions_ClientProfiles_ClientProfileId" FOREIGN KEY ("ClientProfileId") REFERENCES "ClientProfiles" ("Id") ON DELETE CASCADE,
                    CONSTRAINT "FK_ClientLoyaltySubscriptions_LoyaltyPlans_LoyaltyPlanId" FOREIGN KEY ("LoyaltyPlanId") REFERENCES "LoyaltyPlans" ("Id") ON DELETE RESTRICT,
                    CONSTRAINT "FK_ClientLoyaltySubscriptions_BarberProfiles_BarberProfileId" FOREIGN KEY ("BarberProfileId") REFERENCES "BarberProfiles" ("Id") ON DELETE CASCADE
                );

                ALTER TABLE "Appointments" ADD COLUMN "ClientLoyaltySubscriptionId" uuid NULL;
                ALTER TABLE "Appointments" ADD CONSTRAINT "FK_Appointments_ClientLoyaltySubscriptions_ClientLoyaltySubscriptionId" FOREIGN KEY ("ClientLoyaltySubscriptionId") REFERENCES "ClientLoyaltySubscriptions" ("Id") ON DELETE SET NULL;

                CREATE INDEX "IX_LoyaltyPlans_BarberProfileId" ON "LoyaltyPlans" ("BarberProfileId");
                CREATE UNIQUE INDEX "IX_LoyaltyPlanServices_LoyaltyPlanId_ServiceId" ON "LoyaltyPlanServices" ("LoyaltyPlanId", "ServiceId");
                CREATE INDEX "IX_LoyaltyPlanServices_ServiceId" ON "LoyaltyPlanServices" ("ServiceId");
                CREATE INDEX "IX_ClientLoyaltySubscriptions_ClientProfileId" ON "ClientLoyaltySubscriptions" ("ClientProfileId");
                CREATE INDEX "IX_ClientLoyaltySubscriptions_LoyaltyPlanId" ON "ClientLoyaltySubscriptions" ("LoyaltyPlanId");
                CREATE INDEX "IX_ClientLoyaltySubscriptions_BarberProfileId" ON "ClientLoyaltySubscriptions" ("BarberProfileId");
                CREATE INDEX "IX_Appointments_ClientLoyaltySubscriptionId" ON "Appointments" ("ClientLoyaltySubscriptionId");
                """);
            return;
        }

        migrationBuilder.Sql("""
            CREATE TABLE "LoyaltyPlans" (
                "Id" TEXT NOT NULL PRIMARY KEY,
                "BarberProfileId" TEXT NOT NULL,
                "Name" TEXT NOT NULL,
                "Description" TEXT NULL,
                "MonthlyPrice" decimal(10,2) NOT NULL,
                "CutsPerMonth" INTEGER NULL,
                "IsActive" INTEGER NOT NULL,
                "CreatedAt" TEXT NOT NULL,
                "UpdatedAt" TEXT NULL,
                CONSTRAINT "FK_LoyaltyPlans_BarberProfiles_BarberProfileId" FOREIGN KEY ("BarberProfileId") REFERENCES "BarberProfiles" ("Id") ON DELETE CASCADE
            );

            CREATE TABLE "LoyaltyPlanServices" (
                "Id" TEXT NOT NULL PRIMARY KEY,
                "LoyaltyPlanId" TEXT NOT NULL,
                "ServiceId" TEXT NOT NULL,
                "CreatedAt" TEXT NOT NULL,
                "UpdatedAt" TEXT NULL,
                "IsActive" INTEGER NOT NULL,
                CONSTRAINT "FK_LoyaltyPlanServices_LoyaltyPlans_LoyaltyPlanId" FOREIGN KEY ("LoyaltyPlanId") REFERENCES "LoyaltyPlans" ("Id") ON DELETE CASCADE,
                CONSTRAINT "FK_LoyaltyPlanServices_Services_ServiceId" FOREIGN KEY ("ServiceId") REFERENCES "Services" ("Id") ON DELETE CASCADE
            );

            CREATE TABLE "ClientLoyaltySubscriptions" (
                "Id" TEXT NOT NULL PRIMARY KEY,
                "ClientProfileId" TEXT NOT NULL,
                "LoyaltyPlanId" TEXT NOT NULL,
                "BarberProfileId" TEXT NOT NULL,
                "Status" TEXT NOT NULL,
                "StartedAt" TEXT NULL,
                "CurrentPeriodStart" TEXT NOT NULL,
                "CurrentPeriodEnd" TEXT NOT NULL,
                "CutsUsedThisPeriod" INTEGER NOT NULL,
                "ConfirmedByUserId" TEXT NULL,
                "ConfirmedAt" TEXT NULL,
                "CreatedAt" TEXT NOT NULL,
                "UpdatedAt" TEXT NULL,
                "IsActive" INTEGER NOT NULL,
                CONSTRAINT "CK_ClientLoyaltySubscriptions_Status" CHECK ("Status" IN ('PendingPayment', 'Active', 'Cancelled', 'Expired')),
                CONSTRAINT "FK_ClientLoyaltySubscriptions_ClientProfiles_ClientProfileId" FOREIGN KEY ("ClientProfileId") REFERENCES "ClientProfiles" ("Id") ON DELETE CASCADE,
                CONSTRAINT "FK_ClientLoyaltySubscriptions_LoyaltyPlans_LoyaltyPlanId" FOREIGN KEY ("LoyaltyPlanId") REFERENCES "LoyaltyPlans" ("Id") ON DELETE RESTRICT,
                CONSTRAINT "FK_ClientLoyaltySubscriptions_BarberProfiles_BarberProfileId" FOREIGN KEY ("BarberProfileId") REFERENCES "BarberProfiles" ("Id") ON DELETE CASCADE
            );

            ALTER TABLE "Appointments" ADD COLUMN "ClientLoyaltySubscriptionId" TEXT NULL REFERENCES "ClientLoyaltySubscriptions" ("Id") ON DELETE SET NULL;

            CREATE INDEX "IX_LoyaltyPlans_BarberProfileId" ON "LoyaltyPlans" ("BarberProfileId");
            CREATE UNIQUE INDEX "IX_LoyaltyPlanServices_LoyaltyPlanId_ServiceId" ON "LoyaltyPlanServices" ("LoyaltyPlanId", "ServiceId");
            CREATE INDEX "IX_LoyaltyPlanServices_ServiceId" ON "LoyaltyPlanServices" ("ServiceId");
            CREATE INDEX "IX_ClientLoyaltySubscriptions_ClientProfileId" ON "ClientLoyaltySubscriptions" ("ClientProfileId");
            CREATE INDEX "IX_ClientLoyaltySubscriptions_LoyaltyPlanId" ON "ClientLoyaltySubscriptions" ("LoyaltyPlanId");
            CREATE INDEX "IX_ClientLoyaltySubscriptions_BarberProfileId" ON "ClientLoyaltySubscriptions" ("BarberProfileId");
            CREATE INDEX "IX_Appointments_ClientLoyaltySubscriptionId" ON "Appointments" ("ClientLoyaltySubscriptionId");
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""ALTER TABLE "Appointments" DROP COLUMN "ClientLoyaltySubscriptionId";""");
        migrationBuilder.DropTable(name: "ClientLoyaltySubscriptions");
        migrationBuilder.DropTable(name: "LoyaltyPlanServices");
        migrationBuilder.DropTable(name: "LoyaltyPlans");
    }
}
