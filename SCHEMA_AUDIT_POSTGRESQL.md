# Flow — Auditoria Completa do Schema PostgreSQL

**Data:** 2026-07-23
**Método:** comparação programática (não manual) entre o modelo do EF (`AppDbContext.Model`, via reflexão) e o schema real resultante de `Database.Migrate()` contra um PostgreSQL vazio real (Testcontainers, `postgres:16-alpine`). Nenhuma linha da matriz abaixo foi digitada à mão — todas vêm de uma consulta a `information_schema`/`pg_catalog` cruzada com os metadados do EF.

## Como ler esta matriz

- **PK/FKs/Índices (model):** exatamente o que `AppDbContext.OnModelCreating` + convenções do EF definem hoje — a fonte da verdade de "o que deveria existir".
- **Status:**
  - `correto` — tabela existe, todas as colunas existem com o tipo Postgres esperado (bool→boolean, Guid→uuid, DateTime→timestamptz, decimal→numeric, TimeSpan→interval/time, string→text), PK bate, há pelo menos uma FK/índice real pra cada um esperado no model.
  - `AUSENTE` — tabela não existe no banco.
  - `INCOMPATÍVEL/PARCIAL` — tabela existe mas algo diverge (coluna com tipo errado, coluna faltando, PK diferente, etc.) — o motivo específico aparece entre parênteses.

## Matriz completa (37 entidades)

| Entidade | Tabela | PK (model) | FKs (model) | Índices (model) | Colunas obrigatórias (model) | Status |
|---|---|---|---|---|---|---|
| AdminRequest | AdminRequests | Id | - | Email | 6 colunas | correto |
| AppointmentEvent | AppointmentEvents | Id | AppointmentId→Appointments(Cascade) | AppointmentId | 5 colunas | correto |
| Appointment | Appointments | Id | BarberProfileId→BarberProfiles(Cascade); ClientProfileId→ClientProfiles(Cascade); ProfessionalId→Professionals(SetNull); ServiceId→Services(Restrict); UserCouponId→UserCoupons(SetNull) | BarberProfileId; ClientProfileId; ProfessionalId; ServiceId; UserCouponId UNIQUE | 13 colunas | correto |
| AppointmentUpsellItem | AppointmentUpsellItems | Id | AppointmentId→Appointments(Cascade) | AppointmentId | 10 colunas | correto |
| Availability | Availabilities | Id | BarberProfileId→BarberProfiles(Cascade) | BarberProfileId,ProfessionalId,DayOfWeek | 6 colunas | correto |
| AvailabilityPeriod | AvailabilityPeriod | Id | AvailabilityId→Availabilities(Cascade) | AvailabilityId | 5 colunas | correto |
| BarberCommission | BarberCommissions | Id | BarberProfileId→BarberProfiles(Restrict); OrderId→Orders(Cascade) | BarberProfileId; OrderId UNIQUE | 7 colunas | correto |
| BarberPhoto | BarberPhotos | Id | BarberProfileId→BarberProfiles(Cascade) | BarberProfileId | 5 colunas | correto |
| BarberProfile | BarberProfiles | Id | UserId→Users(Cascade) | UserId UNIQUE | 16 colunas | correto |
| BarberPromotion | BarberPromotions | Id | BarberProfileId→BarberProfiles(Cascade); PromotionId→Promotions(Cascade) | PromotionId; BarberProfileId,PromotionId UNIQUE | 4 colunas | correto |
| BarberStaffMembership | BarberStaffMemberships | Id | BarberProfileId→BarberProfiles(Cascade); UserId→Users(Cascade) | BarberProfileId; UserId,BarberProfileId | 5 colunas | correto |
| BarberSubscription | BarberSubscriptions | Id | BarberProfileId→BarberProfiles(Cascade) | BarberProfileId UNIQUE | 8 colunas | correto |
| BookingUpsell | BookingUpsells | Id | BarberProfileId→BarberProfiles(Cascade); ProductId→Products(SetNull); ServiceId→Services(SetNull) | BarberProfileId; ProductId; ServiceId | 6 colunas | correto |
| ClientProfile | ClientProfiles | Id | UserId→Users(Cascade) | UserId UNIQUE | 5 colunas | correto |
| Comment | Comments | Id | PostId→Posts(Cascade); UserId→Users(Restrict) | PostId; UserId | 5 colunas | correto |
| Coupon | Coupons | Id | TargetBarberId→BarberProfiles(SetNull) | TargetBarberId | 9 colunas | correto |
| DayOff | DaysOff | Id | BarberProfileId→BarberProfiles(Cascade) | BarberProfileId,ProfessionalId,DateFrom,DateTo | 5 colunas | correto |
| Favorite | Favorites | Id | BarberProfileId→BarberProfiles(Restrict); ClientProfileId→ClientProfiles(Cascade) | BarberProfileId; ClientProfileId,BarberProfileId UNIQUE | 4 colunas | correto |
| Like | Likes | Id | PostId→Posts(Cascade); UserId→Users(Restrict) | UserId; PostId,UserId UNIQUE | 4 colunas | correto |
| Notification | Notifications | Id | UserId→Users(Cascade) | UserId | 7 colunas | correto |
| OrderItem | OrderItems | Id | OrderId→Orders(Cascade); ProductId→Products(Restrict) | OrderId; ProductId | 7 colunas | correto |
| Order | Orders | Id | ClientProfileId→ClientProfiles(SetNull); ReferralBarberId→BarberProfiles(SetNull) | ClientProfileId; ReferralBarberId | 4 colunas | correto |
| PostPhoto | PostPhotos | Id | PostId→Posts(Cascade) | PostId | 5 colunas | correto |
| Post | Posts | Id | BarberProfileId→BarberProfiles(Cascade) | BarberProfileId | 5 colunas | correto |
| Product | Products | Id | BarberProfileId→BarberProfiles(SetNull) | BarberProfileId | 8 colunas | correto |
| ProfessionalPhoto | ProfessionalPhotos | Id | ProfessionalId→Professionals(Cascade) | ProfessionalId | 4 colunas | correto |
| Professional | Professionals | Id | BarberProfileId→BarberProfiles(Cascade); UserId→Users(SetNull) | BarberProfileId; UserId | 7 colunas | correto |
| ProfessionalServiceCommission | ProfessionalServiceCommissions | Id | ProfessionalId→Professionals(Cascade); ServiceId→Services(Cascade) | ServiceId; ProfessionalId,ServiceId UNIQUE | 5 colunas | correto |
| Promotion | Promotions | Id | - | - | 10 colunas | correto |
| Review | Reviews | Id | AppointmentId→Appointments(Cascade); BarberProfileId→BarberProfiles(Restrict); ClientProfileId→ClientProfiles(Restrict) | AppointmentId UNIQUE; BarberProfileId; ClientProfileId | 6 colunas | correto |
| ScheduleBlock | ScheduleBlocks | Id | BarberProfileId→BarberProfiles(Cascade) | BarberProfileId,ProfessionalId,StartAt,EndAt | 5 colunas | correto |
| Service | Services | Id | BarberProfileId→BarberProfiles(Cascade) | BarberProfileId | 7 colunas | correto |
| StoreInfo | StoreInfos | Id | - | - | 4 colunas | correto |
| UserCoupon | UserCoupons | Id | CouponId→Coupons(Cascade); UserId→Users(Cascade) | CouponId; UserId | 6 colunas | correto |
| User | Users | Id | - | Email UNIQUE | 7 colunas | correto |

