# AUDITORIA FUNCIONAL — Disponibilidade, Agendamento, Chegada, Fila e Totem

> Auditoria read-only. Nenhum arquivo de código foi alterado, nenhuma migration foi criada. Gerada em 2026-07-20 a partir de leitura direta do código, simulação mental linha a linha dos fluxos pedidos e checagem do schema (`AppDbContextModelSnapshot.cs`). Complementa (e não repete) a `AUDITORIA_TECNICA_FLOW.md` já existente — foco aqui é exclusivamente no conjunto disponibilidade → agendamento → chegada → encaixe → fila → totem.

---

## 1. Resumo executivo

O núcleo de agendamento (criar, confirmar, iniciar, concluir, cancelar, reagendar) é real, persistido e funciona ponta a ponta — isso deve ser preservado integralmente. Mas ao simular uma barbearia com **múltiplos profissionais em paralelo**, aparece um problema estrutural único que explica quase todas as lacunas deste conjunto: **o sistema de disponibilidade e conflito de horário foi construído pensando em "1 barbearia = 1 agenda", não "1 barbearia = N agendas em paralelo, uma por profissional"**. Isso não é um bug pontual — é uma decisão de modelagem que precisa de um ajuste de schema (não uma reescrita) pra suportar corretamente o caso de uso que a Flow já vende (equipe com vários profissionais).

Além disso, três conceitos pedidos nas simulações **não existem hoje, em nenhum grau**: chegada/check-in do cliente, fila de atendimento (walk-in ou de espera) e totem público. Não estão "desconectados" — estão ausentes mesmo, sem entidade, sem endpoint, sem rascunho de UI. A única exceção parcial é o status `NoShow`, que existe no enum do banco mas está **completamente órfão**: não há nenhum código, em lugar nenhum do repositório, que o defina — nem endpoint, nem método de domínio, nem botão. Só existe rótulo visual pronto esperando uma ação que nunca foi construída.

O walk-in (atendimento avulso) existe e funciona, mas hoje ele **assume que o profissional está livre imediatamente** — ele pula a checagem de conflito e já nasce com status `InProgress`. Isso é adequado pro caso "balcão vazio, atende na hora", mas não tem nenhum mecanismo pra "todos ocupados, entra numa fila" — porque fila, como conceito, não existe.

Distância real até o "conjunto completo" pedido (disponibilidade multi-profissional + chegada + fila + totem): **média** — não é uma feature pequena, mas também não exige tocar em nada do que já funciona hoje. Dá pra construir em cima, camada por camada, sem quebrar nada.

---

## 2. Como o fluxo funciona hoje

**Cadastro/config**: cada barbearia (`BarberProfile`) tem UMA grade semanal (`Availability`, por dia da semana) e UMA lista de folgas (`DayOff`) — compartilhadas por todos os profissionais da equipe. Serviços (`Service`) pertencem à barbearia, não a um profissional específico; qualquer profissional pode ser vinculado a qualquer serviço, não existe restrição de compatibilidade.

**Agendamento público**: cliente abre a página da barbearia → `BookingFlowModal.tsx` → escolhe serviço → escolhe profissional específico OU "Sem preferência" → busca horários livres (`GET /appointments/slots`, sem parâmetro de profissional) → escolhe horário → confirma → `POST /appointments` (`AppointmentService.CreateAsync`), que roda `HasConflictAsync(barberProfileId, ...)` antes de criar.

**Agenda interna**: `AgendaPage.tsx` lista os agendamentos do dia por barbearia inteira (`GET /appointments/barber?date=`), com ações de confirmar/iniciar/concluir e um modal de "Atendimento Avulso" (walk-in) que cria e já inicia um atendimento na hora.

**Atendimento**: `AtendimentoPage.tsx` (para o profissional logado) e o fluxo espelhado do lado do barbeiro cobrem confirm→start→complete, com registro de split financeiro na conclusão.

**O que não existe hoje, em nenhuma forma**: check-in/chegada, fila (walk-in ou de espera por cancelamento), totem público, e atribuição automática de profissional realmente livre.

---

## 3. Estados atuais do agendamento e atendimento

`AppointmentStatus` (`BarberShop.Domain/Enums/Enums.cs`): `Pending`, `Confirmed`, `InProgress`, `Completed`, `Cancelled`, `NoShow`.

Transições implementadas em `Appointment.cs`:

```
Pending  --Confirm()-->  Confirmed  --Start()-->  InProgress  --Complete()-->  Completed
   |                         |
   +------ Cancel() ---------+------ Cancel() (também a partir de InProgress, sem guarda de estado)
```

