-- ============================================================================
-- Flow — Diagnóstico de Produção PostgreSQL
-- ============================================================================
-- Script SOMENTE LEITURA (nenhum INSERT/UPDATE/DELETE/DDL). Seguro de rodar a
-- qualquer momento contra produção, inclusive fora de uma janela de manutenção.
--
-- Uso: psql "$DATABASE_URL" -f scripts/postgres-production-diagnostics.sql
--
-- Cada bloco é independente — pode copiar/colar só a seção que interessa.
-- Ver POSTGRES_PRODUCTION_CHECKLIST.md pra contexto de quando rodar cada uma.
-- ============================================================================


-- ============================================================================
-- 1. Versão do PostgreSQL e schema ativo
-- ============================================================================
SELECT version() AS postgres_version, current_schema() AS schema_ativo, current_database() AS banco;


-- ============================================================================
-- 2. Migrations aplicadas (últimas 15, mais recente primeiro)
-- ============================================================================
SELECT "MigrationId"
FROM "__EFMigrationsHistory"
ORDER BY "MigrationId" DESC
LIMIT 15;


-- ============================================================================
-- 3. Tabelas esperadas ausentes
-- ============================================================================
-- Lista das 37 tabelas que o model do EF espera (ver SCHEMA_AUDIT_POSTGRESQL.md).
-- Qualquer linha retornada aqui é uma tabela que DEVERIA existir e não existe.
WITH tabelas_esperadas(nome) AS (
    VALUES
        ('AdminRequests'), ('AppointmentEvents'), ('Appointments'), ('AppointmentUpsellItems'),
        ('Availabilities'), ('AvailabilityPeriod'), ('BarberCommissions'), ('BarberPhotos'),
        ('BarberProfiles'), ('BarberPromotions'), ('BarberStaffMemberships'), ('BarberSubscriptions'),
        ('BookingUpsells'), ('ClientProfiles'), ('Comments'), ('Coupons'), ('DaysOff'), ('Favorites'),
        ('Likes'), ('Notifications'), ('OrderItems'), ('Orders'), ('PostPhotos'), ('Posts'), ('Products'),
        ('ProfessionalPhotos'), ('Professionals'), ('ProfessionalServiceCommissions'), ('Promotions'),
        ('Reviews'), ('ScheduleBlocks'), ('Services'), ('StoreInfos'), ('UserCoupons'), ('Users')
)
SELECT te.nome AS tabela_esperada_mas_ausente
FROM tabelas_esperadas te
LEFT JOIN information_schema.tables t ON t.table_schema = 'public' AND t.table_name = te.nome
WHERE t.table_name IS NULL;


-- ============================================================================
-- 4. Tipos de colunas críticas (deve retornar boolean/uuid/timestamp/numeric —
--    nunca integer/text pros tipos que já foram corrigidos)
-- ============================================================================
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (
    column_name = 'IsActive'
    OR column_name = 'Id'
    OR column_name LIKE '%CreatedAt'
    OR column_name LIKE '%UpdatedAt'
  )
ORDER BY table_name, column_name;

-- Colunas Id que NÃO são uuid (deve retornar 0 linhas)
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' AND column_name = 'Id' AND data_type <> 'uuid';

-- Colunas IsActive que NÃO são boolean (deve retornar 0 linhas)
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' AND column_name = 'IsActive' AND data_type <> 'boolean';


-- ============================================================================
-- 5. Tabelas sem Primary Key
-- ============================================================================
SELECT t.table_name
FROM information_schema.tables t
WHERE t.table_schema = 'public' AND t.table_type = 'BASE TABLE'
  AND t.table_name NOT IN (
    SELECT tc.table_name FROM information_schema.table_constraints tc
    WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_schema = 'public'
  )
  AND t.table_name <> '__EFMigrationsHistory';


-- ============================================================================
-- 6. FKs ausentes por tabela (contagem — comparar com a matriz de
--    SCHEMA_AUDIT_POSTGRESQL.md pra saber quantas cada tabela deveria ter)
-- ============================================================================
SELECT table_name, COUNT(*) AS quantidade_fks
FROM information_schema.table_constraints
WHERE constraint_type = 'FOREIGN KEY' AND table_schema = 'public'
GROUP BY table_name
ORDER BY table_name;


-- ============================================================================
-- 7. Índices por tabela (contagem — toda tabela deve ter pelo menos 1, o da PK)
-- ============================================================================
SELECT tablename, COUNT(*) AS quantidade_indices
FROM pg_indexes
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY tablename;


-- ============================================================================
-- 8. Contagem de registros por tabela
-- ============================================================================
SELECT
    schemaname,
    relname AS tabela,
    n_live_tup AS registros_aproximados
FROM pg_stat_user_tables
ORDER BY relname;