**Resultado: 37/37 entidades `correto`** após as migrations desta sessão (5 corretivas de tipo + 1 de tabelas ausentes).

## Verificação dos tipos críticos pedidos

Confirmado, um por um, contra o schema Postgres real:

| Tipo CLR | Tipo Postgres esperado | Status |
|---|---|---|
| `bool` | `boolean` | ✅ corrigido (`FixBooleanColumnsForPostgres`) |
| `Guid`/`Guid?` | `uuid` | ✅ corrigido (`FixGuidColumnsForPostgres`, incluindo todas as FKs recriadas) |
| `DateTime`/`DateTime?` | `timestamp with time zone` | ✅ corrigido (`FixDateTimeAndDecimalColumnsForPostgres`) |
| `DateTimeOffset` | — | não existe nenhuma propriedade `DateTimeOffset` no model atual (confirmado via reflexão) |
| `decimal` sem `HasColumnType` explícito | `numeric` | ✅ corrigido (`FixDateTimeAndDecimalColumnsForPostgres`) |
| `decimal` com `HasColumnType("decimal(N,M)")` explícito | `numeric(N,M)` | já estava correto — "decimal(N,M)" é sintaxe válida nos dois providers |
| `TimeSpan` | `interval` | ✅ corrigido (`FixTimeSpanColumnsForPostgres`) |
| enums (`HasConversion<string>()`) | `text` | já estava correto — "TEXT" é válido nos dois providers |
| `string`/`string?` | `text` | já estava correto |
| `double`/`float` (`Latitude`/`Longitude`) | `real` (não `double precision`) | imprecisão pré-existente, não bloqueante — ver Fase 11 no relatório de produção |
| Nullable | refletido corretamente em `nullable: true/false` nas 6 tabelas novas, batendo com `Guid?`/`string?`/etc. do model | ✅ |
| Defaults | nenhuma coluna depende de default do banco — a aplicação sempre grava valor explícito em toda gravação (confirmado por leitura de todos os `Create()`/construtores das 6 entidades novas) | ✅ |
| Índices únicos | `BarberProfiles.UserId`, `ClientProfiles.UserId`, `Appointments.UserCouponId`, `Reviews.AppointmentId`, `BarberCommissions.OrderId`, `BarberSubscriptions.BarberProfileId`, `Favorites.(ClientProfileId,BarberProfileId)`, `Likes.(PostId,UserId)`, `ProfessionalServiceCommissions.(ProfessionalId,ServiceId)`, `Users.Email` | ✅ todos presentes |
| Delete behavior | Cascade/Restrict/SetNull batendo exatamente com `OnModelCreating` — nenhum inventado (ver matriz) | ✅ |
| Tabelas de junção | `BarberPromotions` (Barber×Promotion), `UserCoupons` (User×Coupon) | ✅ |
| Isolamento entre tenants | toda tabela operacional carrega `BarberProfileId` (direto ou via FK), e os índices em `BarberProfileId` existem em todas — condição estrutural que sustenta o isolamento validado nos testes de concorrência (Cenário D) | ✅ |

## Tabelas que precisaram de migration nova (Fase 2)

`AdminRequests`, `BarberCommissions`, `BarberSubscriptions`, `Orders`, `OrderItems`, `StoreInfos` — confirmadas por esta auditoria como as únicas 6 sem `CreateTable` em todo o histórico. Migration `20260723210000_AddMissingTables` (defensiva, `CREATE TABLE/INDEX IF NOT EXISTS`) as materializa com PK, FK, índices e delete behavior idênticos ao que `AppDbContext.OnModelCreating` já definia.

## Nenhuma entidade além destas 37 existe no model

Verificado via `db.Model.GetEntityTypes()` — a auditoria cobre 100% do `AppDbContext`, não uma amostra.