- `Confirm()` exige `Status == Pending` (senão lança exceção).
- `Start()` exige `Status == Confirmed`.
- `Complete()` exige `Status == InProgress`.
- `Cancel()` **não tem guarda de estado nenhuma** — pode ser chamado de qualquer status, inclusive de `Completed` (não impede cancelar um atendimento já concluído; provavelmente nunca testado nesse caminho, mas é uma lacuna real de validação).
- `Reschedule()` sempre joga o status de volta pra `Pending`, independente de onde estava.
- **`NoShow` nunca é atribuído por nenhum método.** Não existe `MarkNoShow()` na entidade, não existe endpoint que o defina. É um valor de enum morto.
- **Não existe um status de "chegou"/"check-in"** — o mais próximo é `Confirmed` (que normalmente é feito pela equipe antes do horário, não no momento da chegada física) ou `InProgress` (que já significa "está sendo atendido", não "está esperando").

---

## 4. Resultado de cada simulação

### Simulação 1 — Agendamento com vários profissionais

Passo a passo do que acontece de verdade hoje:

1. Cliente escolhe serviço — funciona (`BookingFlowModal.tsx`).
2. Cliente escolhe profissional específico — funciona na UI (`selectedProfessionalId`).
3–4. Profissional A ocupado às 10h, profissional B livre às 10h — **o sistema não sabe disso**. `GET /appointments/slots` chama `AppointmentService.GetAvailableSlotsAsync(barberProfileId, serviceId, date)`, que busca `GetByBarberAsync(barberProfileId, date)` — **todos os agendamentos da barbearia no dia, de todos os profissionais juntos** — e marca um horário como ocupado se **qualquer** agendamento da barbearia cruzar aquele intervalo, não filtrando por qual profissional foi escolhido. Resultado: se A está ocupado às 10h, o sistema mostra 10h como indisponível **mesmo que o cliente tenha escolhido B**, que está livre.
5. Cliente troca pra "Sem preferência" (`selectedProfessionalId = null`) — a lista de horários mostrada é a mesma de antes (o cálculo nunca dependeu do profissional escolhido pra começo de conversa), então nada muda visualmente.
6–7. Cliente seleciona 10h, cria o agendamento — `AppointmentService.CreateAsync` recebe `dto.ProfessionalId = null`, chama `Appointment.Create(..., professionalId: null)` e **não atribui ninguém**. Não existe lógica de "escolher automaticamente um profissional realmente livre" — o agendamento simplesmente fica sem profissional, esperando que um humano atribua depois via `PUT /appointments/{id}/professional` (`AssignProfessional`).
8. Dois clientes tentando marcar o mesmo profissional/horário quase ao mesmo tempo: `HasConflictAsync` é uma checagem "verifica-então-grava" sem transação nem índice único no banco (`AppDbContextModelSnapshot.cs:158-171` só tem índices simples em `BarberProfileId`/`ClientProfileId`/`ProfessionalId`/`ServiceId`, nenhum unique composto). Existe uma janela de corrida real, ainda que estatisticamente rara no volume de uma barbearia.

**Verificado ponto a ponto:**
- Como os slots são calculados: `AppointmentService.cs:583-617` (`GetAvailableSlotsAsync`), usando `Availability` da barbearia + agendamentos do dia inteiro da barbearia.
- `professionalId` participa da consulta de conflito/slot? **Não.** Nem `AppointmentRepository.HasConflictAsync` (`AppointmentRepository.cs:65-70`) nem `GetAvailableSlotsAsync` recebem esse parâmetro. `AppointmentsController.GetSlots` (`AppointmentsController.cs:66-74`) nem aceita `professionalId` na query string.
- Serviço é compatível com o profissional? **Não existe checagem.** Não há tabela de associação Serviço↔Profissional (só existe `ProfessionalServiceCommission`, que define comissão **se** o profissional atender aquele serviço, mas não restringe quem pode atender o quê). Qualquer profissional aparece como opção pra qualquer serviço.
- "Qualquer profissional" funciona como? Hoje é literalmente "não atribuir ninguém" — não é um algoritmo de auto-atribuição por disponibilidade real.
- Risco de agendamento duplicado: sim, existe uma janela de corrida (baixo risco prático, mas real — sem transação/lock).
- Arquivos/métodos envolvidos: `BookingFlowModal.tsx` → `appointmentsApi.getSlots`/`appointmentsApi.create` → `AppointmentsController.GetSlots`/`Create` → `AppointmentService.GetAvailableSlotsAsync`/`CreateAsync` → `AppointmentRepository.HasConflictAsync`/`GetByBarberAsync`.

**Causa raiz, mais funda do que parece:** o problema não é só a consulta de conflito — é que **`Availability`/`DayOff` (`Availability.cs`) só têm `BarberProfileId`, sem `ProfessionalId`**. A barbearia inteira tem UMA grade de horário e UMA lista de folgas, compartilhada entre todos os profissionais. Isso significa que, mesmo corrigindo a consulta de conflito, ainda não seria possível hoje configurar "profissional A trabalha seg-sex, profissional B trabalha ter-sáb" — o schema não guarda essa informação. É uma lacuna de dado, não só de lógica.

### Simulação 2 — Chegada com agendamento

