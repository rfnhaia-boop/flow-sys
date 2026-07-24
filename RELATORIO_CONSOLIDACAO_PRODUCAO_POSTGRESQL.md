# Flow — Consolidação de Produção do Backend PostgreSQL

**Data:** 2026-07-23
**Ponto de partida:** commit `4f20b5c` (validação de concorrência real em Postgres, com o achado inicial de 6 tabelas nunca criadas e o schema com tipos quebrados — bool/Guid/DateTime/decimal/TimeSpan armazenados como texto/integer real no Postgres).

## 1. Resumo executivo

O backend do Flow **nunca tinha rodado `Database.Migrate()` contra um Postgres real** até a validação de concorrência anterior a esta missão — todos os testes automatizados sempre usaram SQLite com `EnsureCreated()`, que monta o schema direto do model atual e mascarava completamente o problema. Ao rodar as migrations reais pela primeira vez, descobrimos que **todo o histórico de migrations foi gerado com SQLite como provider de design-time**, embutindo literais de tipo do SQLite (`type: "TEXT"`, `type: "INTEGER"`) que, aplicados ao pé da letra contra Postgres, produziram um schema estruturalmente incompatível: toda coluna `bool` virou `integer` real, toda coluna `Guid` (inclusive toda chave primária e estrangeira do sistema) virou `text` real, toda coluna `DateTime`/`decimal`/`TimeSpan` sem `HasColumnType` explícito também virou `text`. Além disso, 6 entidades do model nunca tiveram nenhuma migration `CreateTable`.

Esta missão fechou essa lacuna de ponta a ponta: auditou o schema inteiro de forma programática (não amostral), corrigiu as 6 tabelas ausentes com uma migration defensiva, validou banco vazio e upgrade de banco existente contra Postgres real, produziu checklist e script de diagnóstico operacionais, tratou a migration morta, reproduziu um SQLSTATE de conflito real do Postgres (não simulado), e deixou um smoke test de produção cobrindo o caminho crítico completo.

## 2. Risco inicial

**Antes desta missão:** o backend tinha 0% de cobertura de teste contra Postgres real fora da validação de concorrência imediatamente anterior. O schema Postgres, se `Database.Migrate()` já tivesse rodado contra um ambiente real (ver commit `24045ce`, que ligou produção a rodar migrations reais ~2h antes do início de todo este trabalho), estaria com:
- Toda coluna booleana de todas as ~40 tabelas como `integer`.
- Toda chave primária e estrangeira do sistema inteiro como `text` em vez de `uuid` — qualquer `WHERE`/`JOIN` por Id quebrado.
- Toda coluna de data/hora e boa parte das decimais como `text`.
- 6 tabelas completamente ausentes (`AdminRequests`, `BarberCommissions`, `BarberSubscriptions`, `Orders`, `OrderItems`, `StoreInfos`).

Isso classificava como **P0**: praticamente qualquer operação de leitura por Id do sistema inteiro estaria quebrada em produção.

## 3. Alterações realizadas

### 3.1 Auditoria (Fase 1)
Comparação programática entre `AppDbContext.Model` (via reflexão) e o schema real de um Postgres vazio pós-`Database.Migrate()` (Testcontainers), entidade por entidade — 37 entidades no total, cobrindo PK, FK, índices, colunas obrigatórias e tipo Postgres resultante. Documentado em `SCHEMA_AUDIT_POSTGRESQL.md`.

### 3.2 Tabelas ausentes (Fase 2)
Migration `20260723210000_AddMissingTables` — `CREATE TABLE/INDEX IF NOT EXISTS` (defensiva, porque não há garantia de que algum ambiente real não tenha sido provisionado via `EnsureCreated()` antes da mudança pra `Database.Migrate()`) pras 6 tabelas ausentes, com PK/FK/índices/delete behavior idênticos ao que `AppDbContext.OnModelCreating` já definia. Roda tanto em Postgres quanto SQLite.

### 3.3 Validação de banco vazio (Fase 3)
`PostgresSchemaValidationTests.cs` — teste permanente que sobe Postgres vazio, roda só `Database.Migrate()`, e confirma pra TODA entidade do model que a tabela existe com os tipos corretos; falha nomeando exatamente tabela/coluna se algo divergir no futuro. Segundo teste faz roundtrip real (insert+FK+read) nas 6 tabelas que estavam ausentes.

