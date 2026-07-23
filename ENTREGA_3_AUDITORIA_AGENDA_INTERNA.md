# AUDITORIA — Entrega 3: Agenda Interna (Gestão da Agenda da Barbearia)

> **Auditoria read-only.** Nenhum arquivo foi alterado, nenhuma migration criada, nenhum código escrito. Gerado em 2026-07-21 a partir de leitura direta do código (frontend e backend), do schema do banco (`AppDbContextModelSnapshot.cs`) e de dois relatórios anteriores desta mesma jornada (`AUDITORIA_FUNCIONAL_AGENDAMENTO_FILA_TOTEM.md` e `RELATORIO_ENTREGA_1_MOTOR_DISPONIBILIDADE.md`), cruzados com o estado atual do código pra confirmar o que já foi resolvido pela Entrega 1 e o que continua em aberto. Entregas 1 e 2 permanecem congeladas — nada delas foi tocado por esta auditoria.

---

## 1. Diagnóstico completo (resumo executivo)

A Agenda Interna **já existe e funciona de verdade** — não é uma tela vazia esperando ser construída do zero. `AgendaPage.tsx`, `DashboardPage.tsx` e `MinhaAreaPage.tsx`/`AtendimentoPage.tsx` (visão do profissional) já cobrem confirmar → iniciar → concluir, walk-in (atendimento avulso), venda de produto/serviço extra durante o atendimento (PDV), e split financeiro na conclusão. Isso é maturidade real, não fachada.

O motor de disponibilidade por baixo dessas telas (Entrega 1) já é multiprofissional, com transação serializável e autoatribuição determinística — a Agenda Interna pode confiar nele sem precisar reconstruir nada de disponibilidade/conflito.

Dito isso, a auditoria encontrou um padrão claro: **a Agenda Interna cresceu por replicação, não por reuso.** Existem hoje **três implementações independentes de modal de walk-in**, **duas implementações independentes de "salvar horário semanal"**, **dois formulários de criar profissional**, e **nenhum componente de calendário/card de agendamento compartilhado** — cada tela reimplementa sua própria lista de agendamentos do zero. Isso não quebra nada hoje, mas qualquer mudança de regra (ex.: adicionar um novo status, mudar validação de walk-in) precisa ser replicada em 2-3 lugares manualmente, e visivelmente já não está — o formulário rápido de profissional no `DashboardPage.tsx` não tem os campos de comissão que o formulário completo em `ProfissionaisPage.tsx` tem.

Três conceitos pedidos nesta auditoria **não existem em nenhum grau, em nenhuma camada** (frontend, backend, banco): **chegada/check-in do cliente**, **fila de atendimento** (walk-in ou de espera) e **totem público**. Não é código incompleto — é ausência total, confirmada por busca exaustiva (grep) nas três camadas. A única exceção parcial é `AppointmentStatus.NoShow`, que existe no enum e tem estilo visual pronto no front, mas **não tem nenhum caminho de código, em lugar nenhum do repositório, que o atribua** — nem endpoint, nem método de domínio, nem botão.

Também foram confirmados (por leitura direta do código atual, não suposição) **dois bugs reais que já existiam antes desta auditoria e continuam presentes**: walk-in (`CreateWalkInAsync`/`ProfessionalCreateWalkInAsync`) pula a checagem de conflito e sempre nasce `InProgress` assumindo profissional livre; `Cancel()` não tem guarda de estado nenhuma, permitindo cancelar um atendimento já `Completed` (potencialmente corrompendo o registro financeiro, já que o split já foi gravado). Nenhum dos dois foi corrigido nas Entregas 1/2 porque estava fora do escopo delas — ficam registrados aqui como pendência real, não nova.

A arquitetura de disponibilidade (Entrega 1) **suporta** uma agenda interna completa sem precisar de nova migration destrutiva — grade individual por profissional já existe no schema (`Availability.ProfessionalId`/`DayOff.ProfessionalId`), só falta a tela pra configurá-la. O que falta pra "agenda interna completa" (bloqueios pontuais além do que `DayOff` já cobre, férias como intervalo de datas, fila, chegada, totem, calendário visual dia/semana/mês, drag-and-drop) é **aditivo** — nenhum item exige alterar tabela existente de forma destrutiva.

**Distância até "agenda profissional completa" pedida na visão do produto: média-alta.** Não por falta de fundação (a fundação é sólida), mas por volume de telas novas genuinamente ausentes (calendário visual, fila, totem, check-in) que não têm nenhum precedente parcial pra reaproveitar, mais o retrabalho de consolidar as duplicações já existentes antes de piorá-las.

---

## 2. Agenda do profissional — checklist item a item

| Item | Status | Evidência |
|---|---|---|
| Disponibilidade semanal | **Existe** (nível barbearia) / **Existe no schema, sem tela** (nível profissional) | `Availability` (`BarberShop.Domain/Entities/Availability.cs:6-47`) tem `ProfessionalId` opcional desde a migration `20260720214419_AddProfessionalAvailabilityOverride` (Entrega 1). `AvailabilityController` só expõe `GET`/`PUT` pra grade geral (`ProfessionalId == null`) — `AvailabilityController.cs:20-63`. Não existe endpoint pra escrever a grade individual, nem tela (`ConfiguracoesPage.tsx` só edita a grade geral, `:257-322`). |
| Disponibilidade por dia da semana | **Existe** | `Availability.DayOfWeek : DayOfWeekEnum`, uma linha por dia. Resolução com prioridade override→geral já implementada em `AppointmentService.ResolveEffectiveAvailability` (Entrega 1, não fora do escopo desta auditoria mas confirmada ainda presente). |
| Horário inicial / horário final | **Existe** | `Availability.StartTime`/`EndTime : TimeSpan`. UI em `ConfiguracoesPage.tsx:257-322` (só grade geral). |
| Múltiplos períodos (manhã e tarde) | **Não existe** | `Availability` é um único intervalo `StartTime→EndTime` por dia. `BreakStartMinutes`/`BreakEndMinutes` existem como colunas no banco (`Availability.cs:15-16`) mas **não têm nenhum setter** em `Create()`/`Update()` (`Availability.cs:25-46`) — são campos mortos, impossíveis de preencher por qualquer caminho de código hoje. Não há suporte real a "9h-12h e 14h-18h" como dois blocos — só um intervalo contínuo, sem intervalo de almoço aplicado ao cálculo de slots (`BuildSlots` em `AppointmentService.cs:798-818` não lê `BreakStartMinutes`/`BreakEndMinutes` em nenhum momento). |
| Intervalo de almoço | **Não existe** (dado morto no banco, nunca usado) | Mesma evidência do item acima — coluna existe, ninguém escreve, ninguém lê no cálculo de slot. |
| Horários quebrados (ex.: 9h-11h e 15h-17h no mesmo dia) | **Não existe** | Decorre diretamente da ausência de múltiplos períodos — um único `Availability` por `(BarberProfileId, ProfessionalId, DayOfWeek)` é o máximo que o schema permite hoje (e nem isso é garantido por índice único, ver §12). |
| Disponibilidade específica por data (ex.: dia 25/12 horário diferente do padrão) | **Não existe** | Não existe conceito de "override de data única com horário diferente" — só `DayOff` (fechado no dia inteiro) ou a grade recorrente por dia da semana. Não há meio-termo ("dia 24/12 só até 14h"). |
| Bloqueios (intervalo de horário específico bloqueado, ex.: reunião das 14h-15h) | **Não existe** | Não existe entidade de bloqueio de intervalo. O único jeito de "bloquear" hoje é criar um agendamento falso ocupando o horário — não é uma feature, é um workaround manual. |
| Férias | **Parcial** (mesma modelagem que folga de um dia, sem intervalo de datas) | `DayOff.Create(...)` (`Availability.cs:62-65`) recebe uma `Date` única. Pra modelar "férias de 10 dias" hoje seria preciso criar 10 linhas de `DayOff`, uma por dia — não existe conceito de intervalo (`DateFrom`/`DateTo`), nem tela pra criar em lote. Nenhum endpoint de `DayOff` foi encontrado em nenhum controller (ver §14) — a entidade existe no banco e no domínio, mas **não tem nenhuma API pra criá-la, listá-la ou removê-la**, muito menos tela. |
| Dias de folga (recorrente ou pontual) | **Existe no domínio/banco, sem API nem tela** | `DayOff` já modela isso (pontual, por data). Confirmado por busca exaustiva: nenhum controller injeta `IRepository<DayOff>` além do registro genérico em DI (`Program.cs:113`) — a entidade está completamente órfã de qualquer forma de acesso via API. |