- **Estados que existem**: nenhum estado representa "chegou e está esperando". O mais próximo é `Confirmed` (normalmente feito pela equipe antes, não no momento físico da chegada) ou pular direto pra `Start()` (`InProgress`, que já significa "sendo atendido", não "esperando na recepção").
- **Quem pode marcar chegada?** Ninguém — não existe essa ação. O que existe é `PUT /appointments/{id}/confirm` (Barber) e `/professional-confirm` (Professional), mas nenhum dos dois foi desenhado semanticamente como "cliente chegou", são passos do fluxo interno de gestão de status.
- **Caminhos diferentes pra cliente/recepção/profissional?** Não existe nenhum caminho de "chegada" pra nenhum papel.
- **Notificação visual quando chega?** Não existe.
- **Auditável?** Não — não haveria nem o dado gravado (não existe campo `ArrivedAt`), então não tem o que auditar.
- **Usável em totem?** Estruturalmente sim, no sentido de que a Flow já tem um precedente de UI touch-first: `AtendimentoPage.tsx` já implementa um modo "tela de descanso"/idle (`useIdleTimer`, `useIdleSequence`, `AtendimentoPage.tsx:44-104`) pensado pra ficar ligado numa tela/tablet fixo. É um padrão de interação reaproveitável — mas hoje essa tela exige login de `Professional`, não é pensada pra ser pública/anônima.

### Simulação 3 — Cliente atrasado ou ausente

- **Existem estados de atraso e ausência?** Ausência sim, no enum (`NoShow`) — mas não é usável. Atraso não existe em nenhuma forma (nem no enum, nem como campo).
- **O sistema distingue cancelamento de no-show?** No nível de modelagem, sim (são valores diferentes do enum). Na prática, não, porque `NoShow` nunca é atingível — hoje, na prática, tudo que não vira `Completed` acaba em `Cancelled`, misturando "cliente avisou que não vem" com "cliente simplesmente não apareceu".
- **A agenda libera o horário?** Só quando o status é `Cancelled` — tanto `HasConflictAsync` (`AppointmentRepository.cs:68`) quanto `GetAvailableSlotsAsync` (`AppointmentService.cs:610`) tratam `Status != Cancelled` como "ocupa o horário". Ou seja, se um dia `NoShow` for implementado, alguém vai precisar decidir se ele também libera o horário (recomendo que sim, mesmo tratamento de `Cancelled`) — hoje essa decisão nem foi tomada porque o status não é alcançável.
- **Impacta relatórios/CRM?** Hoje não pode impactar, porque nunca acontece. Quando implementado, precisa ser somado em `ReportsController` como uma métrica própria (hoje o relatório não distingue "cancelado pelo cliente" de "não compareceu" nem mostra taxa de no-show).
- **Comportamento hoje**: cliente que não aparece fica com o agendamento eternamente em `Confirmed`/`InProgress` (o que quer que tenha sido o último status manual), a menos que alguém cancele manualmente.

### Simulação 4 — Walk-in e fila presencial

O que já existe pra walk-in (confirmado por leitura de código, não suposição):

- **Entidades**: nenhuma nova — walk-in usa o mesmo `Appointment`, só que criado com `ScheduledAt = DateTime.UtcNow`.
- **Endpoints**: `POST /appointments/walkin` (Barber, `AppointmentService.CreateWalkInAsync`) e `POST /appointments/professional-walkin` (Professional, `ProfessionalCreateWalkInAsync`).
- **Status**: `CreateWalkInAsync` (`AppointmentService.cs:239-245`) faz `appointment.Confirm(); appointment.Start();` **na sequência, sem checagem de conflito nenhuma** — ele nem chama `HasConflictAsync`. Ou seja, hoje um walk-in **sempre nasce em `InProgress`**, assumindo que o profissional está livre — não existe verificação de "esse profissional já está atendendo alguém agora".
- **Componentes**: modal "Atendimento Avulso" em `AgendaPage.tsx` e `DashboardPage.tsx`.
- **Campos reutilizáveis**: `CreateWalkInAppointmentDto` já aceita `ClientName`, `ClientPhone`, `ServiceId`, `ProfessionalId?`, `Notes` — dá pra basear uma entrada de fila nesses mesmos campos.

**Respostas diretas:**
- Walk-in já inicia um atendimento imediatamente? **Sim, sempre**, mesmo que o profissional esteja ocupado (não checa).
- Existe conceito de fila? **Não, em nenhuma forma.**
- Existe ordem de chegada? **Não.**
- Existe previsão de espera? **Não.**
- Existe chamada do próximo cliente? **Não.**
- O cliente pode escolher profissional no walk-in? **Sim**, o DTO aceita `ProfessionalId` opcional — mas de novo, sem checar se esse profissional está livre.
- Como evitar que dois profissionais chamem o mesmo cliente? Não se aplica hoje porque não existe fila — é uma pergunta de design pra quando a fila for construída (a resposta natural, dado o padrão já usado no resto do sistema, é um `Status` de fila tipo `Chamado`/`EmAtendimento` gravado no banco, igual se faz hoje com `AppointmentStatus`).

### Simulação 5 — Totem de chegada

