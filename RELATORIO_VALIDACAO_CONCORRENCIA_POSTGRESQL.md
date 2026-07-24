# Flow — Validação Real de Concorrência com PostgreSQL

**Data:** 2026-07-23

## Implementação

**Infraestrutura utilizada:** Testcontainers.NET (`Testcontainers.PostgreSql` 3.10.0) com imagem `postgres:16-alpine`, controlado via Docker Desktop local. Cada classe de teste de concorrência compartilha UM container Postgres real (caro demais pra recriar por teste), mas cada operação concorrente dentro de um teste usa sua PRÓPRIA instância de `AppDbContext` — nunca a mesma conexão/contexto entre duas operações que precisam correr em paralelo.

**Forma de inicialização do PostgreSQL:** `PostgreSqlBuilder().WithImage("postgres:16-alpine")...Build()` + `StartAsync()` dentro de `IAsyncLifetime.InitializeAsync()` de uma fixture compartilhada (`ICollectionFixture`).

**Forma de aplicação das migrations:** `AppDbContext.Database.MigrateAsync()` — as migrations REAIS do projeto (`MigrationsAssembly("BarberShop.Infrastructure")`), não `EnsureCreated()`. Isso é o que expôs os problemas de schema descritos abaixo, que `EnsureCreated()` (usado até então nos testes SQLite) sempre mascarou.

### Arquivos criados
- `BarberShop.Tests/PostgresConcurrencyFixture.cs` — fixture do container + `NewContext()` pra abrir DbContexts independentes.
- `BarberShop.Tests/AppointmentPostgresConcurrencyTests.cs` — os 4 cenários obrigatórios (A-D), com `Barrier(2)` sincronizando o início das operações concorrentes.
- `BarberShop.Infrastructure/Migrations/20260723200000_FixBooleanColumnsForPostgres.cs`
- `BarberShop.Infrastructure/Migrations/20260723200001_AddMissingBooleanColumns.cs`
- `BarberShop.Infrastructure/Migrations/20260723200002_FixGuidColumnsForPostgres.cs`
- `BarberShop.Infrastructure/Migrations/20260723200003_FixDateTimeAndDecimalColumnsForPostgres.cs`
- `BarberShop.Infrastructure/Migrations/20260723200004_FixTimeSpanColumnsForPostgres.cs`

### Arquivos alterados
- `BarberShop.Application/Interfaces/IUnitOfWork.cs` — adicionado `bool IsConcurrencyConflict(Exception ex)`.
- `BarberShop.Infrastructure/Data/UnitOfWork.cs` — implementação usando `Npgsql.PostgresException.SqlState`.
- `BarberShop.Application/Services/AppointmentService.cs` — injeção de `ILogger<AppointmentService>`; os 7 `catch (Exception)` genéricos (nas transações de `CreateAsync`, `CreateWalkInAsync`, `ProfessionalCreateWalkInAsync`, `AssignProfessionalAsync`, `RescheduleAsync`, `StartAsync`, `ProfessionalStartAsync`) substituídos por `HandleTransactionFailureAsync`, que loga diferenciado (warning se for conflito de serialização/deadlock real, error caso contrário) antes do rollback.
- `BarberShop.Tests/TestFixture.cs` — `BuildService` passa a fornecer `NullLogger<AppointmentService>.Instance`.
- `BarberShop.Application/BarberShop.Application.csproj` — adicionado `Microsoft.Extensions.Logging.Abstractions`.
- `BarberShop.Tests/BarberShop.Tests.csproj` — adicionado `Testcontainers.PostgreSql`.

## ⚠️ Achado fora do escopo original — schema das migrations nunca tinha rodado contra Postgres real

A missão original (validar concorrência) esbarrou num problema estrutural muito maior antes de qualquer teste de concorrência conseguir rodar: **as migrations do projeto foram sempre geradas/aplicadas usando SQLite como provider de design-time**, e literais específicos do SQLite (`type: "TEXT"`, `type: "INTEGER"`) foram embutidos nas migrations e aplicados ao pé da letra quando a MESMA migrations assembly passou a rodar contra Postgres em produção (mudança feita ~1h antes desta missão, commit `24045ce infra: use migrations for PostgreSQL schema creation`).

