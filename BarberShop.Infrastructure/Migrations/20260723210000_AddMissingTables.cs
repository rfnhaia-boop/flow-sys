using BarberShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations;

/// <summary>
/// AdminRequests, StoreInfos, Orders, OrderItems, BarberCommissions e BarberSubscriptions
/// existem no model do EF (DbSet + configuração completa em AppDbContext.OnModelCreating)
/// desde antes desta correção, mas nunca tiveram uma migration CreateTable em todo o
/// histórico do repositório — confirmado pela auditoria completa (schema real via
/// Testcontainers/Database.Migrate() comparado contra o model, entidade por entidade).
///
/// Defensiva de propósito: usa CREATE TABLE/INDEX IF NOT EXISTS em vez do MigrationBuilder
/// padrão, porque não há garantia de que algum ambiente real (dev/staging) nunca tenha sido
/// provisionado via EnsureCreated() antes da mudança pra Database.Migrate() — nesse caso essas
/// tabelas já existiriam com o schema correto, e um CreateTable comum falharia com
/// "relation already exists". IF NOT EXISTS torna a migration seguro de aplicar tanto em banco
/// novo quanto num que já tenha essas tabelas por outro caminho.
///
/// Ordem de criação respeita as dependências de FK: AdminRequests/StoreInfos (sem FK) →
/// Orders (FK opcional pra ClientProfiles/BarberProfiles, já existentes) → OrderItems (FK
/// pra Orders desta mesma migration + Products) → BarberCommissions (FK pra Orders desta
/// mesma migration + BarberProfiles) → BarberSubscriptions (FK pra BarberProfiles).
///
/// Tipos e delete behavior seguem exatamente o que já está configurado em
/// AppDbContext.OnModelCreating para essas entidades — nada foi inventado.
/// </summary>
[DbContext(typeof(AppDbContext))]
[Migration("20260723210000_AddMissingTables")]
public partial class AddMissingTables : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        if (migrationBuilder.ActiveProvider == "Npgsql.EntityFrameworkCore.PostgreSQL")
        {
            migrationBuilder.Sql(@"
                CREATE TABLE IF NOT EXISTS ""AdminRequests"" (
                    ""Id"" uuid NOT NULL PRIMARY KEY,
                    ""Name"" text NOT NULL,
                    ""Email"" text NOT NULL,
                    ""PasswordHash"" text NOT NULL,
                    ""Reason"" text NULL,
                    ""Status"" text NOT NULL,
                    ""ReviewedByUserId"" uuid NULL,
                    ""ReviewedAt"" timestamp with time zone NULL,
                    ""ReviewNote"" text NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsActive"" boolean NOT NULL
                );
                CREATE INDEX IF NOT EXISTS ""IX_AdminRequests_Email"" ON ""AdminRequests"" (""Email"");

                CREATE TABLE IF NOT EXISTS ""StoreInfos"" (
                    ""Id"" uuid NOT NULL PRIMARY KEY,
                    ""StoreName"" text NOT NULL,
                    ""Description"" text NULL,
                    ""BannerUrl"" text NULL,
                    ""PromoBannerText"" text NULL,
                    ""PromoLinkUrl"" text NULL,
                    ""ContactEmail"" text NULL,
                    ""ContactWhatsApp"" text NULL,
                    ""InstagramUrl"" text NULL,
                    ""PromoActive"" boolean NOT NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsActive"" boolean NOT NULL
                );

                CREATE TABLE IF NOT EXISTS ""Orders"" (
                    ""Id"" uuid NOT NULL PRIMARY KEY,
                    ""ClientProfileId"" uuid NULL,
                    ""ReferralBarberId"" uuid NULL,
                    ""Total"" numeric(10,2) NOT NULL,
                    ""Status"" text NOT NULL,
                    ""CustomerName"" text NULL,
                    ""CustomerEmail"" text NULL,
                    ""PaymentMethod"" text NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsActive"" boolean NOT NULL,
                    CONSTRAINT ""FK_Orders_ClientProfiles_ClientProfileId"" FOREIGN KEY (""ClientProfileId"")
                        REFERENCES ""ClientProfiles"" (""Id"") ON DELETE SET NULL,
                    CONSTRAINT ""FK_Orders_BarberProfiles_ReferralBarberId"" FOREIGN KEY (""ReferralBarberId"")
                        REFERENCES ""BarberProfiles"" (""Id"") ON DELETE SET NULL
                );
                CREATE INDEX IF NOT EXISTS ""IX_Orders_ClientProfileId"" ON ""Orders"" (""ClientProfileId"");
                CREATE INDEX IF NOT EXISTS ""IX_Orders_ReferralBarberId"" ON ""Orders"" (""ReferralBarberId"");

                CREATE TABLE IF NOT EXISTS ""OrderItems"" (
                    ""Id"" uuid NOT NULL PRIMARY KEY,
                    ""OrderId"" uuid NOT NULL,
                    ""ProductId"" uuid NOT NULL,
                    ""Quantity"" integer NOT NULL,
                    ""UnitPrice"" numeric(10,2) NOT NULL,
                    ""ProductName"" text NOT NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsActive"" boolean NOT NULL,
                    CONSTRAINT ""FK_OrderItems_Orders_OrderId"" FOREIGN KEY (""OrderId"")
                        REFERENCES ""Orders"" (""Id"") ON DELETE CASCADE,
                    CONSTRAINT ""FK_OrderItems_Products_ProductId"" FOREIGN KEY (""ProductId"")
                        REFERENCES ""Products"" (""Id"") ON DELETE RESTRICT
                );
                CREATE INDEX IF NOT EXISTS ""IX_OrderItems_OrderId"" ON ""OrderItems"" (""OrderId"");
                CREATE INDEX IF NOT EXISTS ""IX_OrderItems_ProductId"" ON ""OrderItems"" (""ProductId"");

                CREATE TABLE IF NOT EXISTS ""BarberCommissions"" (
                    ""Id"" uuid NOT NULL PRIMARY KEY,
                    ""OrderId"" uuid NOT NULL,
                    ""BarberProfileId"" uuid NOT NULL,
                    ""Percentage"" numeric(5,2) NOT NULL,
                    ""Amount"" numeric(10,2) NOT NULL,
                    ""IsPaid"" boolean NOT NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsActive"" boolean NOT NULL,
                    CONSTRAINT ""UQ_BarberCommissions_OrderId"" UNIQUE (""OrderId""),
                    CONSTRAINT ""FK_BarberCommissions_Orders_OrderId"" FOREIGN KEY (""OrderId"")
                        REFERENCES ""Orders"" (""Id"") ON DELETE CASCADE,
                    CONSTRAINT ""FK_BarberCommissions_BarberProfiles_BarberProfileId"" FOREIGN KEY (""BarberProfileId"")
                        REFERENCES ""BarberProfiles"" (""Id"") ON DELETE RESTRICT
                );
                CREATE INDEX IF NOT EXISTS ""IX_BarberCommissions_BarberProfileId"" ON ""BarberCommissions"" (""BarberProfileId"");

                CREATE TABLE IF NOT EXISTS ""BarberSubscriptions"" (
                    ""Id"" uuid NOT NULL PRIMARY KEY,
                    ""BarberProfileId"" uuid NOT NULL,
                    ""PlanName"" text NOT NULL,
                    ""MonthlyPrice"" numeric(10,2) NOT NULL,
                    ""Status"" text NOT NULL,
                    ""StartsAt"" timestamp with time zone NOT NULL,
                    ""ExpiresAt"" timestamp with time zone NOT NULL,
                    ""PaymentMethod"" text NULL,
                    ""CreatedAt"" timestamp with time zone NOT NULL,
                    ""UpdatedAt"" timestamp with time zone NULL,
                    ""IsActive"" boolean NOT NULL,
                    CONSTRAINT ""UQ_BarberSubscriptions_BarberProfileId"" UNIQUE (""BarberProfileId""),
                    CONSTRAINT ""FK_BarberSubscriptions_BarberProfiles_BarberProfileId"" FOREIGN KEY (""BarberProfileId"")
                        REFERENCES ""BarberProfiles"" (""Id"") ON DELETE CASCADE
                );
            ");
        }
        else
        {
            // SQLite (dev local): mesma defensividade via IF NOT EXISTS, tipos na convenção
            // já usada pelo resto do histórico de migrations pra esse provider.
            migrationBuilder.Sql(@"
                CREATE TABLE IF NOT EXISTS ""AdminRequests"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""Name"" TEXT NOT NULL,
                    ""Email"" TEXT NOT NULL,
                    ""PasswordHash"" TEXT NOT NULL,
                    ""Reason"" TEXT NULL,
                    ""Status"" TEXT NOT NULL,
                    ""ReviewedByUserId"" TEXT NULL,
                    ""ReviewedAt"" TEXT NULL,
                    ""ReviewNote"" TEXT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsActive"" INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS ""IX_AdminRequests_Email"" ON ""AdminRequests"" (""Email"");

                CREATE TABLE IF NOT EXISTS ""StoreInfos"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""StoreName"" TEXT NOT NULL,
                    ""Description"" TEXT NULL,
                    ""BannerUrl"" TEXT NULL,
                    ""PromoBannerText"" TEXT NULL,
                    ""PromoLinkUrl"" TEXT NULL,
                    ""ContactEmail"" TEXT NULL,
                    ""ContactWhatsApp"" TEXT NULL,
                    ""InstagramUrl"" TEXT NULL,
                    ""PromoActive"" INTEGER NOT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsActive"" INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS ""Orders"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""ClientProfileId"" TEXT NULL,
                    ""ReferralBarberId"" TEXT NULL,
                    ""Total"" TEXT NOT NULL,
                    ""Status"" TEXT NOT NULL,
                    ""CustomerName"" TEXT NULL,
                    ""CustomerEmail"" TEXT NULL,
                    ""PaymentMethod"" TEXT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsActive"" INTEGER NOT NULL,
                    CONSTRAINT ""FK_Orders_ClientProfiles_ClientProfileId"" FOREIGN KEY (""ClientProfileId"")
                        REFERENCES ""ClientProfiles"" (""Id"") ON DELETE SET NULL,
                    CONSTRAINT ""FK_Orders_BarberProfiles_ReferralBarberId"" FOREIGN KEY (""ReferralBarberId"")
                        REFERENCES ""BarberProfiles"" (""Id"") ON DELETE SET NULL
                );
                CREATE INDEX IF NOT EXISTS ""IX_Orders_ClientProfileId"" ON ""Orders"" (""ClientProfileId"");
                CREATE INDEX IF NOT EXISTS ""IX_Orders_ReferralBarberId"" ON ""Orders"" (""ReferralBarberId"");

                CREATE TABLE IF NOT EXISTS ""OrderItems"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""OrderId"" TEXT NOT NULL,
                    ""ProductId"" TEXT NOT NULL,
                    ""Quantity"" INTEGER NOT NULL,
                    ""UnitPrice"" TEXT NOT NULL,
                    ""ProductName"" TEXT NOT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsActive"" INTEGER NOT NULL,
                    CONSTRAINT ""FK_OrderItems_Orders_OrderId"" FOREIGN KEY (""OrderId"")
                        REFERENCES ""Orders"" (""Id"") ON DELETE CASCADE,
                    CONSTRAINT ""FK_OrderItems_Products_ProductId"" FOREIGN KEY (""ProductId"")
                        REFERENCES ""Products"" (""Id"") ON DELETE RESTRICT
                );
                CREATE INDEX IF NOT EXISTS ""IX_OrderItems_OrderId"" ON ""OrderItems"" (""OrderId"");
                CREATE INDEX IF NOT EXISTS ""IX_OrderItems_ProductId"" ON ""OrderItems"" (""ProductId"");

                CREATE TABLE IF NOT EXISTS ""BarberCommissions"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""OrderId"" TEXT NOT NULL,
                    ""BarberProfileId"" TEXT NOT NULL,
                    ""Percentage"" TEXT NOT NULL,
                    ""Amount"" TEXT NOT NULL,
                    ""IsPaid"" INTEGER NOT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsActive"" INTEGER NOT NULL,
                    CONSTRAINT ""UQ_BarberCommissions_OrderId"" UNIQUE (""OrderId""),
                    CONSTRAINT ""FK_BarberCommissions_Orders_OrderId"" FOREIGN KEY (""OrderId"")
                        REFERENCES ""Orders"" (""Id"") ON DELETE CASCADE,
                    CONSTRAINT ""FK_BarberCommissions_BarberProfiles_BarberProfileId"" FOREIGN KEY (""BarberProfileId"")
                        REFERENCES ""BarberProfiles"" (""Id"") ON DELETE RESTRICT
                );
                CREATE INDEX IF NOT EXISTS ""IX_BarberCommissions_BarberProfileId"" ON ""BarberCommissions"" (""BarberProfileId"");

                CREATE TABLE IF NOT EXISTS ""BarberSubscriptions"" (
                    ""Id"" TEXT NOT NULL PRIMARY KEY,
                    ""BarberProfileId"" TEXT NOT NULL,
                    ""PlanName"" TEXT NOT NULL,
                    ""MonthlyPrice"" TEXT NOT NULL,
                    ""Status"" TEXT NOT NULL,
                    ""StartsAt"" TEXT NOT NULL,
                    ""ExpiresAt"" TEXT NOT NULL,
                    ""PaymentMethod"" TEXT NULL,
                    ""CreatedAt"" TEXT NOT NULL,
                    ""UpdatedAt"" TEXT NULL,
                    ""IsActive"" INTEGER NOT NULL,
                    CONSTRAINT ""UQ_BarberSubscriptions_BarberProfileId"" UNIQUE (""BarberProfileId""),
                    CONSTRAINT ""FK_BarberSubscriptions_BarberProfiles_BarberProfileId"" FOREIGN KEY (""BarberProfileId"")
                        REFERENCES ""BarberProfiles"" (""Id"") ON DELETE CASCADE
                );
            ");
        }
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Down explícito e simétrico — dropa na ordem inversa de dependência de FK.
        // IF EXISTS pelos mesmos motivos de defensividade do Up.
        migrationBuilder.Sql(@"
            DROP TABLE IF EXISTS ""BarberSubscriptions"";
            DROP TABLE IF EXISTS ""BarberCommissions"";
            DROP TABLE IF EXISTS ""OrderItems"";
            DROP TABLE IF EXISTS ""Orders"";
            DROP TABLE IF EXISTS ""StoreInfos"";
            DROP TABLE IF EXISTS ""AdminRequests"";
        ");
    }
}