**APIs atuais reaproveitáveis:**
- `GET /appointments/slots` — já é `[AllowAnonymous]`, dá pra reaproveitar pra mostrar horário livre no fluxo B (sujeito à correção da Simulação 1).
- `POST /appointments` — existe, mas exige `[Authorize(Roles = "Client")]`, ou seja, **um totem não pode usar esse endpoint diretamente** sem um usuário logado.
- `POST /appointments/walkin` / `/professional-walkin` — existem, mas exigem `[Authorize(Roles = "Barber"/"Professional")]`. **Não podem ser expostos num totem** sem violar a regra "totem não usa credencial de funcionário".

**O que falta, porque não existe em nenhuma forma:**
- Endpoint público de "buscar meus agendamentos de hoje por telefone" — não existe. Hoje a única forma de listar agendamentos é `GET /appointments/my` (exige login do próprio cliente) ou `GET /appointments/barber` (exige login do barbeiro). Nenhum dos dois serve pra um totem anônimo.
- Endpoint público de "marcar chegada" — não existe (nem autenticado, quanto mais anônimo — ver Simulação 2).
- Endpoint público de "criar walk-in sem ser funcionário" — não existe; os dois que existem são propositalmente restritos a staff.

**Riscos de privacidade ao buscar por telefone** (mesmo que o endpoint venha a existir): telefone sozinho não é uma prova de identidade forte — qualquer pessoa que souber/discar o número de outra consegue ver nome e horário do agendamento dela num totem público de loja física. Mitigação recomendada (não implementar agora, só registrar como requisito de design): exigir os **últimos 4 dígitos** + confirmação visual do primeiro nome antes de mostrar detalhe completo, e a ação de "marcar chegada" deveria exigir uma confirmação adicional (ex: tocar no próprio nome exibido, não expor o agendamento de terceiros na mesma busca).

**Como evitar que um cliente marque a chegada de outro:** com a mitigação acima (busca por telefone só retorna o dado mínimo necessário pra confirmação visual, e a ação de marcar chegada é o segundo passo explícito, não automático a partir da busca).

**É uma nova interface sobre casos de uso existentes, ou precisa de caso de uso novo?** Parcialmente as duas coisas: o fluxo B (walk-in via totem) É uma variação de um caso de uso que já existe (`CreateWalkInAsync`), só precisa de uma rota pública própria com escopo mínimo (não reaproveitar a rota de staff, que teria permissão demais). O fluxo A (chegada) e a fila são caso de uso **totalmente novo** — não existe hoje nem autenticado.

**Endpoints mínimos que faltariam** (ver §14 para detalhamento): busca pública de agendamento do dia por telefone (com dado mínimo retornado), confirmação pública de chegada vinculada a um agendamento específico (não a uma lista), criação pública de walk-in com escopo restrito (não reaproveitar o endpoint de staff), consulta pública de posição/estimativa de fila.

**O totem não deve ter acesso ao painel interno nem usar credencial de funcionário** — hoje isso é fácil de garantir porque simplesmente **nenhum endpoint atual de staff deveria ser exposto**; o totem precisaria de endpoints públicos novos e propositalmente limitados (sem token de `Barber`/`Professional`, sem acesso a financeiro/relatório/configuração).

### Simulação 6 — Fila de cancelamento (lista de espera)

Não existe nenhuma estrutura pra isso hoje — nem entidade, nem campo, nem rascunho. Avaliação de necessidade pro MVP: **não é obrigatório**, e a justificativa é dupla — (1) o MVP definido em `AUDITORIA_TECNICA_FLOW.md` já não inclui isso na lista obrigatória; (2) tecnicamente ela depende de duas coisas que ainda não existem e são pré-requisito direto: notificação push/WhatsApp funcionando de forma confiável (hoje `WhatsAppService` é best-effort, falha é engolida) e o motor de disponibilidade por profissional já corrigido (Simulação 1) — construir fila de cancelamento antes disso seria construir em cima de uma base que ainda vai mudar. Ver proposta mínima em §15, mas como algo pra depois.

---

## 5. Evidências (arquivos e métodos — consolidado)