Isso nunca tinha sido detectado porque: (a) os testes automatizados sempre usaram SQLite com `EnsureCreated()` (que ignora as migrations e monta o schema direto do model atual), e (b) esta foi a primeira vez que alguém rodou `Database.Migrate()` — o método que o `Program.cs` realmente usa em produção — contra um Postgres de verdade.

**Consultei você a cada novo problema encontrado** (checkpoint de git, tipo bool→integer, tabelas nunca criadas, colunas nunca criadas, tipo Guid→text) e seguí a decisão de corrigir cada um via migration nova, sem tocar nas migrations antigas nem misturar com o double-booking. Resumo do que foi corrigido nesta sessão, tudo com guarda `ActiveProvider != Npgsql` (não-op total no SQLite):

| Migration | O que corrige | Escopo |
|---|---|---|
| `FixBooleanColumnsForPostgres` | ~40 colunas `bool` criadas como `INTEGER` real no Postgres → convertidas pra `boolean` | Todas as tabelas existentes |
| `AddMissingBooleanColumns` | `BarberProfiles.AcceptsCard/AcceptsCash/AcceptsPix/StoreEnabled/CommissionPercent/PixKey` e `Appointments.IsPaid/PaidAt` nunca tinham sido criadas (uma migration sem os atributos `[Migration]`/`[DbContext]` era ignorada silenciosamente; outras nunca tiveram migration nenhuma) | Só as colunas que bloqueavam o seed básico usado pelos testes |
| `FixGuidColumnsForPostgres` | **Toda coluna Guid (Id + FK) do schema** criada como `TEXT` real → convertida pra `uuid`. Precisou soltar e recriar todas as FKs do schema (via `pg_get_constraintdef`, não redigitadas à mão) porque uma FK exige tipo igual dos dois lados | Todas as tabelas existentes |
| `FixDateTimeAndDecimalColumnsForPostgres` | Colunas `DateTime`/`decimal` sem `HasColumnType` explícito, criadas como `TEXT` real → convertidas pra `timestamp with time zone`/`numeric` | Todas as tabelas existentes |
| `FixTimeSpanColumnsForPostgres` | `AvailabilityPeriod.StartTime/EndTime` criadas como `TEXT` → convertidas pra `interval` | Só essa tabela |

**Explicitamente NÃO corrigido (fora do escopo desta missão):** `AdminRequests`, `BarberCommissions`, `BarberSubscriptions`, `Orders`, `OrderItems` e `StoreInfos` existem no modelo do EF mas **nunca tiveram nenhuma migration `CreateTable`** em todo o histórico do repositório — nenhuma delas é tocada por `AppointmentService`/double-booking, então ficaram de fora de propósito. Ver seção "Riscos restantes".

## Concorrência

Todos os 4 cenários usam `Barrier(2)` pra sincronizar o início das chamadas e `AppDbContext`/`AppointmentService` **independentes** por operação, contra o **mesmo** container Postgres.

### Cenário A — Dois inícios simultâneos
- **Disparado:** `StartAsync(apt1)` e `StartAsync(apt2)` (mesmo profissional, agendamentos `Confirmed` distintos) simultaneamente.
- **Esperado:** exatamente 1 sucesso, 1 bloqueado, nenhum dado parcial.
- **Observado:** ✅ exatamente 1 sucesso; o outro lançou `InvalidOperationException` (não uma exceção técnica bruta); estado final no banco confirma só 1 `InProgress` pro profissional, e o outro appointment permanece em estado válido (`Confirmed` ou `InProgress`).

### Cenário B — Dois walk-ins simultâneos
- **Disparado:** `CreateWalkInAsync` duas vezes, mesmo profissional, simultaneamente.
- **Esperado:** só um walk-in ocupa o profissional.
- **Observado:** ✅ 1 sucesso, 1 `InvalidOperationException`; banco confirma exatamente 1 `InProgress` pro profissional — sem duplicação nem gravação parcial.