**Resumo do item "Agenda do profissional"**: a fundação de dados (grade semanal por profissional) já existe desde a Entrega 1, mas **zero UI e zero API de escrita** para qualquer coisa que não seja a grade geral da barbearia. `DayOff` (folga/férias) é o caso mais grave: existe na modelagem, não existe em nenhuma outra camada.

---

## 3. Agenda da barbearia — checklist item a item

| Item | Status | Evidência |
|---|---|---|
| Horário padrão da empresa / horário comercial | **Existe** | `Availability` com `ProfessionalId == null` = grade padrão da barbearia. `AvailabilityController.GET/PUT` (`:20-63`) e `ConfiguracoesPage.tsx` (aba "Horários", `:257-322`) já cobrem isso, incluindo atalho "copiar horário de segunda pra todos os dias úteis" (`ConfiguracoesPage.tsx:324-344`). |
| Dias de funcionamento | **Existe** (implícito no `IsWorking` de cada dia) | Cada `Availability` tem `IsWorking : bool` — um dia sem `IsWorking` é um dia fechado. Não existe um campo separado "dias de funcionamento"; é derivado da grade. |
| Feriados | **Não existe** | Nenhum conceito de calendário de feriados nacional/local. Um feriado hoje só pode ser tratado manualmente como um `DayOff` de data única (se a API existisse — ver §2, ela não existe). |
| Fechamento excepcional (ex.: reforma, evento único) | **Não existe** (mesma lacuna do item acima) | Sem API/tela de `DayOff`, nem fechamento excepcional recorrente nem pontual tem caminho de uso hoje, apesar do dado suportar tecnicamente um fechamento pontual (`DayOff.ProfessionalId == null` = barbearia inteira fechada naquele dia, `Availability.cs:53`). |
| Eventos (ex.: happy hour, evento especial com agenda diferente) | **Não existe** | Nenhuma entidade ou campo relacionado a eventos com agenda própria foi encontrado em nenhuma camada. |

**Resumo**: a barbearia como entidade (`BarberProfile.cs`) **não tem nenhum campo de horário/feriado/fechamento** — toda a config de horário vive fora dela, na tabela `Availability` compartilhada com profissionais. Isso é consistente e não é um problema em si (é a decisão já registrada na Entrega 1 — "vínculo é dono da disponibilidade"), mas confirma que feriados/fechamento excepcional é uma lacuna real, não parcial.

---

## 4. Disponibilidade — como é calculada hoje (mapa de arquitetura)

Este mapa reflete o estado **atual** do código (pós-Entrega 1) — supera a versão descrita em `AUDITORIA_FUNCIONAL_AGENDAMENTO_FILA_TOTEM.md`, que documentou o estado **anterior** à Entrega 1 (nela, `professionalId` ainda não participava do cálculo). Confirmação de que a correção foi realmente aplicada: `AppointmentService.GetAvailableSlotsAsync` (linhas 650-712) tem 3 ramos (profissional específico / barbearia sem equipe / "qualquer profissional" agregando todos).

```
                     ┌─────────────────────────────┐
                     │   BookingFlowModal.tsx        │  (cliente escolhe serviço/profissional/data)
                     │   AgendaPage/DashboardPage.tsx│  (barbeiro vê agenda do dia, cria walk-in)
                     │   MinhaAreaPage/AtendimentoPage│ (profissional vê própria agenda)
                     └───────────────┬───────────────┘
                                     │ HTTP
                     ┌───────────────▼───────────────┐
                     │ AppointmentsController.cs       │  GET /appointments/slots (público)
                     │                                  │  POST /appointments, /walkin, etc.
                     └───────────────┬───────────────┘
                                     │
                     ┌───────────────▼───────────────┐
                     │ AppointmentService.cs             │
                     │  GetAvailableSlotsAsync():         │
                     │   professionalId informado? ───┐    │
                     │        │ sim                    │    │
                     │        ▼                        │ não│
                     │  ResolveEffectiveAvailability     │    │
                     │  (override do profissional ▶      │    │
                     │   grade geral da barbearia)        │    │
                     │        │                          │    │
                     │  IsOnDayOffAsync                   │    │
                     │  (folga do profissional ▶           │    │
                     │   folga geral da barbearia)          │    │
                     │        │                              ▼
                     │  GetByProfessionalAsync +      barbearia tem Professional?
                     │  BlocksSlot(status) filtra        │ não        │ sim
                     │  Pending/Confirmed/InProgress     ▼            ▼
                     │        │                    grade da BARBEARIA  UNIÃO da grade
                     │  BuildSlots (aplica offset BRT,   inteira        de cada Professional
                     │  monta lista de TimeSlotDto)       (comportamento  ativo (Availability +
                     │                                     legado)        DayOff + conflito,
                     └───────────────┬─────────────────                  individualmente)
                                     │
                     ┌───────────────▼───────────────┐
                     │  AppointmentRepository.cs         │
                     │   HasConflictAsync(barberProfileId,│  ← filtra por profissional quando informado
                     │     professionalId, start, end)    │     (null = só agendamentos sem profissional)
                     │   GetByBarberAsync / GetByProfessionalAsync
                     └────────────────────────────────┘

  CRIAÇÃO (CreateAsync, dentro de transação Serializable):
    dto.ProfessionalId informado? ──sim──▶ valida disponibilidade dele (IsProfessionalAvailableAsync)
              │ não
              ▼
    AutoAssignProfessionalAsync: filtra ativos com disponibilidade+sem conflito,
    escolhe quem tem MENOS minutos agendados no dia (CountsTowardDailyLoad),
    desempate por nome (A→Z) depois Id — nunca aleatório.
              │
              ▼
    Revalidação de HasConflictAsync DENTRO da mesma transação, imediatamente
    antes de gravar → fecha janela de corrida entre dois clientes simultâneos.
```

**Quem fornece os horários**: `AppointmentService.GetAvailableSlotsAsync` — três ramos descritos acima, todos alimentados por `Availability` (grade) + `DayOff` (folga) + `Appointment` (ocupação).

**Quem decide os slots**: mesma função — `BuildSlots` (privado, `AppointmentService.cs:798-818`) fatia o intervalo de disponibilidade em blocos de `SlotIntervalMinutes`, marcando ocupado quem colide com algum agendamento bloqueante.

**Quem remove horários ocupados**: `BlocksSlot(status)` (`AppointmentService.cs:788-789`) — `Pending`/`Confirmed`/`InProgress` ocupam; `Completed`/`Cancelled`/`NoShow` não.

**Quem considera folga**: `IsOnDayOffAsync` (`AppointmentService.cs:729-735`) — prioridade folga do profissional → folga geral da barbearia.