| Achado | Arquivo | Método/linha |
|---|---|---|
| Conflito de horário não filtra por profissional | `BarberShop.Infrastructure/Repositories/AppointmentRepository.cs` | `HasConflictAsync`, linhas 65-70 |
| Cálculo de slot não filtra por profissional | `BarberShop.Application/Services/AppointmentService.cs` | `GetAvailableSlotsAsync`, linhas 583-617 |
| Endpoint de slots não aceita `professionalId` | `BarberShop.API/Controllers/AppointmentsController.cs` | `GetSlots`, linhas 66-74 |
| Disponibilidade/folga é só por barbearia, sem `ProfessionalId` | `BarberShop.Domain/Entities/Availability.cs` | classes `Availability`/`DayOff`, linhas 1-61 |
| "Sem preferência" não atribui profissional automaticamente | `BarberShop.Application/Services/AppointmentService.cs` | `CreateAsync`, linhas 89-98 |
| Sem tabela de compatibilidade serviço↔profissional | — | ausência confirmada por varredura das entidades de domínio |
| `NoShow` existe no enum mas nunca é atribuído | `BarberShop.Domain/Enums/Enums.cs` (declaração); busca em todo `.cs` não encontrou nenhum outro uso | `AppointmentStatus.NoShow` |
| `NoShow` tem estilo/rótulo pronto no front, sem ação que o dispare | `barbershop-frontend/src/pages/barber/AgendaPage.tsx` | linhas 19-26, 587 |
| `Cancel()` sem guarda de estado (cancela mesmo `Completed`) | `BarberShop.Domain/Entities/Appointment.cs` | `Cancel()`, linhas 74-79 |
| Walk-in pula checagem de conflito e já nasce `InProgress` | `BarberShop.Application/Services/AppointmentService.cs` | `CreateWalkInAsync`, linhas 239-245 |
| Nenhum índice único contra double-booking no banco | `BarberShop.Infrastructure/Migrations/AppDbContextModelSnapshot.cs` | linhas 158-171 (índices simples, não compostos/únicos) |
| Nenhuma menção a chegada/check-in em código C# | — | busca em todo `.cs`, zero resultados |
| `AtendimentoPage.tsx` já tem padrão de UI kiosk/idle reaproveitável | `barbershop-frontend/src/pages/professional/AtendimentoPage.tsx` | `useIdleTimer`/`useIdleSequence`, linhas 44-104 |
| Endpoints de walk-in exigem role de staff (não expostos publicamente) | `BarberShop.API/Controllers/AppointmentsController.cs` | linhas 25, 147 (`[Authorize(Roles="Barber"/"Professional")]`) |

---

## 6. Funcionalidades existentes que devem ser preservadas

- Toda a máquina de estados atual (`Pending→Confirmed→InProgress→Completed`, `Cancel`, `Reschedule`) — funciona e é usada de verdade em produção/demo.
- `HasConflictAsync` como conceito e como base — só precisa ganhar um parâmetro a mais, não ser substituída.
- `CreateWalkInAsync`/`ProfessionalCreateWalkInAsync` como estão — continuam sendo o caminho certo pra "atender na hora, tem vaga"; a fila é um caminho **adicional** pra quando não tem vaga, não uma substituição.
- O modelo `Availability`/`DayOff` como grade da barbearia — não precisa ser jogado fora, precisa ganhar uma dimensão por profissional em cima do que já existe (ex: registro por profissional só quando ele difere do padrão da barbearia, mantendo compatibilidade).
- `BookingFlowModal.tsx` como fluxo de tela — a estrutura de passos (serviço → profissional → horário → confirmação) já é a certa, só a fonte de dado de "horário livre" precisa mudar.
- O padrão de UI kiosk/idle já validado em `AtendimentoPage.tsx` — vale de referência de estilo pro totem.

---

## 7. Pontos que estão apenas desconectados

- `AppointmentStatus.NoShow` — a "conexão" que falta é pequena: um método `MarkNoShow()` na entidade + um endpoint + um botão na UI (que já tem hoje até o estilo visual pronto, só falta a ação).
- `CreateWalkInAppointmentDto` — já tem todos os campos que uma entrada de fila precisaria (`ClientName`, `ClientPhone`, `ServiceId`, `ProfessionalId?`, `Notes`); a fila pode nascer como uma extensão desse mesmo formulário, não como algo do zero.
- `GET /appointments/slots` — já é público, já retorna o formato certo (`TimeSlotDto`); só falta o parâmetro `professionalId` pra ficar correto pro multi-profissional.

## 8. Bugs ou falhas reais

- **Walk-in não verifica conflito antes de iniciar** (`CreateWalkInAsync` pula `HasConflictAsync`) — dois walk-ins pro mesmo profissional, criados em sequência rápida, podem os dois ficarem `InProgress` ao mesmo tempo pro mesmo profissional, sem nenhum aviso.
- **`Cancel()` sem guarda de estado** — permite cancelar um atendimento já `Completed`, o que provavelmente corrompe o relatório financeiro (o split já foi gravado, mas o status viraria `Cancelled`, criando um estado logicamente inconsistente: agendamento cancelado com `ShopAmount`/`ProfessionalAmount` preenchidos).
- **Slot mostrado como ocupado por outro profissional** (Simulação 1) — não corrompe dado, mas é um bug funcional visível pro cliente final (mostra menos horário do que realmente existe).

## 9. Casos extremos não tratados

- Cliente chega muito antes/depois do horário — sem check-in, não tem como o sistema saber "quando" ele chegou de verdade.
- Dois profissionais tentando "chamar" o mesmo walk-in da fila ao mesmo tempo (relevante só quando a fila existir — documentado como requisito de design em §13).
- Reagendamento (`Reschedule`) sempre volta pro status `Pending`, mesmo que o agendamento original já estivesse `Confirmed` — perde a confirmação anterior silenciosamente (comportamento existente, não é do escopo desta simulação corrigir, mas vale registrar).
- Serviço com profissional "incompatível" (ex: um profissional que só faz barba sendo escolhido pra um corte feminino que ele nunca fez) — hoje é impossível impedir isso no sistema, porque não existe o conceito de compatibilidade.