-- ============================================================================
-- 9. Appointments em estados potencialmente inválidos
-- ============================================================================
-- Mais de um InProgress pro mesmo profissional — deve retornar 0 linhas.
-- Se retornar algo, é o bug de double-booking (RELATORIO_CORRECAO_DOUBLE_BOOKING.md)
-- acontecendo de novo — investigar com urgência.
SELECT "ProfessionalId", COUNT(*) AS quantidade_inprogress
FROM "Appointments"
WHERE "Status" = 'InProgress' AND "ProfessionalId" IS NOT NULL
GROUP BY "ProfessionalId"
HAVING COUNT(*) > 1;

-- Appointments concluídos sem CompletedAt preenchido (inconsistência de auditoria)
SELECT COUNT(*) AS completed_sem_completed_at
FROM "Appointments"
WHERE "Status" = 'Completed' AND "CompletedAt" IS NULL;

-- Appointments marcados como pagos (IsPaid) sem PaidAt (inconsistência)
SELECT COUNT(*) AS pago_sem_paidat
FROM "Appointments"
WHERE "IsPaid" = true AND "PaidAt" IS NULL;

-- Appointments com EndsAt antes de ScheduledAt (dado corrompido)
SELECT COUNT(*) AS endsat_antes_do_scheduledat
FROM "Appointments"
WHERE "EndsAt" < "ScheduledAt";


-- ============================================================================
-- 10. Referências órfãs (FK aponta pra um Id que não existe mais)
-- ============================================================================
-- Postgres normalmente impede isso via constraint de FK, então isto só teria
-- resultado se alguma FK estiver ausente (ver Seção 6) ou tiver sido violada
-- por um caminho que bypassou o EF (import manual, etc.).
SELECT 'Appointments.BarberProfileId' AS referencia, COUNT(*) AS orfaos
FROM "Appointments" a LEFT JOIN "BarberProfiles" b ON a."BarberProfileId" = b."Id"
WHERE b."Id" IS NULL
UNION ALL
SELECT 'Appointments.ClientProfileId', COUNT(*)
FROM "Appointments" a LEFT JOIN "ClientProfiles" c ON a."ClientProfileId" = c."Id"
WHERE c."Id" IS NULL
UNION ALL
SELECT 'OrderItems.OrderId', COUNT(*)
FROM "OrderItems" oi LEFT JOIN "Orders" o ON oi."OrderId" = o."Id"
WHERE o."Id" IS NULL
UNION ALL
SELECT 'BarberCommissions.OrderId', COUNT(*)
FROM "BarberCommissions" bc LEFT JOIN "Orders" o ON bc."OrderId" = o."Id"
WHERE o."Id" IS NULL
UNION ALL
SELECT 'Professionals.BarberProfileId', COUNT(*)
FROM "Professionals" p LEFT JOIN "BarberProfiles" b ON p."BarberProfileId" = b."Id"
WHERE b."Id" IS NULL;


-- ============================================================================
-- 11. Dados sem tenant/barbearia (isolamento multi-tenant)
-- ============================================================================
-- Toda linha operacional deve ter BarberProfileId resolvível — 0 esperado em todos.
SELECT 'Services sem BarberProfile válido' AS verificacao, COUNT(*) AS quantidade
FROM "Services" s LEFT JOIN "BarberProfiles" b ON s."BarberProfileId" = b."Id"
WHERE b."Id" IS NULL
UNION ALL
SELECT 'Availabilities sem BarberProfile válido', COUNT(*)
FROM "Availabilities" a LEFT JOIN "BarberProfiles" b ON a."BarberProfileId" = b."Id"
WHERE b."Id" IS NULL
UNION ALL
SELECT 'Professionals sem BarberProfile válido', COUNT(*)
FROM "Professionals" p LEFT JOIN "BarberProfiles" b ON p."BarberProfileId" = b."Id"
WHERE b."Id" IS NULL;


-- ============================================================================
-- 12. Divergências entre pagamento e status
-- ============================================================================
-- Appointment pago mas cancelado (dinheiro cobrado de um serviço cancelado — checar manualmente)
SELECT COUNT(*) AS pago_e_cancelado
FROM "Appointments"
WHERE "IsPaid" = true AND "Status" = 'Cancelled';

-- Order marcado Paid sem PaymentMethod preenchido
SELECT COUNT(*) AS order_pago_sem_metodo
FROM "Orders"
WHERE "Status" = 'Paid' AND "PaymentMethod" IS NULL;


-- ============================================================================
-- 13. Pedidos sem itens / itens sem pedido
-- ============================================================================
SELECT COUNT(*) AS orders_sem_items
FROM "Orders" o LEFT JOIN "OrderItems" oi ON oi."OrderId" = o."Id"
WHERE oi."Id" IS NULL;

SELECT COUNT(*) AS orderitems_sem_order
FROM "OrderItems" oi LEFT JOIN "Orders" o ON oi."OrderId" = o."Id"
WHERE o."Id" IS NULL;


-- ============================================================================
-- Fim do diagnóstico.
-- ============================================================================