**Quem considera férias**: **ninguém** — não existe conceito de férias separado de folga pontual (§2), e mesmo a folga pontual não tem API pra ser criada.

**Quem considera bloqueios**: **ninguém** — não existe conceito de bloqueio de intervalo (§2).

**Quem considera exceções** (feriado, fechamento excepcional): **ninguém** — mesma lacuna (§3).

---

## 5. Professional — auditoria completa

| Item | Status | Evidência |
|---|---|---|
| Agenda própria | **Existe** | `GetProfessionalAppointmentsAsync`/`GetByProfessionalAsync` já filtram por `ProfessionalId`; front consome via `GET /appointments/professional/me` em `MinhaAreaPage.tsx`/`AtendimentoPage.tsx`. |
| Múltiplos vínculos (mesma pessoa, mais de uma barbearia) | **Não existe** (documentado como decisão consciente na Entrega 1) | `RELATORIO_ENTREGA_1_MOTOR_DISPONIBILIDADE.md §15-17`: schema já permite tecnicamente (sem índice único em `Professional.UserId` — confirmado também nesta auditoria, `Professionals` tem `HasIndex("UserId")` **não único**), mas a camada de aplicação bloqueia — `ProfessionalsController.CreateAccess` sempre cria `User` novo e rejeita e-mail já existente; 10 pontos do código (`.FirstOrDefault()` em `professionalRepo.FindAsync(p => p.UserId == ...)`) assumem um único vínculo por login. Nada disso mudou desde a Entrega 1 — segue como recomendação registrada, não implementada. |
| Permissões | **Existe, mapeado** | Ver matriz completa em §13. Toda ação de agenda interna é `Barber` OU `Professional` (nunca as duas), nunca `Client`/`Admin`. |
| Configurações individuais (comissão, meta, foto) | **Existe** | `Professional.ProductCommissionPercent`/`ServiceCommissionPercent`/`MonthlyGoal`, `ProfessionalServiceCommission` (override por serviço), `ProfessionalPhoto` — todos com API e tela (`ProfessionalDetailPage.tsx`). |
| Horário personalizado (grade individual) | **Existe no schema, sem API de escrita nem tela** | Mesma lacuna do §2 — `Availability.ProfessionalId` suporta, `AvailabilityController` só expõe a grade geral. |

**Achado adicional relevante pra Entrega 3**: o comentário de código em `AppDbContext.cs:149-150` confirma explicitamente que `Availability.ProfessionalId` é "uma FK solta (sem navegação formal pra Professional)" — ou seja, mesmo quando a tela de grade individual for construída, não há integridade referencial automática contra `Professional` deletado; teria que ser tratado em código de aplicação.

---

## 6. Appointment — estados e transições (mapa completo)

`AppointmentStatus` (`BarberShop.Domain/Enums/Enums.cs`): `Pending`, `Confirmed`, `InProgress`, `Completed`, `Cancelled`, `NoShow`.

```
Pending ──Confirm()──▶ Confirmed ──Start()──▶ InProgress ──Complete()──▶ Completed
   │                       │                      │
   └──────────────────Cancel()────────────────────┘   (Cancel() SEM guarda de estado —
                                                         pode ser chamado de QUALQUER status,
                                                         inclusive Completed — bug confirmado,
                                                         ver §17)

Reschedule() ──▶ sempre volta pro status Pending, de onde quer que estivesse.

NoShow ──▶ NUNCA ATINGÍVEL. Existe no enum, não existe nenhum caminho de código
           (domínio, serviço, controller) que o atribua. Confirmado por grep
           exaustivo em toda a Application/API/Domain: zero atribuições, só
           comparações (`Status == NoShow`/`Status is ... or NoShow`).
```

| Transição | Método de domínio | Guarda de estado | Quem chama (backend) | Quem aciona (frontend) |
|---|---|---|---|---|
| Criar (nasce `Pending`) | `Appointment.Create(...)` | — | `AppointmentService.CreateAsync` | `BookingFlowModal.tsx` (cliente) |
| Criar walk-in (nasce `InProgress` direto) | `Create` + `Confirm()` + `Start()` em sequência, **sem checar conflito** | Confirm/Start têm guarda individual, mas a sequência pula `HasConflictAsync` | `CreateWalkInAsync`/`ProfessionalCreateWalkInAsync` (`AppointmentService.cs:249-367`) | `AgendaPage.tsx`/`DashboardPage.tsx` (Barber) / `MinhaAreaPage.tsx` (Professional) |
| `Pending → Confirmed` | `Confirm()` | Exige `Status == Pending` | `ConfirmAsync`/`ProfessionalConfirmAsync` | `AgendaPage.tsx`, `DashboardPage.tsx` (Barber) / `MinhaAreaPage.tsx` (Professional) |
| `Confirmed → InProgress` | `Start()` | Exige `Status == Confirmed` | `StartAsync`/`ProfessionalStartAsync` | `AgendaPage.tsx` (Barber) / `AtendimentoPage.tsx` (Professional, auto-disparado ao abrir a tela se ainda `Confirmed`) |
| `InProgress → Completed` | `Complete()` | Exige `Status == InProgress` | `CompleteAsync`/`ProfessionalCompleteAsync` (grava split financeiro antes) | `AgendaPage.tsx` (Barber) / `AtendimentoPage.tsx` (Professional) |
| `* → Cancelled` | `Cancel(reason?)` | **Nenhuma** — bug confirmado (§17) | `CancelAsync` (autorização: dono cliente OU barbeiro dono) | `AgendaPage.tsx`, `DashboardPage.tsx` (Barber) / cliente via `MyAppointmentsPanel.tsx`/`AppointmentsPage.tsx` (fora do escopo desta auditoria) |
| `* → Pending` (reagendamento) | `Reschedule(newDateTime, duration)` | Nenhuma — sempre reseta pra `Pending` mesmo vindo de `Confirmed` | `RescheduleAsync` | **Nenhuma tela interna chama isso** — confirmado, é só usado no fluxo do cliente (`MyAppointmentsPanel.tsx`, `client/AppointmentsPage.tsx`). A Agenda Interna não tem função de reagendar. |
| `Pending/Confirmed/InProgress/Cancelled/NoShow → Paid` (na verdade `IsPaid=true`, não é bem um "status", é uma flag) | `MarkPaid()` | Exige `Status != Pending` e `Status not in (Cancelled, NoShow)` (guarda adicionada na correção da Entrega 2, fora do escopo original desta auditoria mas relevante — confirma que nem toda transição do domínio está desguardada) | `MarkPaidAsync` | Fluxo do cliente, não da Agenda Interna. |
| `* → NoShow` | **Não existe** | — | — | — |

**Quais telas usam qual estado**: `AgendaPage.tsx` e `DashboardPage.tsx` têm abas/filtros explícitos para `Pending`/`Confirmed`/`InProgress`/`Completed`; ambos têm rótulo visual pronto pra `NoShow` (`AgendaPage.tsx:19-26`, `DashboardPage.tsx:15-27`) sem nenhum caminho pra alcançá-lo. `MinhaAreaPage.tsx` mostra a agenda do dia do profissional com ação por status (`Pending`→"Aceitar", `Confirmed`→"Iniciar", `InProgress`→"Continuar").

---

## 7. Fluxo operacional — Cliente chega → Aguardando → Chamar → Em atendimento → Finalizado → Pagamento → Avaliação

