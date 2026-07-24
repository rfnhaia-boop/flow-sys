using BarberShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BarberShop.Infrastructure.Migrations;

/// <summary>
/// Mesma causa raiz do FixBooleanColumnsForPostgres, só que na estrutura central do schema:
/// TODA coluna Guid (Id de toda tabela + toda chave estrangeira) foi criada com
/// type: "TEXT" — literal do SQLite aplicado ao pé da letra contra Postgres. Resultado:
/// qualquer WHERE/JOIN comparando um Id (GetByIdAsync, FKs, etc.) falha com
/// "operator does not exist: text = uuid", porque a coluna é texto de verdade no Postgres,
/// não uuid nativo.
///
/// Como colunas de chave estrangeira não podem ter tipo diferente da coluna referenciada,
/// não dá pra converter uma tabela de cada vez — a migration primeiro remove TODAS as FKs
/// (guardando a definição exata via pg_get_constraintdef, não redigitada à mão), converte
/// todas as colunas Guid pra uuid, e recria as FKs originais depois. Índices e a própria PK
/// sobrevivem à troca de tipo automaticamente (Postgres reconstrói sozinho).
///
/// Não-op no SQLite — lá a coluna já funciona (TEXT é o tipo nativo usado pra Guid no
/// provider Sqlite), então não há motivo pra arriscar tocar no schema de dev/teste.
/// </summary>
[DbContext(typeof(AppDbContext))]
[Migration("20260723200002_FixGuidColumnsForPostgres")]
public partial class FixGuidColumnsForPostgres : Migration
{
    // (Tabela, Coluna) — levantado via reflexão sobre o model atual do EF (todo Property com
    // ClrType Guid/Guid?), restrito às tabelas que realmente existem no schema (AdminRequests,
    // BarberCommissions, BarberSubscriptions, Orders, OrderItems e StoreInfos ficam de fora —
    // mesma nota do FixBooleanColumnsForPostgres, fora do escopo desta correção).
    private static readonly (string Table, string Column)[] GuidColumns =
    [
        ("AppointmentEvents", "AppointmentId"),
        ("AppointmentEvents", "Id"),
        ("AppointmentEvents", "PerformedByUserId"),
        ("Appointments", "BarberProfileId"),
        ("Appointments", "CheckedInByUserId"),
        ("Appointments", "ClientProfileId"),
        ("Appointments", "Id"),
        ("Appointments", "ProfessionalId"),
        ("Appointments", "ServiceId"),
        ("Appointments", "UserCouponId"),
        ("AppointmentUpsellItems", "AppointmentId"),
        ("AppointmentUpsellItems", "Id"),
        ("AppointmentUpsellItems", "ProductId"),
        ("AppointmentUpsellItems", "ServiceId"),
        ("Availabilities", "BarberProfileId"),
        ("Availabilities", "Id"),
        ("Availabilities", "ProfessionalId"),
        ("AvailabilityPeriod", "AvailabilityId"),
        ("AvailabilityPeriod", "Id"),
        ("BarberPhotos", "BarberProfileId"),
        ("BarberPhotos", "Id"),
        ("BarberProfiles", "Id"),
        ("BarberProfiles", "UserId"),
        ("BarberPromotions", "BarberProfileId"),
        ("BarberPromotions", "Id"),
        ("BarberPromotions", "PromotionId"),
        ("BarberStaffMemberships", "BarberProfileId"),
        ("BarberStaffMemberships", "Id"),
        ("BarberStaffMemberships", "UserId"),
        ("BookingUpsells", "BarberProfileId"),
        ("BookingUpsells", "Id"),
        ("BookingUpsells", "ProductId"),
        ("BookingUpsells", "ServiceId"),
        ("ClientProfiles", "Id"),
        ("ClientProfiles", "UserId"),
        ("Comments", "Id"),
        ("Comments", "PostId"),
        ("Comments", "UserId"),
        ("Coupons", "Id"),
        ("Coupons", "TargetBarberId"),
        ("DaysOff", "BarberProfileId"),
        ("DaysOff", "Id"),
        ("DaysOff", "ProfessionalId"),
        ("Favorites", "BarberProfileId"),
        ("Favorites", "ClientProfileId"),
        ("Favorites", "Id"),
        ("Likes", "Id"),
        ("Likes", "PostId"),
        ("Likes", "UserId"),
        ("Notifications", "Id"),
        ("Notifications", "UserId"),
        ("PostPhotos", "Id"),
        ("PostPhotos", "PostId"),
        ("Posts", "BarberProfileId"),
        ("Posts", "Id"),
        ("Products", "BarberProfileId"),
        ("Products", "Id"),
        ("ProfessionalPhotos", "Id"),
        ("ProfessionalPhotos", "ProfessionalId"),
        ("Professionals", "BarberProfileId"),
        ("Professionals", "Id"),
        ("Professionals", "UserId"),
        ("ProfessionalServiceCommissions", "Id"),
        ("ProfessionalServiceCommissions", "ProfessionalId"),
        ("ProfessionalServiceCommissions", "ServiceId"),
        ("Promotions", "Id"),
        ("Reviews", "AppointmentId"),
        ("Reviews", "BarberProfileId"),
        ("Reviews", "ClientProfileId"),
        ("Reviews", "Id"),
        ("ScheduleBlocks", "BarberProfileId"),
        ("ScheduleBlocks", "Id"),
        ("ScheduleBlocks", "ProfessionalId"),
        ("Services", "BarberProfileId"),
        ("Services", "Id"),
        ("UserCoupons", "AppointmentId"),
        ("UserCoupons", "CouponId"),
        ("UserCoupons", "Id"),
        ("UserCoupons", "UserId"),
        ("Users", "Id"),
    ];