### Cenário C — Atendimento ativo atrasado, sob carga concorrente
- **Disparado:** com um `InProgress` pré-existente (agendado 3h atrás, já fora da janela original), `StartAsync` de outro agendamento E `CreateWalkInAsync` do mesmo profissional simultaneamente.
- **Esperado:** as duas tentativas de ocupação imediata bloqueadas pelo status ativo, independente da janela original expirada.
- **Observado:** ✅ as duas falharam com `InvalidOperationException`; banco confirma que continua existindo só 1 `InProgress` (o atrasado original) e o outro agendamento não mudou de status.

### Cenário D — Isolamento entre barbearias sob carga
- **Disparado:** Barbearia A com profissional ocupado (`InProgress` atrasado) e Barbearia B com profissional livre — `CreateWalkInAsync` disparado nas duas simultaneamente.
- **Esperado:** A bloqueada, B não afetada por A.
- **Observado:** ✅ A bloqueada, B teve sucesso; banco confirma 1 `InProgress` em cada tenant, sem vazamento entre eles mesmo com as duas operações batendo no mesmo instante.

## Tratamento de exceções

- **Exceção real produzida pelo PostgreSQL:** nenhum dos 4 cenários chegou a produzir uma falha de serialização/deadlock genuína do Postgres (`PostgresException` com SQLSTATE `40001`/`40P01`) — porque a checagem de `HasActiveAttendanceAsync`/`HasScheduledConflictAsync` já rejeita a segunda operação de forma determinística *antes* da gravação, dentro da mesma transação Serializable. Isso é o comportamento esperado da correção original: o lock lógico evita que a disputa chegue a ponto de o Postgres precisar abortar uma transação por conflito de serialização.
- **SQLSTATE observado:** nenhum nos 4 cenários (ver limitação abaixo).
- **Tradução pra erro de domínio:** implementada e revisada em `HandleTransactionFailureAsync` — quando `IsConcurrencyConflict(ex)` é verdadeiro (via `PostgresException.SqlState` em `40001`/`40P01`, descendo por `InnerException` pra atravessar `DbUpdateException`), loga `LogWarning`; qualquer outra exceção loga `LogError`; em ambos os casos, rollback da transação e uma `InvalidOperationException` com mensagem amigável é lançada — nunca a exceção técnica bruta.
- **Confirmação de rollback:** confirmada indiretamente em todos os 4 cenários — o estado final do banco nunca mostra dado parcial (ex.: um walk-in criado mas sem status correto), o que só é possível se o rollback estiver funcionando.

## Resultado

- **Testes:** 101/101 aprovados (97 pré-existentes incluindo os 8 da correção original de double-booking + 4 novos de concorrência real em Postgres), 0 falhas, 0 ignorados.
- **Build:** `dotnet build` dos 4 projetos do backend — 0 erros, 0 avisos.
- **Migrations em banco vazio:** confirmado — todo teste de concorrência sobe um container Postgres **vazio** e roda `Database.Migrate()` do zero até a última migration antes de qualquer seed.
- **Rollback e reaplicação:** confirmado — `Migrate()` até o fim, `Migrate()` de volta pra antes das 5 migrations desta correção, `Migrate()` de novo até o fim, sem erro.

## Riscos restantes