| Etapa pedida | Existe hoje? | O que existe de mais próximo |
|---|---|---|
| Cliente chega | **Não existe** | Nenhum campo `ArrivedAt`, nenhuma ação de "marcar chegada" em nenhuma camada. |
| Aguardando | **Não existe** | Nenhum status representa "chegou e está esperando". `Confirmed` é feito antes (gestão), não no momento físico da chegada. |
| Chamar cliente | **Não existe** | Não existe fila, então não existe ação de "chamar o próximo". |
| Em atendimento | **Existe** | `InProgress`, com tela dedicada (`AtendimentoPage.tsx`) incluindo cronômetro ao vivo, venda de produto/serviço extra, split financeiro calculado em tempo real. |
| Finalizado | **Existe** | `Completed`, com modal de "quem recebeu o pagamento" (Shop/Professional/App) antes de concluir (`AtendimentoPage.tsx:972-1080`). |
| Pagamento | **Existe, mas é do fluxo do cliente, não da Agenda Interna** | `MarkPaidAsync`/`PaymentPanel.tsx` são acionados pelo cliente (Entrega 2), não pela equipe. Dentro do atendimento presencial, "quem recebeu o pagamento" é registrado como parte de `Complete()`, mas isso é sobre split de comissão, não sobre cobrar o cliente. |
| Avaliação | **Existe, mas também é do fluxo do cliente** | `Review`/`ReviewPrompt.tsx` — fora do escopo da Agenda Interna. |

**Conclusão**: o fluxo operacional pedido existe **parcialmente e de forma fragmentada** — a parte "em atendimento → finalizado" é sólida e bem construída (`AtendimentoPage.tsx` é a tela mais madura de toda a Agenda Interna), mas tudo que precede ("chegou", "aguardando", "chamar") é ausência total, e tudo que sucede (pagamento, avaliação) pertence ao fluxo do cliente, não a uma ação da equipe.

---

## 8. Recepção

