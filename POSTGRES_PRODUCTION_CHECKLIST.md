# Flow — Checklist de Produção PostgreSQL

**Uso:** documento operacional pra seguir passo a passo durante um deploy real. Não é teoria — cada item tem o comando/query exata pra rodar.

**Contexto:** o backend (`BarberShop.API`) usa `DATABASE_URL` (env var) pra decidir o provider — se estiver setada, usa Postgres (`options.UseNpgsql`); se não, usa SQLite local. `Database.Migrate()` roda automaticamente no startup (`Program.cs`, dentro do `using (var scope = ...)` logo após `app.Build()`) sempre que há migrations pendentes — não existe um passo manual separado de "aplicar migrations", é o próprio boot da aplicação que faz isso.

---

## 1. Pré-requisitos

- **Versão do PostgreSQL:** 16 (mesma versão usada em todos os testes desta consolidação — `postgres:16-alpine` via Testcontainers). Versões 13+ devem funcionar (nada usado aqui é específico de 16), mas só 16 foi validado de fato.
- **Variáveis de ambiente obrigatórias** (o app falha no boot se alguma faltar, exceto `DATABASE_URL` que tem fallback pra SQLite):
  - `DATABASE_URL` — connection string Postgres completa (formato `postgresql://user:pass@host:port/dbname` ou `Host=...;Database=...;Username=...;Password=...`).
  - `Jwt:Key`, `Jwt:Issuer`, `Jwt:Audience` — obrigatórias sempre, sem fallback (`RequireConfiguration` lança `InvalidOperationException` no boot se ausentes).
  - `AllowedOrigins` — obrigatória especificamente quando `ASPNETCORE_ENVIRONMENT=Production`.
  - `BootstrapAdmin:Enabled`/`Name`/`Email`/`Password` — opcionais, só usadas se ainda não existir nenhum usuário `Admin` no banco.