### 3.4 Validação de upgrade (Fase 4)
`PostgresMigrationUpgradeTests.cs` — 4 cenários contra Postgres real: (1) migrar até o baseline pré-correção e depois aplicar o resto; (2) migrar até o final, rollback até o baseline, reaplicar; (3) dados gravados no schema antigo continuam acessíveis após a correção; (4) valores de todos os tipos críticos (Guid, bool, DateTime, decimal, TimeSpan) preservados exatamente através da migração.

### 3.5 Checklist e diagnóstico (Fases 5-6)
`POSTGRES_PRODUCTION_CHECKLIST.md` (pré-requisitos, verificação pré-deploy, backup, aplicação de migrations, consultas de verificação, smoke test de 15 passos, rollback, critérios de aprovação) e `scripts/postgres-production-diagnostics.sql` (script somente leitura, verificado rodando de ponta a ponta contra Postgres real).

### 3.6 Migration morta (Fase 7)
Investigação formal confirmou que `AddPaymentMethods` nunca é reconhecida por `GetMigrations()` (faltam os atributos `[Migration]`/`[DbContext]`). **Não foi removida** — `Program.cs` referencia o ID dessa migration literalmente numa rotina de stitching de histórico legado pra SQLite. Marcada como deprecada com um comentário grande explicando o motivo.

### 3.7 SQLSTATE real (Fase 8)
`PostgresSerializationConflictTests.cs` — reproduz SQLSTATE 40001 (serialization_failure) **genuíno** do Postgres via write-skew clássico entre duas transações Serializable controladas passo a passo (determinístico, não depende de timing). Confirma que `IsConcurrencyConflict` reconhece a exceção real, inclusive atravessando `DbUpdateException` aninhada em 2 níveis, e que não há falso positivo.

### 3.8 Observabilidade (Fase 9)
Logs de `HandleTransactionFailureAsync` (os 7 pontos de transação do `AppointmentService`) passaram a carregar campos estruturados: `AppointmentId`, `BarberProfileId`, `ProfessionalId`, `SqlState`, confirmação de rollback. Novo `IUnitOfWork.GetSqlState(Exception)` extrai o SQLSTATE mantendo a Application layer agnóstica de provider. Nível de log inalterado (Warning pra conflito esperado, Error pra falha inesperada).

### 3.9 Smoke test (Fase 10)
`PostgresProductionSmokeTests.cs` — 3 testes cobrindo o caminho feliz de produção completo (tenant → profissional → disponibilidade → cliente → agendamento → confirmação → check-in → início → bloqueio de segundo InProgress → walk-in → finalização → pagamento → histórico → Order/OrderItem reais), cancelamento permitido/proibido, NoShow, reatribuição de profissional, isolamento entre barbearias.

### 3.10 Latitude/Longitude (Fase 11)
`BarberProfiles.Latitude`/`Longitude` estão como Postgres `real` (single precision, ~7 dígitos significativos) em vez de `double precision`. Avaliado e **não alterado**: para coordenadas de localização de barbearia (mapa, distância aproximada), `real` já dá precisão de metros — mais que suficiente pro caso de uso. Nenhum dado existente em risco, nenhuma alteração de comportamento observável. Registrado como **P3** (ver Seção 20).

## 4. Migrations criadas

| Migration | Propósito |
|---|---|
| `20260723200000_FixBooleanColumnsForPostgres` | ~40 colunas `bool` de `integer`→`boolean` |
| `20260723200001_AddMissingBooleanColumns` | Colunas nunca criadas em `BarberProfiles`/`Appointments` |
| `20260723200002_FixGuidColumnsForPostgres` | Toda coluna Guid (Id+FK) de `text`→`uuid` |
| `20260723200003_FixDateTimeAndDecimalColumnsForPostgres` | DateTime/decimal de `text`→`timestamptz`/`numeric` |
| `20260723200004_FixTimeSpanColumnsForPostgres` | `AvailabilityPeriod.StartTime/EndTime` de `text`→`interval` |
| `20260723210000_AddMissingTables` | 6 tabelas nunca criadas (esta missão) |

Todas com `Up`/`Down` simétricos, guardadas por `ActiveProvider` (não-op em SQLite exceto a última, que roda nos dois com tipos nativos por provider).

## 5. Migrations removidas ou mantidas

**Nenhuma removida.** `20260603000000_AddPaymentMethods` foi mantida e marcada como deprecada (comentário explicando por que não é reconhecida pelo EF e por que não foi apagada — ver Seção 3.6).

## 6. Schema final

**37/37 entidades do `AppDbContext` corretas** — tabela existe, PK bate, toda FK/índice esperado existe, todo tipo de coluna bate com o tipo Postgres nativo esperado pro tipo CLR da propriedade. Confirmado programaticamente (não por amostragem) em `SCHEMA_AUDIT_POSTGRESQL.md` e reforçado como teste permanente em `PostgresSchemaValidationTests`.

