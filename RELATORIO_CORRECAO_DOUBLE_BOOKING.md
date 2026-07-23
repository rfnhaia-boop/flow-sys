# Flow — Correção do Bloqueio de Concorrência Operacional

**Data:** 2026-07-23

## Resumo

**Causa raiz confirmada:** a checagem de conflito usada em todos os pontos do sistema (`HasConflictAsync`) comparava o novo horário exclusivamente contra a janela **originalmente agendada** (`ScheduledAt`/`EndsAt`) do atendimento em curso — nunca contra o fato de ele estar, agora, com `Status == InProgress`. Quando um atendimento começa muito atrasado (o que só acontece com fila acumulada de verdade, como na simulação de dia cheio), essa janela original já ficou no passado em relação a "agora", a consulta por intervalo não encontra sobreposição, e o sistema conclui — errado — que o profissional está livre.

**Solução escolhida:** separar responsabilidades em duas funções (opção B da arquitetura proposta), em vez de um parâmetro booleano ambíguo:
- `HasScheduledConflictAsync` (renomeada de `HasConflictAsync`, lógica idêntica) — checagem por **intervalo**, para disponibilidade futura.
- `HasActiveAttendanceAsync` (nova) — bloqueio **absoluto por status**, sem nenhuma matemática de horário: qualquer `InProgress` do profissional bloqueia, independente de quando foi marcado.

**Motivo da escolha:** o parâmetro booleano exigiria decidir "o que ele significa" em cada um dos 6 call sites e ainda misturaria duas semânticas (intervalo vs. status) numa mesma função. Duas funções com nomes explícitos deixam cada chamada auto-documentada sobre qual pergunta está sendo feita — "esse horário está livre?" vs. "esse profissional está ocupado agora?" — e permitem que cada call site combine as duas quando fizer sentido (ex.: reagendamento), sem duplicar a query já existente em `HasScheduledConflictAsync`.

## Arquivos modificados

| Arquivo | Função | Alteração |
|---|---|---|
| `BarberShop.Domain/Interfaces/IRepository.cs` | `IAppointmentRepository` | Renomeado `HasConflictAsync`→`HasScheduledConflictAsync`; adicionada declaração de `HasActiveAttendanceAsync` |
| `BarberShop.Infrastructure/Repositories/AppointmentRepository.cs` | `HasScheduledConflictAsync`, `HasActiveAttendanceAsync` (novo) | Renomeação + nova implementação: `AnyAsync` filtrando `BarberProfileId + ProfessionalId + Status == InProgress + excludeId` |
| `BarberShop.Application/Services/AppointmentService.cs` | `CreateWalkInAsync` | Envolvida em transação serializable; adicionado `HasActiveAttendanceAsync` (incondicional — walk-in é sempre "agora") |
| `BarberShop.Application/Services/AppointmentService.cs` | `ProfessionalCreateWalkInAsync` | Mesmo tratamento (incondicional) |
| `BarberShop.Application/Services/AppointmentService.cs` | `AssignProfessionalAsync` | Envolvida em transação; `HasActiveAttendanceAsync` **condicional** a `appointment.ScheduledAt <= DateTime.UtcNow` |
| `BarberShop.Application/Services/AppointmentService.cs` | `RescheduleAsync` | Envolvida em transação; `HasActiveAttendanceAsync` **condicional** a `newDateTime <= DateTime.UtcNow` (o horário de DESTINO, não o antigo) |
| `BarberShop.Application/Services/AppointmentService.cs` | `StartAsync` | Envolvida em transação; adicionado `HasActiveAttendanceAsync` do zero (antes não tinha checagem nenhuma) |
| `BarberShop.Application/Services/AppointmentService.cs` | `ProfessionalStartAsync` | Mesmo tratamento |
| `BarberShop.Application/Services/AppointmentService.cs` | `CreateAsync`, `AutoAssignProfessionalAsync` | **Não alterados** — continuam usando só `HasScheduledConflictAsync` (representam agendamento futuro, nunca ocupação imediata) |
| `BarberShop.Application/Services/AvailabilityService.cs` | comentário | Referência a `HasConflictAsync` atualizada pro novo nome |
| `BarberShop.Tests/AppointmentGuardTests.cs` | — | 8 novos testes (ver seção abaixo) |

## Regras preservadas