---

## 10. O que falta para o MVP (deste conjunto especificamente)

Considerando que o MVP geral já definido em `AUDITORIA_TECNICA_FLOW.md` não exige totem nem fila como obrigatórios, o que falta **para este conjunto funcionar corretamente dentro do que já é vendido hoje** (agendamento multi-profissional) é:

1. `professionalId` participando do cálculo de conflito/slot (Simulação 1) — sem isso, o produto já anunciado ("escolha o profissional") dá resultado errado em qualquer barbearia com mais de 1 profissional.
2. Checagem de conflito no walk-in (bug real, §8).
3. Guarda de estado em `Cancel()` (bug real, §8).

O restante (chegada, fila, totem) é claramente **evolução**, não MVP — não bloqueia o que já está vendido, mas é o próximo degrau natural.

## 11. O que é recomendável, mas não obrigatório

- Implementar `MarkNoShow()` e distinguir no-show de cancelamento — melhora relatório e CRM, não bloqueia operação hoje.
- Fila presencial simples (walk-in com espera) — melhora experiência em hora de pico, mas uma barbearia pequena consegue operar sem isso hoje (gerenciando na régua/verbalmente).
- Disponibilidade por profissional (schema novo) — recomendado fortemente, mas tecnicamente uma barbearia com 1 profissional só (ou que aceita todos os profissionais no mesmo horário de funcionamento) consegue operar sem isso.

## 12. O que deve ficar para depois

- Totem público completo (Simulação 5) — depende de decisões de segurança/privacidade que merecem validação com o Rafael antes de qualquer linha de código (busca por telefone, nível de exposição de dado).
- Fila de cancelamento/lista de espera (Simulação 6) — depende de notificação confiável e da correção do motor de disponibilidade primeiro.
- Compatibilidade serviço↔profissional — só vale a pena se/quando a operação real mostrar que profissionais realmente se especializam (hoje é uma suposição do enunciado, não um dado observado no produto).

---

## 13. Proposta mínima para fila presencial (walk-in)

**Conceito**: uma entrada de fila é distinta de um `Appointment` — ela representa "cliente está fisicamente esperando, ainda sem profissional/horário definido". Só vira um `Appointment` (com `Start()` imediato, igual o walk-in de hoje) no momento em que é "chamado".

- Nova entidade `QueueEntry` (nome sugerido): `BarberProfileId`, `ClientName`, `ClientPhone?`, `ServiceId`, `PreferredProfessionalId?` (nulo = qualquer), `Status` (`Waiting`/`Called`/`Started`/`Cancelled`), `Position` ou simplesmente ordenar por `CreatedAt`, `EstimatedWaitMinutes?` (calculado, não gravado).
- Reaproveita o mesmo `CreateWalkInAppointmentDto` como base de payload.
- "Chamar próximo": endpoint que pega a entrada mais antiga `Waiting` compatível com o profissional que ficou livre, muda pra `Called`, e só quando o profissional confirma vira um `Appointment` de verdade via o mesmo caminho de `CreateWalkInAsync` já existente (reaproveitado, não recriado).
- Evita duplo chamado: transação simples (`UPDATE ... WHERE Status = 'Waiting'` condicional, mesmo padrão já usado em `StoreController.cs:148` pra reserva de estoque) — a Flow já tem esse padrão no código, é só replicar.

## 14. Proposta mínima para totem

**Fluxo A (tenho horário)** — endpoints novos, públicos, escopo mínimo:
- `GET /public/appointments/lookup?phone=...&date=hoje` — retorna só nome (parcial) + horário + serviço dos agendamentos de hoje daquele telefone, sem nenhum outro dado sensível.
- `POST /public/appointments/{id}/checkin` — marca chegada (depende de Simulação 2/3 terem um campo `ArrivedAt` novo em `Appointment`), validando que o agendamento é do dia e ainda não começou.

**Fluxo B (não tenho horário)** — reaproveita o mesmo miolo de `CreateWalkInAsync`, mas atrás de um endpoint público **novo e separado** dos que já existem (não expor os endpoints de staff), com rate limiting mais agressivo que o padrão (o rate limiter global já existe em `Program.cs:92-103`, dá pra criar uma política dedicada mais restrita só pra rotas de totem) e sem exigir login.

**Segurança do totem**: endpoints públicos dedicados (não os de staff), sem token de `Barber`/`Professional` em nenhum momento, retorno de dado mínimo necessário (nunca uma lista completa de agendamentos do dia, só o resultado filtrado pelo telefone informado), e confirmação de chegada exigindo o ID específico do agendamento (não uma ação em lote).

## 15. Avaliação da fila de cancelamento

Não recomendo tratar como obrigatória agora — motivo já detalhado na Simulação 6 (§4). Proposta mínima, só como registro de direção futura: uma tabela `WaitlistEntry` (`ClientId`, `ServiceId`, `PreferredProfessionalId?`, `PreferredDateRange`, `Status`), disparada quando um `Appointment` é cancelado dentro da janela de interesse — usando o mesmo `WhatsAppService`/`NotificationService` que já existe pra avisar o primeiro da lista, com expiração automática da oferta (mesmo padrão de `OrderExpiryHostedService` já usado pra pedidos da loja).