| Item pedido | Status |
|---|---|
| Painel da recepção | **Não existe.** Nenhuma tela, rota ou componente com esse propósito foi encontrado. `AgendaPage.tsx`/`DashboardPage.tsx` cumprem parte desse papel (lista do dia, ações rápidas) mas são telas de gestão do barbeiro/dono, não uma tela dedicada de recepção/balcão. |
| Fila | **Não existe.** Confirmado por grep exaustivo (frontend e backend) — zero resultado pra "fila"/"queue"/"kanban" como feature (só uma string de marketing não relacionada em `CuponsPage.tsx:25`, ver relatório do agente de frontend). |
| Lista do dia | **Existe** — `AgendaPage.tsx` (dia selecionado via week-strip) e `DashboardPage.tsx` (rolling 7 dias) — mas são duas implementações **diferentes** de UX pro mesmo conceito de "escolher um dia" (ver §11, duplicação #4). |
| Próximos atendimentos | **Existe, parcial** — `ProfessionalDetailPage.tsx` mostra "Próximos atendimentos" por profissional (somente leitura, sem ação); `MinhaAreaPage.tsx` mostra a agenda do dia do próprio profissional com ações. Não existe uma visão consolidada "próximos atendimentos de todos os profissionais, em ordem de horário, com contagem regressiva" — o mais perto disso é a lista do dia do `AgendaPage.tsx`, ordenada mas sem destaque de "próximo". |
| Encaixes | **Existe, como walk-in** — `createWalkIn`/`professionalCreateWalkIn`, mas com o bug de conflito já documentado (§17) e sem conceito de fila quando não há vaga imediata. |

---

## 9. Calendário

| Item pedido | Status | Evidência |
|---|---|---|
| Visual diário | **Existe, como lista, não como grade de horário** | `AgendaPage.tsx` mostra os agendamentos do dia selecionado como uma lista vertical de cards, não uma grade com eixo de tempo (sem "9h, 9h30, 10h..." como linhas visuais). |
| Visual semanal | **Existe, como seletor, não como grade** | O "week-strip" (`AgendaPage.tsx:57-58,250-293`) é um seletor de dia dentro da semana (7 botões), não uma visão semanal com todos os dias e horários visíveis ao mesmo tempo. |
| Visual mensal | **Não existe** | Nenhuma tela mostra um mês inteiro. |
| Drag and drop | **Não existe** | Confirmado — nenhuma biblioteca de DnD (`@dnd-kit/*`, `react-beautiful-dnd`, etc.) está instalada no projeto (`package.json` não referencia nenhuma), e nenhum handler de arrastar/soltar foi encontrado em nenhuma tela de agenda. |
| Troca de horário (reagendar) | **Não existe na Agenda Interna** | `reschedule` só é chamado pelo cliente (§6) — o barbeiro/profissional não tem nenhum botão pra reagendar um atendimento a partir da Agenda Interna. |
| Troca de profissional | **Existe** | `assignProfessional`/`AssignProfessionalAsync`, acionável no modal de detalhe do `AgendaPage.tsx` — mas **sem checagem de conflito** (bug, §17): reatribuir pra um profissional já ocupado naquele horário não é impedido. |

**Conclusão**: "calendário", no sentido de uma grade visual com eixo de tempo (seja dia, semana ou mês), **não existe hoje** — o que existe são listas filtradas por dia. Isso é uma lacuna estrutural de UI, não um bug — é simplesmente uma feature ainda não construída.

---

## 10. Interface existente — todas as telas relacionadas à agenda

| Tela | Rota | Papel | Status geral |
|---|---|---|---|
| `AgendaPage.tsx` | `/agenda` | Barber | Ativa, madura, mais completa das telas de gestão do dono |
| `DashboardPage.tsx` | `/dashboard` | Barber | Ativa, parcialmente duplica `AgendaPage` (walk-in, detalhe de agendamento, criação de profissional) |
| `ConfiguracoesPage.tsx` (aba "Horários") | `/configuracoes` | Barber | Ativa, só grade geral da barbearia |
| `ProfissionaisPage.tsx` | `/profissionais` | Barber | Ativa, CRUD de equipe (não é agenda em si, alimenta os pickers de profissional) |
| `ProfessionalDetailPage.tsx` | `/profissionais/:id` | Barber | Ativa, stats + "próximos atendimentos" somente-leitura |
| `MinhaAreaPage.tsx` | `/minha-area` | Professional | Ativa, "meu dia" com ações por status + terceiro modal de walk-in |
| `AtendimentoPage.tsx` | `/atendimento/:appointmentId` | Professional | Ativa, tela mais madura tecnicamente (cronômetro, PDV, split ao vivo, modo idle/totem-like) — **não usa `<Layout>`/Navbar**, inconsistente com o resto das rotas internas |
| `GanhosPage.tsx` | `/meus-ganhos` | Professional | Ativa, analytics derivado de agendamentos, com métricas client-side heurísticas (não autoritativas) |
| `OnboardingWizard.tsx` (componente, não rota própria) | usado durante onboarding | Barber (novo cadastro) | Ativa, tem sua própria implementação paralela de "salvar horário semanal" |

**Nenhuma tela abandonada/morta foi encontrada** no sentido de "página inteira sem rota" — todas as 8 rotas acima estão registradas em `App.tsx` e são alcançáveis. O código morto encontrado é **dentro** dessas telas (queries não usadas, modais duplicados), não telas inteiras órfãs — ver §11.

---

## 11. Código morto

| Achado | Local | Detalhe |
|---|---|---|
| Query `allAppts` nunca lida | `DashboardPage.tsx:96-100` | `useQuery(['barber-appointments-all'], ...)` roda a cada 15s, resultado nunca referenciado no resto do arquivo (955 linhas, confirmado por leitura completa) — requisição de rede desperdiçada. |
| `NoShow` estilizado sem ação que o dispare | `AgendaPage.tsx:19-26`, `DashboardPage.tsx:15-27` | Rótulo/cor prontos pra um status inatingível (§6). |
| Três implementações independentes de modal de walk-in | `AgendaPage.tsx:1108-1225`, `DashboardPage.tsx:603-716`, `MinhaAreaPage.tsx:354-431` | Nenhuma compartilha componente; a de `MinhaAreaPage` usa endpoint diferente (`professionalCreateWalkIn`) e navega pra `/atendimento/:id` ao concluir, as outras duas ficam na mesma tela — comportamento inconsistente entre si além da duplicação de código. |
| Duas implementações de "salvar horário semanal" | `ConfiguracoesPage.tsx:131-141` (constantes `DAYS`, `:31-39`) e `OnboardingWizard.tsx:258-265` (constantes `WEEK_DAYS`, separadas) | Mesma feature, dois códigos de dia-da-semana diferentes, dois formatos de payload montados independentemente. |
| Dois formulários de criar profissional | `ProfissionaisPage.tsx:143-241` (completo, com comissão) e `DashboardPage.tsx:718-793` ("Novo Profissional" rápido, sem campos de comissão) | Profissional criado pelo atalho do Dashboard não define comissão explicitamente — inconsistência funcional, não só duplicação de código. |
| Nenhum componente de calendário/card de agendamento compartilhado | confirmado via `Glob` em `src/components/**` | Cada tela reimplementa sua própria lista/dia-strip do zero — não é "código morto" no sentido clássico, mas é a causa raiz das duplicações acima. |
| `BreakStartMinutes`/`BreakEndMinutes` | `Availability.cs:15-16` | Colunas no banco sem nenhum setter em `Create()`/`Update()` — dado morto por construção, nunca gravável nem lido no cálculo de slots. |
| Rate limiter "fixed" nunca aplicado a nenhum endpoint | `Program.cs:92-103` | `AddRateLimiter` com política nomeada `"fixed"`, mas grep confirma **zero** uso de `[EnableRateLimiting("fixed")]`/`RequireRateLimiting` em toda a solução — middleware registrado, política morta. Relevante porque um futuro endpoint público de totem/kiosk precisaria disso de verdade, e hoje não está protegendo nada, nem mesmo `GET /appointments/slots` que já é público. |
| `DayOff` sem nenhuma API | `BarberShop.Domain/Entities/Availability.cs:49-66` (entidade), tabela `DaysOff` no banco | Entidade e tabela existem, zero controller/endpoint em qualquer lugar do backend a expõe — órfã de ponta a ponta. |

Nenhuma rota morta, nenhum hook definido-e-nunca-usado (além da query `allAppts` acima) foi encontrado nas telas de agenda.

---

## 12. Permissões — quem pode fazer o quê

| Ação | Endpoint | Papel exigido |
|---|---|---|
| Confirmar | `PUT /appointments/{id}/confirm` | `Barber` |
| Confirmar (variante) | `PUT /appointments/{id}/professional-confirm` | `Professional` |
| Iniciar | `PUT /appointments/{id}/start` | `Barber` |
| Iniciar (variante) | `PUT /appointments/{id}/professional-start` | `Professional` |
| Concluir | `PUT /appointments/{id}/complete` | `Barber` |
| Concluir (variante) | `PUT /appointments/{id}/professional-complete` | `Professional` |
| **Cancelar** | `PUT /appointments/{id}/cancel` | **Nenhum papel específico** — só `[Authorize]` genérico na classe; autorização real (dono cliente OU barbeiro dono) é checada dentro de `CancelAsync`, não no atributo do controller. |
| **Reagendar** | `PUT /appointments/{id}/reschedule` | **Nenhum papel específico**, mesma observação acima — checagem de dono dentro do serviço. |
| Bloquear agenda | — | **Não existe ação nem endpoint** (§2, §3). |
| Editar férias | — | **Não existe ação nem endpoint** (§2). |
| Alterar profissional (reatribuir) | `PUT /appointments/{id}/professional` | `Barber` — **sem checagem de conflito** (bug, §17). |
| Mover horário | — | **Não existe na Agenda Interna** (só reagendar do lado do cliente, sem papel restrito). |
| Criar walk-in | `POST /appointments/walkin` | `Barber` |
| Criar walk-in (variante) | `POST /appointments/professional-walkin` | `Professional` |
| Editar grade geral (`GET`/`PUT /availability`) | — | `Barber` (toda a classe `AvailabilityController` é `[Authorize(Roles="Barber")]`) |
| Editar grade individual do profissional | — | **Não existe endpoint** — não há o que autorizar ainda. |

**Achado de segurança lateral, fora do escopo desta auditoria mas relevante**: `Cancel` e `Reschedule` são os **únicos dois endpoints de mutação de agendamento sem `[Authorize(Roles=...)]` explícito** — qualquer usuário autenticado (inclusive `Client`, inclusive `Admin`) pode chamar essas rotas; a única barreira é a checagem de dono dentro do método de serviço. Isso funciona hoje (a checagem interna é sólida, confirmada por teste automatizado na Entrega 2 — `Cancel_ClienteQueNaoEDono_LancaUnauthorized`), mas é uma inconsistência de padrão em relação a todos os outros endpoints do mesmo controller, que preferem `[Authorize(Roles=...)]` explícito. Registro apenas — não é bug funcional, é um desvio de padrão que vale nivelar no futuro.

---

## 13. Banco de dados

### Tabelas relevantes (schema atual, pós-Entrega 1)

**`Appointments`** — 27 colunas (id, cliente, barbearia, serviço, profissional opcional, datas, status, financeiro, cupom, etc.). Índices: `BarberProfileId`, `ClientProfileId`, `ProfessionalId`, `ServiceId` (todos simples, não compostos) e `UserCouponId` (único). **Nenhum índice composto contra double-booking** — a proteção real é a transação serializável na criação (Entrega 1), não uma constraint de banco.

**`Availabilities`** — `Id`, `BarberProfileId`, `ProfessionalId` (nullable, **sem FK formal** — confirmado em comentário do próprio código, `AppDbContext.cs:149-150`), `DayOfWeek`, `StartTime`, `EndTime`, `BreakStartMinutes`/`BreakEndMinutes` (mortos, §11), `SlotIntervalMinutes`, `IsWorking`. Índice composto `(BarberProfileId, ProfessionalId, DayOfWeek)` — **não único**, então o schema não impede duas linhas conflitantes pro mesmo profissional/dia.

**`DaysOff`** — `Id`, `AvailabilityId`, `BarberProfileId`, `ProfessionalId` (nullable), `Date`, `Reason`. Índice composto `(BarberProfileId, ProfessionalId, Date)`, também não único. `BarberProfileId`/`ProfessionalId` aqui **não têm FK própria** — só `AvailabilityId` tem relação formal (`OnDelete: Cascade`).

**`Professionals`** — índice em `UserId`, **não único** — schema permite tecnicamente múltiplos vínculos por usuário (consistente com a decisão registrada na Entrega 1 de não bloquear isso no banco).

**`BarberProfiles`** — sem nenhuma coluna de horário/feriado/fechamento (§3). Índice único em `UserId` (1 barbearia por dono, ao contrário de `Professional`).

### Constraints e integridade

- `Appointment.ProfessionalId`: FK real, `OnDelete: SetNull` — deletar um profissional não deleta o histórico de agendamentos, só desvincula.
- `Availability.ProfessionalId` e `DayOff.ProfessionalId`/`BarberProfileId`: **FKs lógicas, não formais** — nada no banco impede um valor órfão (ex.: apontar pra um `Professional.Id` que não existe mais). Risco baixo na prática (nada no código de aplicação cria esses valores fora de um `Professional`/`BarberProfile` real), mas é uma lacuna de integridade referencial real.

### Campos preparados para a agenda que ainda faltam

- `Appointment.ArrivedAt` (nullable) — check-in, não existe.
- Alguma entidade `QueueEntry`/fila — não existe.
- `DayOff` com `DateFrom`/`DateTo` (ou uma segunda entidade `Vacation`) — pra suportar férias como intervalo, não só data única.
- Alguma entidade `Block`/`ScheduleBlock` — pra bloqueio de intervalo de horário específico (reunião, etc.), distinto de dia inteiro fechado.
- Índice único (ou verificação de aplicação equivalente) em `Availabilities (BarberProfileId, ProfessionalId, DayOfWeek)` — hoje permite duplicata.

Nenhuma dessas mudanças exige alterar coluna existente — todas são aditivas (nova tabela ou nova coluna nullable), consistente com o padrão já usado na migration da Entrega 1.

---

## 14. API — inventário completo de endpoints relacionados à agenda

### `AppointmentsController.cs` (`/api/appointments`)

| Verbo + Rota | Papel | Quem usa (frontend) |
|---|---|---|
| `POST /` | `Client` | `BookingFlowModal.tsx` (fora do escopo) |
| `POST /walkin` | `Barber` | `AgendaPage.tsx`, `DashboardPage.tsx` |
| `GET /{id}` | qualquer autenticado | não localizado nenhum caller no frontend (possível endpoint sem consumidor ativo — candidato a verificar em auditoria futura, não confirmado como morto porque poderia ser usado por integração externa) |
| `GET /my` | `Client` | fora do escopo (cliente) |
| `GET /barber` | `Barber` | `AgendaPage.tsx`, `DashboardPage.tsx` |
| `GET /barber/pending` | `Barber` | `DashboardPage.tsx` |
| `GET /slots` | público | `BookingFlowModal.tsx` (fora do escopo) |
| `PUT /{id}/confirm` | `Barber` | `AgendaPage.tsx`, `DashboardPage.tsx` |
| `PUT /{id}/start` | `Barber` | `AgendaPage.tsx` |
| `PUT /{id}/complete` | `Barber` | `AgendaPage.tsx` |
| `POST /{id}/sell` | `Barber` | `AgendaPage.tsx` (PDV) |
| `DELETE /{id}/sell/{itemId}` | `Barber` | `AgendaPage.tsx` |
| `PUT /{id}/professional` | `Barber` | `AgendaPage.tsx` |
| `PUT /{id}/cancel` | qualquer autenticado (checagem interna) | `AgendaPage.tsx`, `DashboardPage.tsx`, + fluxo cliente |
| `PUT /{id}/reschedule` | qualquer autenticado (checagem interna) | só fluxo cliente — **nunca usado pela Agenda Interna** |
| `PUT /{id}/pay` | `Client` | fora do escopo |
| `POST /professional-walkin` | `Professional` | `MinhaAreaPage.tsx` |
| `GET /professional/me` | `Professional` | `MinhaAreaPage.tsx`, `AtendimentoPage.tsx` |
| `PUT /{id}/professional-confirm` | `Professional` | `MinhaAreaPage.tsx` |
| `PUT /{id}/professional-start` | `Professional` | `AtendimentoPage.tsx` (auto-disparado) |
| `PUT /{id}/professional-complete` | `Professional` | `AtendimentoPage.tsx` |
| `POST /{id}/professional-sell` | `Professional` | `AtendimentoPage.tsx` |
| `DELETE /{id}/professional-sell/{itemId}` | `Professional` | `AtendimentoPage.tsx` |
| `POST /{id}/professional-sell-service` | `Professional` | `AtendimentoPage.tsx` |

### `AvailabilityController.cs` (`/api/availability`) — toda a classe `[Authorize(Roles="Barber")]`

| Verbo + Rota | Descrição |
|---|---|
| `GET /` | Grade geral da barbearia (`ProfessionalId == null`) — usado por `ConfiguracoesPage.tsx` via chamada crua `api.get('/availability')` (não existe `availabilityApi` dedicada em `services.ts`, ver §11 equivalente no relatório de frontend). |
| `PUT /` | Substitui a grade geral inteira (deleta+recria linhas `ProfessionalId == null`). |

**Duplicação de rota pública equivalente**: `GET /api/barbers/{id}/availability` (`BarbersController.cs:118-126`, anônimo) retorna a coleção completa de `Availabilities` sem filtrar `ProfessionalId == null` — ou seja, se um dia existir override individual, esse endpoint público vazaria a grade individual junto (comportamento a revisar quando a Tarefa de disponibilidade individual for implementada).

### `ProfessionalsController.cs` (`/api/professionals`) — pontos relevantes à agenda

`GET /my` (Barber), `GET /{id}/stats` (Barber ou o próprio Professional), `GET /me` (Professional), `PUT /me/goal`/`PUT /{id}/goal`, `GET/POST/PUT/DELETE /{id}/photos`, `POST /{id}` access (criar/resetar login) — nenhum desses é "agenda" propriamente, mas alimentam as telas que a compõem (picker de profissional, meta exibida na Agenda). Lista completa com todas as rotas de comissão/financeiro no relatório de apoio do agente de backend (fora do essencial pra este documento).

### Endpoints que **não existem** e seriam necessários pra fechar os itens desta auditoria

- Qualquer coisa em `/availability` para grade **individual** de profissional (o `PUT` atual só mexe na geral).
- Qualquer coisa para `DayOff` (criar, listar, remover) — hoje zero API.
- `PUT /appointments/{id}/no-show` (ou equivalente) — pra dar vida ao enum.
- Qualquer coisa de fila (`/queue/*`) — não existe.
- Qualquer coisa de check-in (`/appointments/{id}/checkin` ou similar) — não existe.
- Qualquer coisa pública de totem — não existe.

---

## 15. Performance

- **N+1 não identificado** nas consultas de agenda — `GetByBarberAsync`/`GetByProfessionalAsync` (`AppointmentRepository.cs`) usam `.Include(...)` explícito pra `ClientProfile.User`, `Service`, `UpsellItems`, `Professional`, evitando lazy-loading disperso.
- **Polling, não tempo real**: `AgendaPage.tsx` (`refetchInterval: 20000`), `DashboardPage.tsx` (`refetchInterval: 30000`), `MinhaAreaPage.tsx`/`AtendimentoPage.tsx` (`refetchInterval: 15000/30000`) — cada tela reconsulta o backend em intervalo próprio e diferente, sem nenhum mecanismo de push (WebSocket/SignalR/SSE). Pra uma barbearia com poucos funcionários simultâneos isso é aceitável, mas não escala bem se a visão de "chegou um agendamento novo" precisar aparecer instantaneamente em múltiplas telas ao mesmo tempo (recepção + profissional, por exemplo) — fica sujeito à latência do intervalo de poll mais lento entre as telas abertas.
- **Query dead/desperdiçada**: `allAppts` em `DashboardPage.tsx` (§11) roda a cada 15s sem uso — é overhead de rede/servidor puro, sem benefício.
- **`GetAvailableSlotsAsync` com "qualquer profissional"** (Entrega 1) faz uma consulta de disponibilidade + uma consulta de agendamentos **por profissional ativo**, dentro de um loop (`AppointmentService.cs:695-709`) — não é N+1 clássico (não é 1 query pra listar + N pra detalhar), mas é O(profissionais ativos) consultas ao banco por cada chamada de slots. Pra uma barbearia com poucos profissionais (o caso real de uso da Flow) isso é irrelevante; se o produto crescer pra equipes de dezenas de profissionais, valeria revisar pra uma única query agregada.
- **Cache**: nenhuma camada de cache de servidor (Redis, memory cache) foi encontrada relacionada a disponibilidade/agenda — cada request recalcula do zero. React Query no frontend cobre cache client-side por sessão, mas não é compartilhado entre usuários/dispositivos.
- **Índices simples, não compostos, em `Appointments`** (§13) — consultas por `BarberProfileId + ScheduledAt` (o padrão mais comum, usado em `GetByBarberAsync`) não têm um índice composto dedicado; dependem do índice simples em `BarberProfileId` mais um filtro de data aplicado depois. Pra o volume atual (uma barbearia, um dia por vez) isso não é gargalo mensurável, mas é um candidato natural de índice composto (`BarberProfileId, ScheduledAt`) se o volume de agendamentos históricos crescer muito.

---

## 16. UX — experiência atual

- **Duas UX diferentes pro mesmo conceito de "escolher um dia"**: week-strip fixo de segunda a domingo (`AgendaPage.tsx`) vs. rolling 7-dias-a-partir-de-hoje (`DashboardPage.tsx`) — um barbeiro que navega entre as duas telas precisa reaprender o controle.
- **Três fluxos de walk-in com comportamento final diferente**: dois ficam na mesma tela após criar (`AgendaPage`/`DashboardPage`), um navega pra outra rota (`MinhaAreaPage` → `/atendimento/:id`) — inconsistente sem necessidade aparente (o walk-in do profissional já nasce `InProgress`, faria sentido nas outras duas telas também levar direto pro atendimento, mas não leva).
- **Métricas "estimadas" misturadas com dados reais sem aviso visual**: `GanhosPage.tsx` mostra taxa de ocupação e projeção de 7 dias calculadas com heurísticas client-side (35min médio por serviço, 8h de jornada, hardcoded) ao lado de números reais vindos do backend — sem nenhuma distinção visual ("estimado" vs. "real"), risco de o barbeiro tratar uma estimativa grosseira como dado confiável.
- **Erro de disponibilidade engolido silenciosamente**: se `GET /availability` falhar, `ConfiguracoesPage.tsx` cai pra um horário padrão hardcoded sem avisar — o barbeiro pode achar que está vendo o horário real cadastrado quando na verdade é um fallback de erro.
- **Sem indicação visual de "próximo atendimento"**: nem `AgendaPage` nem `MinhaAreaPage` destacam qual é o próximo compromisso — é preciso ler a lista inteira.
- **Reagendamento inacessível pela equipe**: se um cliente pede pra reagendar por telefone, a equipe não tem botão pra fazer isso pela Agenda Interna — teria que orientar o cliente a fazer pelo próprio app (`/appointments`), o que é indireto pra uma situação presencial/telefônica comum.
- **Senha de acesso do profissional exibida em texto puro** (`ProfessionalDetailPage.tsx:376,424`, `type="text"` em vez de `type="password"`) — não é bug funcional, mas é uma escolha de UX que expõe a senha na tela por padrão.

---

## 17. Arquitetura — a fundação suporta uma agenda profissional completa?

**Resposta direta**: a fundação de **disponibilidade e conflito** (o motor construído na Entrega 1) já suporta o essencial de uma agenda profissional completa — grade por profissional, autoatribuição, transação segura contra corrida. **Não é necessário reescrever nem alterar essa fundação.** O que falta é aditivo: novas telas, novos endpoints, e (em menor medida) novas tabelas — nunca uma migration destrutiva sobre o que já existe.

Onde a fundação **precisa crescer** (não trocar, crescer):

1. **Disponibilidade individual precisa de API de escrita.** Motivo: hoje só existe leitura/escrita da grade geral (`AvailabilityController`); o dado por profissional já existe no schema mas está inacessível. Impacto de não resolver: qualquer barbearia com profissionais em horários diferentes não consegue configurar isso, mesmo que o motor de cálculo (Entrega 1) já saiba lidar com isso corretamente se o dado existisse. Melhor solução: estender `AvailabilityController` (ou criar `ProfessionalAvailabilityController` dedicado) com `GET/PUT /professionals/{id}/availability`, reaproveitando a mesma validação e o mesmo padrão de "deleta e recria" já usado pra grade geral.

2. **`DayOff` precisa de API completa.** Motivo: existe no domínio e no banco, zero acesso. Impacto: folga/férias não pode ser cadastrada por ninguém hoje, mesmo que o motor de disponibilidade (`IsOnDayOffAsync`) já saiba respeitá-la se existisse. Melhor solução: `DayOffController` novo (ou endpoints dentro de `AvailabilityController`) com CRUD simples, e — se férias como intervalo for priorizado — um campo `DateTo` opcional em `DayOff` (migration aditiva, nullable) em vez de criar uma segunda entidade.

3. **Chegada/check-in, fila e totem são caso de uso novo, não extensão de fundação existente.** Motivo: nenhuma camada tem qualquer traço desses conceitos. Impacto: são as três peças que mais distanciam o produto da "recepção física completa" pedida na visão. Melhor solução: novas entidades aditivas (`Appointment.ArrivedAt` nullable; `QueueEntry` nova tabela reaproveitando o formato do `CreateWalkInAppointmentDto` já existente), novos endpoints isolados (nunca reaproveitando os endpoints de staff pro totem, por segurança), sem tocar em `Appointment`/`Availability`/`DayOff` existentes além da coluna nova.

4. **Guardas de estado faltando são bugs de lógica, não de arquitetura.** `Cancel()` sem guarda e walk-in sem checagem de conflito (§17.1 abaixo) são consertos pontuais dentro do domínio/serviço já existentes — não exigem nenhuma mudança estrutural.

5. **Calendário visual (dia/semana/mês) e drag-and-drop são 100% frontend.** Não exigem mudança de backend além, possivelmente, de um endpoint que devolva o range de dias de uma vez (hoje `GetBarberAsync` já aceita `date`, mas é chamado um dia de cada vez — uma visão semanal/mensal eficiente pediria buscar o range inteiro numa chamada só, o que é uma extensão pequena do repositório, não uma mudança de modelo).

### 17.1 Bugs reais confirmados nesta auditoria (não são falta de arquitetura — são lacunas de validação em código já existente)

- **`Appointment.Cancel()` sem guarda de estado** (`Appointment.cs:74-79`) — permite cancelar um atendimento `Completed`, criando um estado logicamente inconsistente (cancelado com split financeiro já gravado). Correção: adicionar guarda tipo `if (Status == Completed) throw ...`, seguindo o mesmo padrão já usado em `Confirm()`/`Start()`/`Complete()`/`MarkPaid()` (que já ganhou guarda na correção da Entrega 2).
- **Walk-in pula checagem de conflito** (`CreateWalkInAsync`/`ProfessionalCreateWalkInAsync`, `AppointmentService.cs:249-367`) — chama `Confirm()`+`Start()` em sequência sem nunca consultar `HasConflictAsync`. Dois walk-ins pro mesmo profissional em sequência rápida podem ambos ficar `InProgress` simultaneamente, sem nenhum aviso. Correção: chamar `HasConflictAsync(barber.Id, professionalId, now, now+duration, null, ct)` antes do `Confirm()`, seguindo exatamente o padrão já usado em `CreateAsync`.
- **`AssignProfessionalAsync` sem checagem de conflito** (`AppointmentService.cs:369-395`) — reatribuir manualmente um agendamento pra um profissional já ocupado naquele horário não é impedido. Mesma correção de padrão: checar `HasConflictAsync` antes de `AssignProfessional`.

Nenhum desses três bugs foi introduzido pelas Entregas 1/2 nem por esta auditoria — todos já existiam antes e foram apenas re-confirmados, por leitura direta do código atual, como ainda presentes.

---

## 18. Ordem recomendada de implementação

A ordem abaixo prioriza: (a) consertar bugs reais em código que já está em produção antes de construir em cima dele; (b) fechar lacunas pequenas e isoladas antes de features grandes; (c) só entrar em fila/chegada/totem depois que a base (disponibilidade individual + bugs) estiver sólida, porque esses três dependem de decisões de produto (privacidade do totem) e de notificação confiável, exatamente como já registrado na auditoria anterior desta jornada.

1. **Corrigir os 3 bugs de conflito/guarda de estado** (`Cancel()`, walk-in, `AssignProfessionalAsync`) — risco baixo, isolado, não depende de nada, protege dado que já está em produção.
2. **API de disponibilidade individual por profissional** (`GET/PUT /professionals/{id}/availability`) — o dado já existe no schema desde a Entrega 1, é a peça que mais destrava valor com menos esforço novo.
3. **Tela de configuração de horário individual** (em `ProfessionalDetailPage.tsx` ou `ConfiguracoesPage.tsx`) — consome o endpoint do item 2.
4. **API de `DayOff`** (CRUD) — entidade já existe, zero acesso hoje; base pra folga E pra bloqueio/férias.
5. **Tela de folga/bloqueio pontual** — consome o item 4. Nesse ponto, avaliar se vale adicionar `DateTo` em `DayOff` pra cobrir férias como intervalo (migration pequena e aditiva) antes de construir a tela, pra não ter que refazer a UI depois.
6. **Consolidar as duplicações já existentes** (unificar os 3 modais de walk-in num componente reaproveitável entre `AgendaPage`/`DashboardPage`/`MinhaAreaPage`; unificar as 2 implementações de "salvar horário semanal"; unificar os 2 formulários de criar profissional) — antes de adicionar calendário visual e fila em cima de uma base ainda duplicada, o retrabalho só cresceria.
7. **`MarkNoShow`** (método de domínio + endpoint + botão) — pequeno, isolado, dá vida a um status já modelado e já estilizado no front.
8. **Calendário visual — visão diária com grade de horário** (substituindo a lista atual do `AgendaPage.tsx` por uma grade com eixo de tempo) — mudança de UI relevante, mas puramente frontend, sem depender dos itens de fila/totem.
9. **Calendário visual — visão semanal e mensal**.
10. **Drag-and-drop** (mover agendamento arrastando, dentro da grade já construída no item 8) — depende do item 8 existir primeiro.
11. **Chegada/check-in** (`Appointment.ArrivedAt` + ação de marcar chegada) — faz mais sentido depois do item 7 (NoShow), pra não confundir os dois conceitos na mesma leva de trabalho.
12. **Painel de recepção** — consolida numa tela só o que hoje está espalhado (lista do dia + próximos atendimentos + chegada), usando os itens 8 e 11 como base.
13. **Fila presencial (walk-in com espera)** — depende dos itens 1 (conflito corrigido) e 12 (painel de recepção) existirem primeiro; reaproveita o formato do `CreateWalkInAppointmentDto` já existente, conforme já detalhado na auditoria anterior desta jornada.
14. **Totem público** (fluxo "tenho horário" + fluxo "não tenho horário") — o item mais arriscado e mais dependente de decisão de produto (privacidade da busca por telefone, escopo de dado exposto); depende dos itens 1, 11 e 13 estarem prontos, e precisa de validação explícita com o Rafael antes de qualquer linha de código, exatamente como já registrado na auditoria funcional anterior.
15. **Fila de cancelamento / lista de espera** — depende de notificação confiável (WhatsApp hoje é best-effort) e dos itens 1 e 13; fica por último por ser o que tem menos urgência de produto entre tudo que falta.

Essa ordem minimiza retrabalho porque: nenhuma tela de calendário visual (8-10) é construída antes das duplicações serem resolvidas (6), nenhuma fila (13) é construída antes do conflito de walk-in estar corrigido (1) e do painel de recepção existir (12), e o totem (14) — o item de maior risco/exposição — fica propositalmente por último, depois de tudo que ele reaproveita já estar maduro.

---

## 19. Confirmação — nada foi implementado

Nenhum arquivo de código foi criado, editado ou removido durante esta auditoria. Nenhuma migration foi criada ou aplicada. Nenhum endpoint foi criado. Nenhuma tela foi modificada. Nenhum componente foi escrito. As duas chamadas de agente (`Explore`) desta auditoria foram exclusivamente de leitura (`Read`/`Grep`/`Glob`) — confirmado pelas ferramentas disponíveis a elas (sem `Edit`/`Write`). Todo o conteúdo deste documento é observação do estado atual do repositório, não uma proposta de código.

---

## Matriz de capacidades — Agenda Interna

| Capacidade | Existe | Funciona | Falta conectar | Falta construir | Prioridade sugerida |
|---|---|---|---|---|---|
| Confirmar/iniciar/concluir atendimento | Sim | Sim | — | — | — (já entregue) |
| Walk-in / atendimento avulso | Sim | Sim, com bug de conflito | Checagem de conflito | — | Alta (item 1) |
| PDV (venda de produto/serviço durante atendimento) | Sim | Sim | — | — | — (já entregue) |
| Split financeiro / comissão | Sim | Sim | — | — | — (já entregue) |
| Reatribuir profissional | Sim | Sim, com bug de conflito | Checagem de conflito | — | Alta (item 1) |
| Cancelar atendimento | Sim | Sim, com bug de guarda de estado | Guarda contra cancelar `Completed` | — | Alta (item 1) |
| Grade semanal da barbearia | Sim | Sim | — | — | — (já entregue) |
| Grade semanal individual por profissional | Parcial (schema pronto) | Não | API de escrita + tela | — | Alta (itens 2-3) |
| Múltiplos períodos / intervalo de almoço | Não (coluna morta) | Não | — | Lógica + UI | Baixa |
| Folga pontual (`DayOff`) | Parcial (schema pronto, zero API) | Não | API + tela | — | Alta (itens 4-5) |
| Férias (intervalo de datas) | Não | Não | — | Campo novo + UI | Média (item 5) |
| Bloqueio de intervalo de horário | Não | Não | — | Entidade nova + UI | Média/Futuro |
| Feriados / fechamento excepcional | Não | Não | — | Reaproveita `DayOff` uma vez com API | Média (junto do item 4-5) |
| No-show | Parcial (enum órfão) | Não | Método + endpoint + botão | — | Média (item 7) |
| Reagendar pela Agenda Interna | Não (só existe pro cliente) | — | Botão + reuso do endpoint já existente | — | Baixa/Média |
| Calendário visual diário (grade) | Não | — | — | Tela nova | Média (item 8) |
| Calendário visual semanal/mensal | Não | — | — | Tela nova | Média (item 9) |
| Drag and drop | Não | — | — | Feature nova | Média (item 10) |
| Chegada/check-in | Não | — | — | Campo + ação + tela | Média (item 11) |
| Painel de recepção consolidado | Não | — | — | Tela nova | Média (item 12) |
| Fila presencial (walk-in com espera) | Não | — | — | Entidade + fluxo | Baixa/Futuro (item 13) |
| Totem público | Não | — | — | Endpoints públicos + UI | Futuro (item 14), exige decisão de produto |
| Fila de cancelamento / lista de espera | Não | — | — | Entidade + fluxo | Futuro (item 15) |