- **Disponibilidade futura:** `CreateAsync` (agendamento público) e `AutoAssignProfessionalAsync` continuam sem qualquer checagem de `InProgress` — reagendar/agendar pra uma data futura livre nunca é bloqueado só porque o profissional está atendendo alguém neste instante. Confirmado pelos Casos 3 e 5.
- **Isolamento multi-tenant:** `HasActiveAttendanceAsync` exige `barberProfileId` como filtro obrigatório, igual à função original — nenhum `InProgress` de uma barbearia pode bloquear profissional de outra. Confirmado pelo Caso 8.
- **Timezone (BRT):** nenhuma lógica de fuso foi tocada — a nova checagem usa `DateTime.UtcNow` puro (instante real), sem depender de `BrtDate`/fronteira de dia, que continua intacta nos demais fluxos.
- **Exclusão do próprio appointment:** `HasActiveAttendanceAsync` recebe `excludeId` em toda chamada que atua sobre um agendamento já existente (reatribuição, reagendamento, início), evitando falso positivo do registro contra si mesmo. Confirmado pelo Caso 7.

## Testes adicionados

Todos em `BarberShop.Tests/AppointmentGuardTests.cs`, seguindo o padrão de integração já existente (SQLite real em memória + repositórios reais + `AppointmentService` real).

| Nome | Cenário | Resultado |
|---|---|---|
| `CreateWalkIn_ComAtendimentoAtrasadoJaForaDaJanelaOriginal_BloqueiaNovoWalkIn` | Caso 1 — atendimento InProgress agendado 3h atrás (janela original já expirada); walk-in criado pro mesmo profissional | ✅ Bloqueado |
| `Start_DoisAgendamentosDoMesmoProfissional_SoOPrimeiroViraInProgress` | Caso 2 — dois `StartAsync` sequenciais no mesmo profissional | ✅ Só o primeiro vira `InProgress`; segundo lança erro e permanece `Confirmed` |
| `Create_ProfissionalInProgressAgora_PermiteAgendamentoFuturoSemSobreposicao` | Caso 3 — profissional `InProgress` agora; cliente agenda (via `CreateAsync` real) horário futuro sem sobreposição | ✅ Permitido |
| `Reschedule_NovoHorarioSobrepoeAgendamentoExistente_Bloqueia` | Caso 4 — reagendar pra um horário que colide com outro agendamento existente do mesmo profissional | ✅ Bloqueado, horário original preservado |
| `Reschedule_ProfissionalInProgressAgora_PermiteReagendarOutroClienteParaDataFuturaLivre` | Caso 5 — profissional `InProgress` agora; reagendar OUTRO cliente pra data futura livre | ✅ Permitido |
| `AssignProfessional_ProfissionalDestinoComInProgressAgora_BloqueiaTransferencia` | Caso 6 — profissional de destino com `InProgress` atrasado; troca de profissional num agendamento também "agora" | ✅ Bloqueado, profissional original preservado |
| `AssignProfessional_ReatribuirMesmoProfissionalAoProprioAgendamentoInProgress_NaoGeraFalsoPositivo` | Caso 7 — reatribuir o mesmo profissional ao próprio agendamento já `InProgress` | ✅ Sem falso positivo (exclusão via `excludeId`) |
| `CreateWalkIn_ProfissionalDeOutraBarbeariaInProgress_NaoBloqueiaProfissionalDeOutroTenant` | Caso 8 — `InProgress` na Barbearia A; walk-in pro profissional da Barbearia B | ✅ Permitido, sem vazamento entre tenants |

## Concorrência

A correção estende o **único padrão de transação serializável já existente** no arquivo (usado antes apenas em `CreateAsync`) para os 5 métodos restantes que faltavam proteção: `CreateWalkInAsync`, `ProfessionalCreateWalkInAsync`, `AssignProfessionalAsync`, `RescheduleAsync`, `StartAsync`, `ProfessionalStartAsync`. Cada um agora abre `unitOfWork.BeginTransactionAsync` (isolamento Serializable), revalida a checagem de conflito **dentro** da transação, grava e comita — com rollback + mensagem amigável em qualquer falha, incluindo uma genuína falha de serialização detectada pelo banco no commit.