---

## 16. Mudanças necessárias no front-end

- `BookingFlowModal.tsx`: enviar `professionalId` selecionado (ou omitido) na chamada de `getSlots`, e re-buscar slots quando o profissional selecionado mudar.
- `AgendaPage.tsx`: novo botão/ação de "marcar falta" (ligado a `MarkNoShow`, quando existir no back), e (se a fila for construída) uma seção de fila de espera com "chamar próximo".
- Nova tela de totem (fora do app autenticado) — projeto de UI à parte, reaproveitando o padrão visual/idle já validado em `AtendimentoPage.tsx`.

## 17. Mudanças necessárias no back-end

- `AppointmentRepository.HasConflictAsync` e `AppointmentService.GetAvailableSlotsAsync`: aceitar `professionalId` opcional e filtrar por ele quando presente.
- `AppointmentsController.GetSlots`: aceitar `professionalId` na query string.
- `Appointment.cs`: novo método `MarkNoShow()` com guarda de estado, e guarda de estado em `Cancel()` (impedir cancelar `Completed`).
- `AppointmentService.CreateWalkInAsync`/`ProfessionalCreateWalkInAsync`: chamar `HasConflictAsync` (por profissional, se informado) antes de `Start()`.
- Se a fila for construída: novo `QueueController`/`QueueService` reaproveitando `CreateWalkInAppointmentDto`.
- Se o totem for construído: novos endpoints públicos e isolados, nunca reaproveitando os de staff diretamente.

## 18. Mudanças necessárias no banco

- `Availability`/`DayOff`: adicionar `ProfessionalId` **opcional** (nulo = regra padrão da barbearia, preenchido = override daquele profissional) — aditivo, não quebra dado existente.
- `Appointment`: novo campo `ArrivedAt` (nullable) pra check-in, quando esse conceito for construído.
- Se a fila for construída: nova tabela `QueueEntry` (ou nome equivalente).
- Se a lista de espera por cancelamento for construída: nova tabela `WaitlistEntry`.
- Nenhuma dessas mudanças exige alterar tabela existente de forma destrutiva — todas são aditivas.

## 19. Permissões e segurança

- Endpoints de totem **nunca** devem aceitar token de `Barber`/`Professional` nem expor os mesmos endpoints usados pelo painel interno — precisam de rotas públicas próprias, com escopo de retorno estritamente menor.
- Busca por telefone precisa de mitigação de privacidade antes de existir (ver Simulação 5) — recomendo validar esse ponto especificamente com o Rafael antes de implementar, é uma decisão de produto, não só técnica.
- `MarkNoShow`/checagem de conflito por profissional não introduzem risco novo de segurança — são ajustes de lógica dentro de endpoints já protegidos do jeito certo hoje.

---

## 20. Plano de implementação em tarefas pequenas

**Tarefa 1 — Conflito e slot por profissional**
- Objetivo: `GET /appointments/slots` e `POST /appointments` respeitarem qual profissional foi escolhido (ou "qualquer", agregando a disponibilidade de todos).
- Arquivos: `AppointmentRepository.cs`, `AppointmentService.cs`, `AppointmentsController.cs`, `BookingFlowModal.tsx`.
- Dependências: nenhuma.
- Risco: médio (lógica usada em produção).
- Critério de aceite: escolher profissional B mostra livre 10h mesmo com A ocupado; "sem preferência" mostra livre 10h se qualquer um estiver livre.
- Tamanho: médio.

**Tarefa 2 — Corrigir conflito no walk-in**
- Objetivo: `CreateWalkInAsync`/`ProfessionalCreateWalkInAsync` checarem conflito antes de `Start()`.
- Arquivos: `AppointmentService.cs`.
- Dependências: Tarefa 1 (reaproveita o `HasConflictAsync` já ajustado).
- Risco: baixo.
- Critério de aceite: criar um segundo walk-in pro mesmo profissional já ocupado retorna erro claro, não cria silenciosamente.
- Tamanho: pequena.

**Tarefa 3 — Guarda de estado em `Cancel()`**
- Objetivo: impedir cancelar um agendamento já `Completed`.
- Arquivos: `Appointment.cs`.
- Dependências: nenhuma.
- Risco: baixo.
- Critério de aceite: tentar cancelar um `Completed` retorna erro, não silenciosamente corrompe o registro financeiro.
- Tamanho: pequena.

**Tarefa 4 — `MarkNoShow` conectado**
- Objetivo: dar vida ao status `NoShow` já existente no enum e já estilizado no front.
- Arquivos: `Appointment.cs` (novo método), `AppointmentService.cs`, `AppointmentsController.cs` (novo endpoint), `AgendaPage.tsx` (botão).
- Dependências: nenhuma.
- Risco: baixo.
- Critério de aceite: marcar falta muda o status, aparece no relatório separado de cancelamento, e (decisão de produto a confirmar) libera ou não o horário.
- Tamanho: pequena/média.