- **P0 — Schema de produção provavelmente já está quebrado.** O commit `24045ce` (rodado ~1h antes desta missão) mudou produção pra criar o schema via `Database.Migrate()` contra Postgres real. Se isso já foi deployado, TODAS as tabelas afetadas pelos bugs desta seção (praticamente o schema inteiro — bool, Guid/FK, DateTime, decimal, TimeSpan) estariam com colunas de tipo incompatível, e qualquer INSERT/UPDATE/query por Id falharia exatamente como reproduzido aqui. **Ação recomendada: aplicar as 5 migrations desta correção em produção assim que possível, ou confirmar que produção ainda não rodou `Migrate()` contra o banco real.**
- **P1 — 6 tabelas nunca tiveram migration nenhuma:** `AdminRequests`, `BarberCommissions`, `BarberSubscriptions`, `Orders`, `OrderItems`, `StoreInfos`. Qualquer fluxo que dependa delas (aprovação de admin, comissão de barbeiro, assinatura, pedidos da loja) vai falhar com "relation does not exist" assim que alguém rodar `Migrate()` num banco novo. Fora do escopo desta correção (nenhuma é tocada pelo double-booking); recomendo tratar como item separado e prioritário.
- **P1 — Concorrência real do Postgres (SSI) não foi exercitada de fato.** Os 4 cenários provam que o *lock lógico* da aplicação (checagem dentro da transação) impede a corrida antes dela virar um conflito de banco — o que é o comportamento correto e desejado. Mas isso significa que o caminho de código que trata `PostgresException`/SQLSTATE `40001`/`40P01` (`HandleTransactionFailureAsync` + `IsConcurrencyConflict`) nunca foi exercitado por um teste automatizado real, só por leitura de código. Recomendo, como item futuro, um teste que force artificialmente duas transações a chegarem no INSERT/UPDATE final ao mesmo tempo (ex.: via `pg_sleep` dentro de uma queiry de teste) pra confirmar que o SQLSTATE é capturado e traduzido corretamente na prática.
- **P2 — Migration `AddPaymentMethods` está morta.** Falta `[Migration]`/`[DbContext]`, então o EF a ignora silenciosamente (nenhum erro, nenhum aviso). Isso escondeu o problema das colunas `Accepts*` por tempo indeterminado. Recomendo deletar esse arquivo morto (as colunas que ele tentava criar já foram recriadas corretamente em `AddMissingBooleanColumns`) pra não confundir quem ler o histórico de migrations depois.
- **P2 — `BarberProfiles.Latitude/Longitude` estão como Postgres `real` (float simples) em vez de `double precision`.** Não quebra nada (Npgsql lê normalmente), é só uma imprecisão pré-existente sem relação com esta correção — mencionado pra registro, não corrigido.

## Veredito

**CONCORRÊNCIA VALIDADA EM POSTGRESQL** — os 4 cenários obrigatórios rodaram com requisições genuinamente concorrentes (contextos/transações independentes, sincronizadas por `Barrier`) contra um PostgreSQL real via Testcontainers, com as migrations reais do projeto, e o comportamento observado bate com o esperado em todos os casos, incluindo estado final verificado diretamente no banco. A ressalva registrada como P1 (SQLSTATE de serialização nunca observado na prática) não invalida o veredito — ela documenta que a *primeira linha de defesa* (lock lógico) está funcionando bem o suficiente pra nunca precisar da segunda (Postgres SSI), o que é o resultado desejável, mas deixa esse caminho de código sem cobertura automatizada direta.

## Commit

**Hash:** `4f20b5c83d42793d687200a28a01ee59f7fb6d3b`
**Mensagem:** `test: validate operational concurrency on PostgreSQL`

**Arquivos alterados (14):**
- `BarberShop.Application/BarberShop.Application.csproj`
- `BarberShop.Application/Interfaces/IUnitOfWork.cs`
- `BarberShop.Application/Services/AppointmentService.cs`
- `BarberShop.Infrastructure/Data/UnitOfWork.cs`
- `BarberShop.Infrastructure/Migrations/20260723200000_FixBooleanColumnsForPostgres.cs` (novo)
- `BarberShop.Infrastructure/Migrations/20260723200001_AddMissingBooleanColumns.cs` (novo)
- `BarberShop.Infrastructure/Migrations/20260723200002_FixGuidColumnsForPostgres.cs` (novo)
- `BarberShop.Infrastructure/Migrations/20260723200003_FixDateTimeAndDecimalColumnsForPostgres.cs` (novo)
- `BarberShop.Infrastructure/Migrations/20260723200004_FixTimeSpanColumnsForPostgres.cs` (novo)
- `BarberShop.Tests/AppointmentPostgresConcurrencyTests.cs` (novo)
- `BarberShop.Tests/BarberShop.Tests.csproj`
- `BarberShop.Tests/PostgresConcurrencyFixture.cs` (novo)
- `BarberShop.Tests/TestFixture.cs`
- `RELATORIO_VALIDACAO_CONCORRENCIA_POSTGRESQL.md` (novo)

**Testes executados:** 101/101 aprovados (97 pré-existentes + 4 novos de concorrência real em Postgres).
**Resultado final:** commit isolado, sem misturar com os 2 arquivos de frontend que apareceram modificados no working tree por outro processo durante esta sessão (não tocados, não commitados por mim).