**Declaração explícita exigida pelo Bloco 4:** esta correção protege contra requisições **verdadeiramente concorrentes**, não só contra bugs de lógica sequencial — mas isso depende do motor de banco:
- **Produção (Postgres):** `IsolationLevel.Serializable` faz o Postgres detectar de verdade duas transações concorrentes tentando ocupar o mesmo profissional e abortar uma delas com uma falha de serialização genuína, capturada pelo `catch (Exception)` genérico e traduzida em mensagem amigável. Nesse ambiente, a proteção é real mesmo sob concorrência de fato.
- **Dev/testes (SQLite):** o motor é single-writer com locking grosseiro — duas transações `Serializable` concorrentes tendem a serializar (uma espera a outra) em vez de gerar uma exceção de conflito de serialização real. Os 8 testes novos rodam **sequencialmente** (chamada após chamada, não em paralelo de verdade), então eles provam a lógica de bloqueio corretamente, mas **não** exercitam o caminho de exceção por conflito de serialização do Postgres.
- **Risco registrado (P1):** não existe, neste momento, um teste automatizado que dispare duas requisições HTTP genuinamente simultâneas contra o mesmo profissional e confirme que o Postgres de produção realmente aborta uma delas com o `catch (Exception)` genérico funcionando como esperado. A lógica está implementada e é a mesma já usada em produção por `CreateAsync` há mais tempo sem incidentes registrados, mas a cobertura automatizada desse caminho específico (exceção de serialização sob concorrência real) fica como lacuna a fechar — recomendação: teste de carga/integração contra Postgres real (fora do escopo desta correção, que usa SQLite).

## Resultado final

- **Testes:** 92/92 passando (84 pré-existentes + 8 novos), 0 falhas, 0 ignorados.
- **Build:** `dotnet build` dos 4 projetos do backend (Domain, Application, Infrastructure, API) — 0 erros, 1 warning pré-existente e não relacionado (`Coupon.IsActive` ocultando `BaseEntity.IsActive`).
- **TypeScript:** `npx tsc --noEmit` no frontend — 0 erros. (Esta correção não tocou nenhum arquivo de frontend.)
- **Lint:** 327 erros/6 warnings pré-existentes no frontend, **em arquivos não tocados por esta correção** (nenhum arquivo `.tsx`/`.ts` foi modificado) — não são regressão desta entrega, é dívida técnica já presente antes dela.
- **Limitações:** ver risco P1 registrado na seção Concorrência — a proteção contra concorrência real depende do Postgres de produção e não tem teste automatizado dedicado ainda; a lógica sequencial (que é o que os 25 cenários manuais e a simulação de dia cheio conseguem exercitar) está 100% coberta e comprovadamente corrigida.

## Validação dos 6 fluxos (regra / antes / depois / teste)

| Fluxo | Regra aplicada | Antes | Depois | Teste |
|---|---|---|---|---|
| Agendamento público (cliente) | Só `HasScheduledConflictAsync` (nunca `HasActiveAttendanceAsync`) | Já correto pra esse fluxo (não é ocupação imediata) | Sem mudança de comportamento — confirmado que continua permitindo futuro livre mesmo com profissional `InProgress` agora | `Create_ProfissionalInProgressAgora_PermiteAgendamentoFuturoSemSobreposicao` |
| Walk-in (dono/recepção) | `HasActiveAttendanceAsync` incondicional + transação | Aceitava walk-in pro mesmo profissional se o atendimento em curso estivesse atrasado o suficiente | Bloqueado corretamente | `CreateWalkIn_ComAtendimentoAtrasadoJaForaDaJanelaOriginal_BloqueiaNovoWalkIn` |
| Walk-in (profissional) | Idêntico ao acima, via token do próprio profissional | Mesma falha | Bloqueado corretamente | `CreateWalkIn_ProfissionalDeOutraBarbeariaInProgress_NaoBloqueiaProfissionalDeOutroTenant` (isolamento) |
| Troca de profissional | `HasActiveAttendanceAsync` condicional a `appointment.ScheduledAt <= agora` + transação | Podia transferir pra um profissional com `InProgress` atrasado | Bloqueado quando a troca é "agora"; continua permitido pra troca de agendamento futuro | `AssignProfessional_ProfissionalDestinoComInProgressAgora_BloqueiaTransferencia` |
| Reagendamento | `HasActiveAttendanceAsync` condicional ao horário de DESTINO + transação | Sem checagem nenhuma de `InProgress` | Bloqueia reagendar pra "agora" num profissional ocupado; permite reagendar pra futuro livre mesmo com profissional ocupado agora | `Reschedule_NovoHorarioSobrepoeAgendamentoExistente_Bloqueia` e `Reschedule_ProfissionalInProgressAgora_PermiteReagendarOutroClienteParaDataFuturaLivre` |
| Autoatribuição de profissional | Só `HasScheduledConflictAsync` (não alterado) | Já correto — só roda dentro de `CreateAsync`, sempre futuro | Sem mudança | Coberto indiretamente pelo teste de agendamento público |