- **Permissões necessárias:** o usuário do `DATABASE_URL` precisa de `CREATE`/`ALTER`/`DROP` no schema `public` (as migrations criam tabelas, alteram tipos de coluna, criam/dropam constraints de FK). Não precisa de superuser.
- **Extensões:** nenhuma extensão Postgres é usada (sem `pgcrypto`, `uuid-ossp`, etc. — os Guids são sempre gerados em C#, nunca via `gen_random_uuid()` do banco).
- **Backup obrigatório:** sim, sempre, antes de qualquer deploy que inclua migration nova — ver Seção 3.

---

## 2. Verificação antes do deploy

Rode estas queries direto no Postgres de produção (read-only, seguras) antes de iniciar o deploy:

```sql
-- Versão do Postgres
SELECT version();

-- Migrations já aplicadas (as 5 últimas, pra confirmar onde o banco está)
SELECT "MigrationId" FROM "__EFMigrationsHistory" ORDER BY "MigrationId" DESC LIMIT 5;

-- Confirma se as migrations desta consolidação já chegaram
SELECT "MigrationId" FROM "__EFMigrationsHistory"
WHERE "MigrationId" IN (
  '20260723200000_FixBooleanColumnsForPostgres',
  '20260723200001_AddMissingBooleanColumns',
  '20260723200002_FixGuidColumnsForPostgres',
  '20260723200003_FixDateTimeAndDecimalColumnsForPostgres',
  '20260723200004_FixTimeSpanColumnsForPostgres',
  '20260723210000_AddMissingTables'
);
-- Se vier vazio: nenhuma das correções rodou ainda — schema provavelmente tem os
-- mesmos bugs de tipo (bool/Guid/DateTime/decimal/TimeSpan) descritos em
-- SCHEMA_AUDIT_POSTGRESQL.md. Ver script completo em scripts/postgres-production-diagnostics.sql.

-- Existência das 6 tabelas que não tinham migration até esta consolidação
SELECT table_name FROM information_schema.tables
WHERE table_schema='public' AND table_name IN
  ('AdminRequests','BarberCommissions','BarberSubscriptions','Orders','OrderItems','StoreInfos');

-- Tipo real da coluna IsActive em Users — se vier "integer", o schema ainda tem o bug
-- de tipo (bool armazenado como integer, não boolean) e as correções ainda não rodaram.
SELECT data_type FROM information_schema.columns
WHERE table_name='Users' AND column_name='IsActive';

-- Espaço em disco disponível (ajustar conforme onde o Postgres roda — Neon/Render
-- não dão acesso a df diretamente; usar o dashboard do provedor pra isso)
SELECT pg_size_pretty(pg_database_size(current_database()));
```

- **Identificar versão da aplicação:** conferir a tag/commit do deploy atual (`git log -1` no ambiente ou no painel do provedor de hosting).
- **Verificar se o commit `24045ce` (mudança pra `Database.Migrate()` real contra Postgres) já chegou ao ambiente:** `git log --oneline | grep 24045ce` no repo do ambiente, ou checar a data do deploy mais recente.
- **Verificar backup recente:** confirmar que existe um backup/snapshot de banco com no máximo algumas horas de idade antes de prosseguir (ver Seção 3).

---

## 3. Processo de backup

**Comando sugerido** (via `pg_dump`, formato custom — permite restore seletivo e é mais compacto que SQL puro):

```bash
pg_dump "$DATABASE_URL" -Fc -f "flow_backup_$(date +%Y%m%d_%H%M%S).dump"
```

- **Formato:** `-Fc` (custom, comprimido, compatível com `pg_restore --clean --if-exists` pra restore seletivo ou completo).
- **Validação do arquivo:** confirmar que o dump não está vazio/corrompido antes de prosseguir:
  ```bash
  pg_restore -l flow_backup_*.dump | head -20
  ```
  Se este comando listar o conteúdo do dump (tabelas, sequences, etc.) sem erro, o arquivo é válido.
- **Forma de restauração** (só em caso de rollback total — ver Seção 7):
  ```bash
  pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" flow_backup_*.dump
  ```
- **Local seguro de armazenamento:** fora do mesmo host/instância do banco (bucket S3/R2, ou download local temporário) — nunca só na mesma máquina/volume do Postgres. Se o provedor (Neon/Render) já faz snapshot automático, confirmar a retenção (geralmente 7 dias) e ainda assim tirar um backup manual imediatamente antes do deploy, já que o snapshot automático pode não cobrir o instante exato pré-deploy.

---

## 4. Aplicação das migrations

**Ordem:** automática — `Database.Migrate()` aplica todas as migrations pendentes na ordem cronológica dos IDs (timestamp no nome do arquivo), dentro de uma única transação por migration.

**Comando:** nenhum manual — acontece no boot do processo (`dotnet BarberShop.API.dll` ou equivalente do runtime do provedor). Só é necessário reiniciar/reimplantar o processo da aplicação.

**Comportamento esperado:**
- Se houver migrations pendentes, o processo demora alguns segundos a mais pra iniciar (aplicando-as) antes de começar a aceitar requisições.
- Se não houver migrations pendentes, o boot é imediato (só um `SELECT` no `__EFMigrationsHistory` pra confirmar).

**Logs esperados** (stdout do processo, via `ILogger`/console do runtime):
- Nenhum log específico de "migration aplicada" está configurado hoje (EF Core não loga por padrão nesse nível a menos que o `LogLevel` do `Microsoft.EntityFrameworkCore.Database.Command` esteja em `Information` ou mais verboso) — na prática, a única evidência direta é a query de verificação da Seção 2 rodada DEPOIS do boot.
- Se uma migration falhar, o processo **não sobe** — a exceção original do EF/Npgsql aparece no log de erro do processo e o container/processo encerra ou fica em crash loop, dependendo de como o supervisor de processos (systemd/PM2/plataforma) está configurado.

**Tempo aproximado:** as 6 migrations desta consolidação são majoritariamente `ALTER COLUMN TYPE` em tabelas que hoje têm poucos registros (produto ainda em fase inicial) — segundos, não minutos. Se o volume de dados crescer muito, `ALTER COLUMN TYPE` reescreve a tabela inteira no Postgres (não é uma operação O(1) de metadata) — reavaliar esse tempo antes de rodar contra uma base com centenas de milhares de linhas.

**Como identificar falha:** o processo não inicia / fica em crash loop / a query da Seção 2 continua sem as migrations novas depois do deploy.

**Quando interromper o deploy:** se o boot falhar com uma exceção de migration (`PostgresException`/`DbUpdateException` nos logs de startup), **não tentar novamente sem investigar** — cada migration desta consolidação é idempotente/defensiva (`IF NOT EXISTS`, `ActiveProvider` guard), então uma segunda tentativa não deveria piorar nada, mas o motivo da falha original (ex.: uma coluna com dado que não converte pro novo tipo — improvável dado que os testes de upgrade validaram isso, mas não impossível com dados reais fora do padrão) precisa ser identificado antes de reexecutar.

---

## 5. Consultas de verificação

```sql
-- Migrations aplicadas (lista completa)
SELECT "MigrationId" FROM "__EFMigrationsHistory" ORDER BY "MigrationId";

-- Tabelas existentes vs esperadas (lista completa das 37 entidades do model —
-- ver SCHEMA_AUDIT_POSTGRESQL.md pra lista completa)
SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name;

-- Tipos de colunas críticas (deve retornar boolean/uuid/timestamp/numeric/interval,
-- nunca integer/text pros tipos correspondentes)
SELECT table_name, column_name, data_type FROM information_schema.columns
WHERE table_schema='public' AND column_name IN ('IsActive','Id','CreatedAt')
ORDER BY table_name, column_name;

-- PKs presentes (toda tabela de negócio deve ter exatamente uma)
SELECT tc.table_name, kcu.column_name
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_schema='public'
ORDER BY tc.table_name;

-- FKs presentes
SELECT tc.table_name, kcu.column_name, ccu.table_name AS referenced_table
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema='public'
ORDER BY tc.table_name;

-- Índices presentes
SELECT tablename, indexname FROM pg_indexes WHERE schemaname='public' ORDER BY tablename;

-- Tabelas ausentes (compare contra a lista de 37 em SCHEMA_AUDIT_POSTGRESQL.md manualmente,
-- ou rode scripts/postgres-production-diagnostics.sql que já faz essa comparação)

-- Registros inválidos: mais de um InProgress por profissional (deve retornar 0 linhas)
SELECT "ProfessionalId", COUNT(*) FROM "Appointments"
WHERE "Status" = 'InProgress' AND "ProfessionalId" IS NOT NULL
GROUP BY "ProfessionalId" HAVING COUNT(*) > 1;

-- Isolamento por barbearia: todo appointment tem BarberProfileId válido (deve retornar 0)
SELECT COUNT(*) FROM "Appointments" a
LEFT JOIN "BarberProfiles" b ON a."BarberProfileId" = b."Id"
WHERE b."Id" IS NULL;

-- Integridade de Orders/OrderItems: pedido sem item, ou item sem pedido (deve retornar 0 nos dois)
SELECT COUNT(*) FROM "Orders" o LEFT JOIN "OrderItems" oi ON oi."OrderId" = o."Id" WHERE oi."Id" IS NULL;
SELECT COUNT(*) FROM "OrderItems" oi LEFT JOIN "Orders" o ON oi."OrderId" = o."Id" WHERE o."Id" IS NULL;

-- Integridade das demais tabelas novas: BarberCommission sem Order válido (deve retornar 0)
SELECT COUNT(*) FROM "BarberCommissions" bc
LEFT JOIN "Orders" o ON bc."OrderId" = o."Id" WHERE o."Id" IS NULL;
```

Todas essas consultas (e mais) estão consolidadas em `scripts/postgres-production-diagnostics.sql`, que roda tudo de uma vez e resume o resultado.

---

## 6. Smoke test pós-deploy

Sequência mínima pra validar que o sistema está operacional de ponta a ponta logo após o deploy. Fazer via `curl`/Postman contra a API real, **usando dados de teste claramente identificáveis** (ex.: e-mail `smoketest+<timestamp>@flow.internal`) pra poder limpar depois.

1. **Health check:** `GET /health` (ou endpoint equivalente) — 200 OK.
2. **Autenticação:** criar usuário de teste (`POST /auth/register`) e logar (`POST /auth/login`) — recebe token JWT válido.
3. **Criação de barbearia/tenant de teste:** `POST /barbers` (ou fluxo de onboarding) com o usuário acima.
4. **Profissional:** criar um profissional vinculado à barbearia de teste.
5. **Disponibilidade:** configurar um dia de disponibilidade pro profissional (`POST /availability` ou equivalente).
6. **Cliente:** criar/registrar um cliente de teste.
7. **Agendamento:** criar um agendamento público (`POST /appointments`) pro profissional/horário configurado.
8. **Início de atendimento:** `POST /appointments/{id}/start` — confirma que muda pra `InProgress`.
9. **Bloqueio de segundo atendimento simultâneo:** tentar iniciar um SEGUNDO agendamento pro MESMO profissional enquanto o primeiro está `InProgress` — **deve ser rejeitado com 400/409**, não 500. Esta é a prova em produção de que a correção do double-booking (`RELATORIO_CORRECAO_DOUBLE_BOOKING.md`) está de fato ativa.
10. **Walk-in:** criar um walk-in pra um profissional livre — deve funcionar.
11. **Finalização:** `POST /appointments/{id}/complete` no primeiro agendamento.
12. **Pagamento:** registrar pagamento do agendamento concluído.
13. **Leitura do histórico:** `GET /appointments` (ou equivalente) do cliente de teste — o agendamento concluído aparece.
14. **Verificação das tabelas novas:** confirmar via SQL (Seção 5) que os registros de teste caíram nas tabelas certas (`Appointments`, e se o fluxo tocar `Orders`/produtos, também lá).
15. **Exclusão dos dados de teste, quando seguro:** se o ambiente permitir hard-delete (normalmente não — o sistema é soft-delete via `IsActive`), desativar (`IsActive=false`) os registros de teste em vez de excluir fisicamente, pra não interferir com integridade referencial de outros registros que possam ter sido criados durante o teste (ex.: `AppointmentEvents` do agendamento de teste).

---

## 7. Rollback

- **Quando usar rollback de aplicação** (reverter o deploy do binário/container pra versão anterior, sem mexer no banco): se o smoke test falhar por um bug de APLICAÇÃO (não de schema) — ex.: uma regressão de lógica introduzida no mesmo deploy. As migrations desta consolidação são aditivas/corretivas de tipo, então uma versão anterior da aplicação ainda funciona contra o schema já corrigido (só não usa as tabelas novas).
- **Quando usar rollback de migration** (`Down()`): só se uma migration específica causou um problema estrutural comprovado E o `Down()` dela é seguro de rodar (todas as `Down()` desta consolidação são simétricas e defensivas — `DROP TABLE IF EXISTS`, reversão de tipo). Rodar via `dotnet ef database update <migration-anterior> --project BarberShop.Infrastructure --startup-project BarberShop.API` a partir de uma máquina com acesso à `DATABASE_URL` de produção.
- **Quando restaurar backup:** se os dados já foram corrompidos/perdidos de um jeito que nem rollback de aplicação nem de migration resolve (ex.: um `Down()` de uma migration de dados, não só schema — não é o caso desta consolidação, mas vale como critério geral). É o último recurso porque descarta qualquer escrita feita depois do backup.
- **Riscos de executar `Down()`:**
  - `FixGuidColumnsForPostgres.Down()` reverte `uuid`→`text`, o que reintroduz o bug original (`operator does not exist: text = uuid`) — só faz sentido rodar isso se a intenção for reverter TUDO até antes desta consolidação inteira, nunca isoladamente.
  - `AddMissingTables.Down()` faz `DROP TABLE` nas 6 tabelas novas — **destrutivo pra qualquer dado real que já tenha sido gravado nelas** (pedidos, comissões, assinaturas, etc.) desde o deploy. Nunca rodar sem confirmar que essas tabelas ainda estão vazias ou que a perda desses dados é aceitável.
- **Ações que não devem ser feitas:**
  - Nunca rodar `Down()` de uma migration sem antes ter um backup fresco.
  - Nunca editar manualmente o `__EFMigrationsHistory` pra "forçar" um estado — isso desalinha o que o EF acha que está aplicado do que realmente está, e o próximo deploy pode tentar reaplicar algo já aplicado (ou pular algo que não foi).
  - Nunca rodar migrations diretamente via SQL copiado do código sem passar pelo `dotnet ef`/`Database.Migrate()` — o histórico não fica registrado corretamente.
- **Procedimento em caso de migration parcialmente aplicada:** cada migration desta consolidação roda dentro de UMA transação (padrão do EF Core pra Postgres) — ou aplica tudo, ou nada (rollback automático da transação em caso de erro no meio). Uma migration "parcialmente aplicada" persistente só seria possível se a conexão caiu no meio do `COMMIT` em si (janela extremamente pequena) ou se alguém desabilitou explicitamente o wrap-em-transação. Se suspeitar disso: rodar a Seção 5 inteira pra ver exatamente que colunas/tabelas existem, comparar com o que a migration deveria ter feito, e decidir entre reaplicar (as migrations são idempotentes via `IF NOT EXISTS`/`DROP DEFAULT` antes de `ALTER`) ou restaurar backup.

---

## 8. Critérios de aprovação do deploy

O deploy só é considerado aprovado quando **todos** os itens abaixo forem verdadeiros:

- [ ] `dotnet build` de todos os 4 projetos sem erro.
- [ ] Todas as migrations pendentes aplicadas sem exceção nos logs de boot.
- [ ] Seção 5 (consultas de verificação) rodada e sem nenhuma divergência.
- [ ] Smoke test da Seção 6 completo, incluindo o item 9 (bloqueio de segundo `InProgress`) passando.
- [ ] Nenhuma exceção crítica (`LogError`) nos primeiros minutos de logs pós-deploy além do esperado.
- [ ] Concorrência: item 9 do smoke test confirma que a proteção contra double-booking está ativa em produção, não só em teste.
- [ ] Observabilidade: logs de conflito de concorrência (quando ocorrerem) aparecem como `Warning`, não `Error`, e sem vazar SQL/stack trace pro cliente da API (ver `RELATORIO_VALIDACAO_CONCORRENCIA_POSTGRESQL.md`, seção Tratamento de Exceções).

---

## Referências

- `SCHEMA_AUDIT_POSTGRESQL.md` — auditoria completa do schema, entidade por entidade.
- `RELATORIO_VALIDACAO_CONCORRENCIA_POSTGRESQL.md` — validação de concorrência real e achados originais de tipo.
- `RELATORIO_CORRECAO_DOUBLE_BOOKING.md` — a correção de negócio que este checklist protege em produção.
- `scripts/postgres-production-diagnostics.sql` — script de diagnóstico completo, somente leitura.
