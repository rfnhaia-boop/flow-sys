using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations
{
    // DEPRECADA — NÃO REMOVER, NÃO REATIVAR.
    //
    // Este arquivo nunca teve os atributos [DbContext]/[Migration] que o EF Core exige pra
    // reconhecer uma classe como migration válida. Confirmado formalmente: nunca aparece em
    // db.Database.GetMigrations(), nunca consta em __EFMigrationsHistory, nunca foi aplicada —
    // nem em SQLite nem em Postgres, em nenhum ambiente. É invisível pro Database.Migrate().
    //
    // As 4 colunas que ela tentava criar (AcceptsPix, AcceptsCard, AcceptsCash, PixKey em
    // BarberProfiles) foram recriadas corretamente pela migration
    // 20260723200001_AddMissingBooleanColumns.cs, que É reconhecida pelo EF.
    //
    // Por que não foi deletada: BarberShop.API/Program.cs (linhas ~213-223) referencia o ID
    // "20260603000000_AddPaymentMethods" LITERALMENTE, como parte de uma rotina de migração de
    // histórico legado pra bancos SQLite que começaram num baseline antigo (20260709224948).
    // Apagar este arquivo não quebraria esse código (ele só insere uma string em
    // __EFMigrationsHistory, não referencia a classe), mas mantê-lo aqui evita qualquer confusão
    // futura sobre por que aquele ID aparece em Program.cs sem uma migration correspondente no
    // histórico "ativo". Ver RELATORIO_CONSOLIDACAO_PRODUCAO_POSTGRESQL.md, Fase 7.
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