## 7. Tabelas adicionadas

`AdminRequests`, `BarberCommissions`, `BarberSubscriptions`, `Orders`, `OrderItems`, `StoreInfos` — todas com PK, FK, índices e delete behavior idênticos ao já configurado em `AppDbContext.OnModelCreating`, nada inventado.

## 8. Testes adicionados

| Arquivo | Testes | Fase |
|---|---|---|
| `PostgresSchemaValidationTests.cs` | 2 | 3 |
| `PostgresMigrationUpgradeTests.cs` | 4 | 4 |
| `PostgresSerializationConflictTests.cs` | 4 | 8 |
| `PostgresProductionSmokeTests.cs` | 3 | 10 |
| **Total desta missão** | **13** | |

(Além dos 8 testes de double-booking e 4 de concorrência real já adicionados nas duas entregas imediatamente anteriores, todos ainda presentes e passando.)

## 9. Quantidade total de testes

**114/114 aprovados** (0 falhas, 0 ignorados) — até onde a soma é rastreável nesta sessão: 92 pré-existentes antes da correção de double-booking + 8 (double-booking) + 4 (concorrência real) + 13 (esta missão de consolidação) − ajustes de contagem de testes já existentes no meio do caminho = 114 no `dotnet test` final.

## 10. Resultado do build

`dotnet build` dos 4 projetos do backend (Domain, Application, Infrastructure, API) — **0 erros**, 1 warning pré-existente e não relacionado (`Coupon.IsActive` ocultando `BaseEntity.IsActive`).

## 11. Resultado do banco vazio

✅ Postgres vazio → `Database.Migrate()` → todas as migrations aplicadas sem erro → 37/37 tabelas presentes com tipos corretos → seed mínimo funciona → operações reais (insert+FK+read) nas 6 tabelas antes ausentes funcionam. (`PostgresSchemaValidationTests`)

## 12. Resultado de upgrade

✅ Banco migrado até o baseline pré-correção, com dados reais gravados no schema antigo (bool/Guid/DateTime/decimal/TimeSpan no formato quebrado) → aplicação das 6 migrations corretivas → dados preservados e corretos via EF, incluindo FK Guid legível e valores exatos de cada tipo crítico. (`PostgresMigrationUpgradeTests`, Cenários 1, 3, 4)

## 13. Resultado de rollback/reaplicação

✅ Migrar até o final → rollback até o baseline (confirmado que as tabelas novas realmente somem) → reaplicar até o final → schema íntegro, seed funciona normalmente depois. (`PostgresMigrationUpgradeTests`, Cenário 2)

## 14. Resultado do SQLSTATE

✅ SQLSTATE 40001 (serialization_failure) reproduzido de verdade contra Postgres real via write-skew determinístico (não simulado, não dependente de timing) — `IsConcurrencyConflict` reconhece a exceção real, inclusive atravessando `DbUpdateException` aninhada; sem falso positivo pra exceções não relacionadas. (`PostgresSerializationConflictTests`)

**Limitação honesta:** a combinação exata "SQLSTATE 40001 genuíno disparado de dentro de uma chamada real ao `AppointmentService`, capturado e logado por `HandleTransactionFailureAsync`" não foi exercitada end-to-end — porque a proteção lógica (`HasActiveAttendanceAsync`, checada antes da escrita) já rejeita a segunda operação antes dela alcançar esse nível de conflito, o que é o comportamento correto e desejado (provado pelos 4 cenários de concorrência real da entrega anterior). A tradução do SQLSTATE em si (`IsConcurrencyConflict`) está provada com exceção real; só a costura completa através do método privado `HandleTransactionFailureAsync` fica coberta por leitura de código + testes que exercitam o mesmo padrão de log com o caminho lógico. Ver Seção 20 (P2).

## 15. Smoke tests

✅ 3 testes cobrindo o caminho feliz de produção completo, cancelamento permitido/proibido, NoShow, reatribuição de profissional, isolamento entre barbearias — todos contra Postgres real, incluindo uso genuíno de `Order`/`OrderItem` (tabelas que só existiam quebradas até esta consolidação). (`PostgresProductionSmokeTests`)

## 16. Documentação criada

- `SCHEMA_AUDIT_POSTGRESQL.md` — auditoria completa, entidade por entidade.
- `POSTGRES_PRODUCTION_CHECKLIST.md` — checklist operacional de deploy.
- Este relatório (`RELATORIO_CONSOLIDACAO_PRODUCAO_POSTGRESQL.md`).