**Tarefa 5 — Disponibilidade por profissional (schema)**
- Objetivo: permitir grade de horário/folga diferente por profissional, mantendo o padrão da barbearia como default.
- Arquivos: `Availability.cs`, `DayOff.cs`, migration nova, `AvailabilityController.cs`, `ConfiguracoesPage.tsx`/`ProfissionaisPage.tsx`.
- Dependências: Tarefa 1 (o motor de slot já precisa entender profissional antes disso fazer sentido).
- Risco: médio (schema novo, ainda que aditivo).
- Critério de aceite: dois profissionais da mesma barbearia com grades diferentes calculam disponibilidade corretamente cada um.
- Tamanho: grande.

**Tarefa 6 — Fila presencial (walk-in)**
- Objetivo: implementar `QueueEntry` conforme §13.
- Arquivos: nova entidade + migration, `QueueController`/`QueueService` novos, seção nova em `AgendaPage.tsx`.
- Dependências: Tarefas 1 e 2.
- Risco: médio.
- Critério de aceite: com todos os profissionais ocupados, um walk-in entra em fila, mostra posição/estimativa, e "chamar próximo" cria o atendimento de verdade sem duplicar chamada.
- Tamanho: grande.

**Tarefa 7 — Check-in de agendamento (chegada)**
- Objetivo: campo `ArrivedAt` + ação de marcar chegada, visível pra equipe.
- Arquivos: `Appointment.cs`, migration nova, `AppointmentsController.cs`, `AgendaPage.tsx`.
- Dependências: nenhuma direta, mas faz mais sentido depois da Tarefa 4 (para não confundir com no-show).
- Risco: baixo.
- Critério de aceite: equipe marca chegada, aparece destacado na agenda, campo fica gravado e auditável.
- Tamanho: pequena/média.

**Tarefa 8 — Totem (fluxo A e B)**
- Objetivo: endpoints públicos dedicados + tela de totem.
- Arquivos: novos controllers públicos, nova página front sem `Layout` autenticado, política de rate limit dedicada em `Program.cs`.
- Dependências: Tarefas 1, 2, 6, 7 — e validação de produto sobre privacidade da busca por telefone antes de codar.
- Risco: médio/alto (superfície pública nova).
- Critério de aceite: cliente confirma chegada ou entra em fila sem login, sem ver dado de outro cliente, sem acessar nada do painel interno.
- Tamanho: grande.

**Tarefa 9 — Lista de espera por cancelamento**
- Objetivo: `WaitlistEntry` conforme §15.
- Dependências: Tarefas 1, 6, e notificação confiável.
- Risco: médio.
- Critério de aceite: cancelar um horário com interessados na lista dispara oferta, primeiro a confirmar leva.
- Tamanho: grande.

---

## Matriz de capacidades

| Capacidade | Existe | Funciona | Falta conectar | Falta construir | MVP ou futuro |
|---|---|---|---|---|---|
| Disponibilidade por barbearia (grade semanal + folga) | Sim | Sim | — | — | MVP (já entregue) |
| Disponibilidade por profissional individual | Não | — | — | Schema + lógica (Tarefa 5) | Futuro (recomendado) |
| Agendamento público — fluxo de tela | Sim | Sim | — | — | MVP (já entregue) |
| Agendamento público — slot correto por profissional | Parcial (dado existe, cálculo ignora) | Não | `professionalId` no cálculo (Tarefa 1) | — | **MVP** (corrige o que já é vendido) |
| Auto-atribuição de "qualquer profissional" | Não | — | — | Lógica de escolha (parte da Tarefa 1) | MVP (mínimo: agregam disponibilidade) |
| Compatibilidade serviço↔profissional | Não | — | — | Tabela nova + UI | Futuro |
| Agenda interna | Sim | Sim | — | — | MVP (já entregue) |
| Walk-in (atendimento avulso) | Sim | Sim (com bug de conflito) | Checagem de conflito (Tarefa 2) | — | MVP (corrige bug) |
| Chegada/check-in | Não | — | — | Campo + ação (Tarefa 7) | Futuro (recomendado) |
| No-show | Parcial (enum existe, órfão) | Não | Método + endpoint + botão (Tarefa 4) | — | Futuro (recomendado) |
| Distinção atraso vs. ausência | Não | — | — | Não modelado ainda | Futuro |
| Fila presencial (walk-in) | Não | — | — | Entidade + fluxo (Tarefa 6) | Futuro |
| Totem — fluxo "tenho horário" | Não | — | — | Endpoints públicos + UI (Tarefa 8) | Futuro |
| Totem — fluxo "não tenho horário" | Não | — | — | Endpoints públicos + UI (Tarefa 8) | Futuro |
| Fila de cancelamento/lista de espera | Não | — | — | Entidade + fluxo (Tarefa 9) | Futuro (não obrigatório) |
| Proteção contra double-booking (nível banco) | Não (só nível app) | Parcial | Índice/transação | — | Recomendado, não bloqueador |
