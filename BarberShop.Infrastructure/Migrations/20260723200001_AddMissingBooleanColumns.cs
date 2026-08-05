using BarberShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations;

/// <summary>
/// BarberProfiles.AcceptsCard/AcceptsCash/AcceptsPix/CommissionPercent/PixKey/StoreEnabled e
/// Appointments.IsPaid/PaidAt existem no modelo do EF mas nunca foram de fato criadas por
/// nenhuma migration: AddPaymentMethods (que deveria criar Accepts*) não tem os atributos
/// [Migration]/[DbContext] que o EF exige pra reconhecê-la como migration válida, então é
/// ignorada silenciosamente; as demais nunca tiveram migration nenhuma tentando criá-las.
/// Achado ao rodar as migrations reais contra Postgres pela primeira vez (Testcontainers) —
/// essas colunas bloqueavam até o seed mais básico (BarberProfile/Appointment), então a
/// correção teve que entrar aqui apesar de não ser sobre double-booking. Fora daqui, há mais
/// gaps do mesmo tipo em tabelas que este trabalho nunca toca (ver relatório de entrega).
/// Sem `type:` explícito de propósito — cada provider (SQLite em dev, Postgres em produção)
/// usa seu próprio tipo nativo por convenção, exatamente o que faltou nas migrations antigas
/// (ver FixBooleanColumnsForPostgres) e causou o mesmo tipo de problema uma vez.
/// </summary>
[DbContext(typeof(AppDbContext))]
[Migration("20260723200001_AddMissingBooleanColumns")]
public partial class AddMissingBooleanColumns : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<bool>(name: "AcceptsCard", table: "BarberProfiles", nullable: false, defaultValue: true);
        migrationBuilder.AddColumn<bool>(name: "AcceptsCash", table: "BarberProfiles", nullable: false, defaultValue: true);
        migrationBuilder.AddColumn<bool>(name: "AcceptsPix", table: "BarberProfiles", nullable: false, defaultValue: true);
        migrationBuilder.AddColumn<bool>(name: "StoreEnabled", table: "BarberProfiles", nullable: false, defaultValue: false);
        migrationBuilder.AddColumn<decimal>(name: "CommissionPercent", table: "BarberProfiles", nullable: false, defaultValue: 10m);
        migrationBuilder.AddColumn<string>(name: "PixKey", table: "BarberProfiles", nullable: true);

        // Appointments.IsPaid/PaidAt: só no Postgres. No SQLite elas já existem nesse ponto —
        // a migration seguinte na cadeia original (AddBookingUpsellAndCoupon) faz um
        // AddForeignKey em "Appointments", e SQLite não suporta adicionar FK numa tabela
        // existente: o gerador de SQL do EF faz o rebuild-de-tabela clássico (cria
        // "ef_temp_Appointments", copia os dados, dropa a antiga, renomeia), e esse rebuild usa
        // o modelo ATUAL do EF como forma da tabela nova — que já inclui IsPaid/PaidAt como
        // propriedades reais de Appointment, mesmo sem nenhuma migration "oficial" as tendo
        // criado ainda. Resultado: no SQLite essas colunas já nascem de graça bem antes de
        // chegar aqui; tentar recriá-las dá "duplicate column name". Confirmado rodando
        // `dotnet ef migrations script` e inspecionando o CREATE TABLE "ef_temp_Appointments"
        // gerado por AddBookingUpsellAndCoupon.
        if (migrationBuilder.ActiveProvider == "Npgsql.EntityFrameworkCore.PostgreSQL")
        {
            migrationBuilder.AddColumn<bool>(name: "IsPaid", table: "Appointments", nullable: false, defaultValue: false);
            migrationBuilder.AddColumn<DateTime>(name: "PaidAt", table: "Appointments", nullable: true);
        }
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "AcceptsCard", table: "BarberProfiles");
        migrationBuilder.DropColumn(name: "AcceptsCash", table: "BarberProfiles");
        migrationBuilder.DropColumn(name: "AcceptsPix", table: "BarberProfiles");
        migrationBuilder.DropColumn(name: "StoreEnabled", table: "BarberProfiles");
        migrationBuilder.DropColumn(name: "CommissionPercent", table: "BarberProfiles");
        migrationBuilder.DropColumn(name: "PixKey", table: "BarberProfiles");

        if (migrationBuilder.ActiveProvider == "Npgsql.EntityFrameworkCore.PostgreSQL")
        {
            migrationBuilder.DropColumn(name: "IsPaid", table: "Appointments");
            migrationBuilder.DropColumn(name: "PaidAt", table: "Appointments");
        }
    }
}