(Mais os dois relatórios das entregas imediatamente anteriores: `RELATORIO_CORRECAO_DOUBLE_BOOKING.md` e `RELATORIO_VALIDACAO_CONCORRENCIA_POSTGRESQL.md`.)

## 17. Scripts criados

`scripts/postgres-production-diagnostics.sql` — somente leitura, verificado rodando de ponta a ponta contra Postgres real sem erro de sintaxe/referência.

## 18. Commits

Todos isolados por responsabilidade, nenhum misturando frontend:

| Commit | Mensagem |
|---|---|
| `313ed00` | test: audit PostgreSQL schema completeness |
| `c7a6134` | fix: add missing PostgreSQL tables |
| `3ea85a1` | test: validate empty PostgreSQL database matches EF model |
| `09c7fca` | test: validate PostgreSQL migration upgrades |
| `6d0df55` | docs: add PostgreSQL production checklist |
| `e408aa9` | chore: add PostgreSQL diagnostic script |
| `5d0d7ec` | docs: mark dead AddPaymentMethods migration as deprecated |
| `d4027b5` | test: cover PostgreSQL concurrency SQLSTATE |
| `f9c5098` | refactor: structure concurrency failure logs with identifiers |
| `428d234` | test: add PostgreSQL production smoke flow |

## 19. Arquivos alterados

**Criados:** `SCHEMA_AUDIT_POSTGRESQL.md`, `POSTGRES_PRODUCTION_CHECKLIST.md`, `scripts/postgres-production-diagnostics.sql`, `BarberShop.Infrastructure/Migrations/20260723210000_AddMissingTables.cs`, `BarberShop.Tests/PostgresSchemaValidationTests.cs`, `BarberShop.Tests/PostgresMigrationUpgradeTests.cs`, `BarberShop.Tests/PostgresSerializationConflictTests.cs`, `BarberShop.Tests/PostgresProductionSmokeTests.cs`, este relatório.

**Alterados:** `BarberShop.Application/Interfaces/IUnitOfWork.cs`, `BarberShop.Application/Services/AppointmentService.cs`, `BarberShop.Infrastructure/Data/UnitOfWork.cs`, `BarberShop.Infrastructure/Migrations/20260603000000_AddPaymentMethods.cs` (só comentário de depreciação).

**Preservados intactos, não tocados:** `barbershop-frontend/src/components/appointments/AppointmentRow.tsx`, `barbershop-frontend/src/pages/barber/CuponsPage.tsx`, `barbershop-frontend/src/pages/professional/MinhaAreaPage.tsx` — modificados por um processo externo durante esta sessão; confirmado via `git status` antes e depois de cada lote que nenhum deles entrou em nenhum dos meus commits.

## 20. Riscos restantes

- **P0 (operacional, não de código):** se o commit `24045ce` (que ligou produção a rodar `Database.Migrate()` real contra Postgres) já foi deployado antes desta consolidação, o banco de produção real provavelmente está com o schema quebrado descrito na Seção 2. **Ação necessária: aplicar estas migrations em produção o quanto antes, seguindo `POSTGRES_PRODUCTION_CHECKLIST.md`.** Este risco não pode ser fechado a partir do código — só confirmando o estado real do ambiente.
- **P1:** nenhum identificado nesta consolidação que não tenha migration/teste associado.
- **P2:** a costura completa "SQLSTATE genuíno → `HandleTransactionFailureAsync` → log Warning → rollback → `InvalidOperationException` amigável" não tem um teste end-to-end através do `AppointmentService` real (ver Seção 14) — a tradução em si (`IsConcurrencyConflict`) está provada com exceção real, e o caminho lógico equivalente está coberto; falta só unir os dois num teste. `AddPaymentMethods` mantida no repositório (deprecada, não removida) — zero risco funcional, só ruído histórico documentado.
- **P3:** `BarberProfiles.Latitude`/`Longitude` como `real` em vez de `double precision` — precisão de metros, suficiente pro caso de uso atual, não bloqueante, documentado (Seção 3.10).

## 21. Veredito final

**PRONTO PARA PRODUÇÃO COM RESSALVAS.**

Todo risco de código (schema incompatível, tabelas ausentes, tratamento de conflito) foi fechado com migration e/ou teste automatizado contra Postgres real — nenhum P0/P1 de código permanece sem plano de ação. A única ressalva que impede um "pronto para produção" sem qualificação é operacional e fora do alcance deste trabalho: **confirmar se produção já rodou migrations contra o schema quebrado e, se sim, aplicar a correção seguindo o checklist antes de qualquer outro deploy.**