    protected override void Up(MigrationBuilder migrationBuilder)
    {
        if (migrationBuilder.ActiveProvider != "Npgsql.EntityFrameworkCore.PostgreSQL")
            return;

        // 1. Solta TODAS as FKs do schema public, guardando a definição exata pra recriar depois.
        //    Precisa ser TODAS (não só as que tocam colunas desta lista) porque uma FK entre duas
        //    colunas Guid só pode existir se AMBOS os lados tiverem o mesmo tipo — deixar qualquer
        //    uma presa durante a conversão quebraria a consistência de tipo da constraint.
        migrationBuilder.Sql(@"
            CREATE TEMP TABLE _fk_backup (ddl TEXT);
            DO $$
            DECLARE
                r RECORD;
            BEGIN
                FOR r IN
                    SELECT conrelid::regclass::text AS tbl, conname,
                           'ALTER TABLE ' || conrelid::regclass::text || ' ADD CONSTRAINT ' ||
                           quote_ident(conname) || ' ' || pg_get_constraintdef(oid) AS recreate_ddl
                    FROM pg_constraint
                    WHERE contype = 'f' AND connamespace = 'public'::regnamespace
                LOOP
                    INSERT INTO _fk_backup(ddl) VALUES (r.recreate_ddl);
                    EXECUTE 'ALTER TABLE ' || r.tbl || ' DROP CONSTRAINT ' || quote_ident(r.conname) || ';';
                END LOOP;
            END $$;
        ");

        foreach (var (table, column) in GuidColumns)
        {
            migrationBuilder.Sql(
                $"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" TYPE uuid USING (\"{column}\"::uuid);");
        }

        // 2. Recria as FKs originais a partir do backup.
        migrationBuilder.Sql(@"
            DO $$
            DECLARE
                r RECORD;
            BEGIN
                FOR r IN SELECT ddl FROM _fk_backup LOOP
                    EXECUTE r.ddl;
                END LOOP;
            END $$;
            DROP TABLE _fk_backup;
        ");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        if (migrationBuilder.ActiveProvider != "Npgsql.EntityFrameworkCore.PostgreSQL")
            return;

        migrationBuilder.Sql(@"
            CREATE TEMP TABLE _fk_backup (ddl TEXT);
            DO $$
            DECLARE
                r RECORD;
            BEGIN
                FOR r IN
                    SELECT conrelid::regclass::text AS tbl, conname,
                           'ALTER TABLE ' || conrelid::regclass::text || ' ADD CONSTRAINT ' ||
                           quote_ident(conname) || ' ' || pg_get_constraintdef(oid) AS recreate_ddl
                    FROM pg_constraint
                    WHERE contype = 'f' AND connamespace = 'public'::regnamespace
                LOOP
                    INSERT INTO _fk_backup(ddl) VALUES (r.recreate_ddl);
                    EXECUTE 'ALTER TABLE ' || r.tbl || ' DROP CONSTRAINT ' || quote_ident(r.conname) || ';';
                END LOOP;
            END $$;
        ");

        foreach (var (table, column) in GuidColumns)
        {
            migrationBuilder.Sql(
                $"ALTER TABLE \"{table}\" ALTER COLUMN \"{column}\" TYPE text USING (\"{column}\"::text);");
        }

        migrationBuilder.Sql(@"
            DO $$
            DECLARE
                r RECORD;
            BEGIN
                FOR r IN SELECT ddl FROM _fk_backup LOOP
                    EXECUTE r.ddl;
                END LOOP;
            END $$;
            DROP TABLE _fk_backup;
        ");
    }
}
