# Entrega 3 — Bloco 3 — Auditoria Técnica do Calendário Visual

**Status da Operação do Dia:** concluída e validada (Blocos 2.8–2.16 + validação cruzada dos 5 cenários dono→recepção→profissional). Nada nesta auditoria propõe alterar essas funcionalidades.

**Escopo deste documento:** diagnóstico técnico puro. Nenhuma linha de código foi escrita ou alterada nesta etapa.

---

## 1. Arquitetura atual — o que já existe hoje

Não existe hoje **nenhuma grade visual de calendário** no projeto — nem diária, nem semanal, nem mensal. As duas telas que mais se aproximam de "agenda" do lado do dono são listas de agendamentos de **um dia por vez**, com dois mecanismos de seleção de dia diferentes entre si:

### `AgendaPage.tsx` (`/agenda`, role Barber)
- Navegação por **tira semanal**: `weekStart` + `selectedDay`, com chips `SEG…DOM` dentro de uma janela de 7 dias navegável (`subWeeks`/`addWeeks`).
- Abaixo, **abas de status** (Pendente/Confirmado/Em atendimento/Concluído) que apenas filtram a lista já carregada — não são "colunas" de um kanban, é um filtro client-side sobre `appts`.
- Busca de dados: `appointmentsApi.getBarber(dataSelecionada)` — **um dia por chamada**, `refetchInterval: 20000`.
- A aba "Concluído" tem um mini-gráfico de barras ad-hoc (CSS/`motion.div`, não é componente reutilizável).
- É uma **lista vertical de cards**, sem eixo de tempo nem grade dia×hora.

### `DashboardPage.tsx` (`/dashboard`, role Barber)
- Tem sua própria sub-aba "Agenda", com seletor de **7 dias fixos a partir de hoje** (não navega semana anterior).
- Toggle `cards`/`list` — o modo lista usa uma **`AppointmentRow` local duplicada** dentro do próprio arquivo (não é o componente compartilhado `components/appointments/AppointmentRow.tsx` usado em Recepção/Minha Agenda).
- Segunda sub-aba "Aguardando aprovação" via `appointmentsApi.getPending()`, reaproveitando a mesma `AppointmentRow` local.
- Também busca por **dia único**.

### `AtendimentoPage.tsx`
Confirmado: tela de PDV do atendimento em andamento, sem qualquer relação com calendário/grade — fica de fora do escopo do Bloco 3 por completo.

**Leitura geral:** as duas telas do dono resolvem "ver a agenda" da mesma forma primitiva — escolher um dia, buscar aquele dia, listar. Nenhuma delas tem o conceito de "grade visual com múltiplos dias simultâneos" que o Bloco 3 pretende construir. Isso é bom (não há nada a desmontar) e ruim (não há nada pronto a herdar em termos de grade) ao mesmo tempo.

---

## 2. Reaproveitamento possível / Componentes existentes

### Diretamente reaproveitáveis (Operação do Dia)
- `components/appointments/AppointmentRow.tsx`, `AppointmentSection.tsx`, `AppointmentActionButton.tsx`, `AppointmentStatusBadge.tsx` — já responsivos (mobile 3-linhas / desktop 1-linha), já usados por Recepção e Minha Agenda. O calendário pode (e deve) usar `AppointmentStatusBadge` para colorir eventos e `AppointmentActionButton` para ações de card/popover, mantendo o mesmo vocabulário visual.
- `utils/appointmentTime.ts` (`timeLabel`, `agoLabel`, `getWaitingDuration`, `getDelayDuration`, `getOperationalPriority`, `sortByOperationalPriority`) — mesma lógica de tempo/prioridade, sem replicar.
- `WalkInModal.tsx` (contextos `Reception`/`Professional`) — se o calendário permitir criar um walk-in/encaixe clicando num slot vazio, é este modal que deve abrir, não um quarto criado do zero.
- `RescheduleModal.tsx` — mesmo raciocínio: se o clique-para-reagendar do calendário abrir um modal (em vez de já fazer o reschedule via drag no Bloco 3.4), deve ser este.

### Ponto de partida visual (não estrutural)
- `WeeklyAvailabilityEditor.tsx` — é uma **pilha vertical de cards por dia da semana**, não uma grade 2D dia×hora. Não dá pra "aproveitar o grid" porque ele não existe ali; mas o estilo visual (cards de vidro, badges de estado "Aberto/Fechado/Personalizado/Herdado", cores por estado) é uma referência estética consistente que vale seguir na nova grade, para não introduzir uma quarta linguagem visual no produto.

### Duplicação já existente que o Bloco 3 NÃO deve aumentar
- `DashboardPage.tsx` tem sua própria `AppointmentRow` local, diferente da compartilhada. Isso já é uma duplicação **anterior** ao Bloco 3 (rastreada como Bloco 4.21/4.23 na lista de pendências) — o Bloco 3 não deve criar uma quinta variante; se o calendário precisar de um card de evento, deve nascer como uma variante/composição do `AppointmentRow` compartilhado, não como código novo solto.

### Bibliotecas
- **`react-calendar` (^6.0.1) está instalada mas nunca importada em nenhum arquivo do projeto** — é peso morto hoje. É uma lib de *date picker* (selecionar uma data num popup), não um scheduler de eventos — não resolve grade semanal/mensal com agendamentos posicionados por hora. Não recomendo usá-la para o Bloco 3; ou vira o *date picker* de navegação (se for mais simples que reescrever o seletor de dia atual) ou deve ser removida como código morto (Bloco 4.23).
- **Nenhuma biblioteca de calendário/scheduler completo** (FullCalendar, react-big-calendar) está instalada.
- **Nenhuma biblioteca de drag-and-drop** está instalada — vai precisar ser escolhida e adicionada só no Bloco 3.4.
- `date-fns` ^4.4.0 já é o padrão de manipulação de datas do projeto (usado em `AgendaPage`/`DashboardPage`/`utils/appointmentTime.ts`) — deve continuar sendo a única lib de datas usada, sem introduzir uma segunda (ex.: day.js, luxon) por conveniência pontual.
- `recharts` existe mas é só para gráficos financeiros — sem relação com o calendário.

---

## 3. APIs existentes

`appointmentsApi` (`src/api/services.ts`) hoje cobre toda a Operação do Dia (confirmar, check-in, chamar, iniciar, concluir, NoShow, walk-in, reagendar, trocar profissional — dos dois lados, dono/recepção e profissional), mas **todo endpoint de listagem aceita apenas uma `date` única, nunca um range**:

| Endpoint | Parâmetro de data |
|---|---|
| `GET /appointments/barber` | `date` única (opcional) |
| `GET /appointments/professional/me` | `date` única (opcional) |
| `GET /appointments/queue` | `date` única (opcional) |
| `GET /appointments/slots` | `date` única (obrigatória) |

**Não existe hoje nenhum endpoint de range de datas para agendamentos.** O único precedente de "range" no backend é `professionalsApi.getEarnings(id, from, to)`/`getFinancialSummary(from, to)` — mas são relatórios financeiros agregados, não listagem de agendamentos individuais; não servem de modelo direto (não devolvem os campos operacionais — `operationalStage`, `arrivedAt`, `calledAt` — que o calendário precisa para colorir/badge os eventos).

`reschedule(id, newScheduledAt)` recebe só o novo horário; trocar de profissional é uma chamada separada (`assignProfessional`). Relevante para o Bloco 3.4 (drag-and-drop): mover um card de um dia/hora para outro é 1 chamada; mover para outro profissional é outra chamada — não existe uma única chamada "mover para X profissional em Y horário".

`DayOff`/`ScheduleBlock` — ao contrário dos agendamentos, **já vêm sem filtro de data nenhum** (a lista inteira, passada e futura). Isso é uma vantagem: o frontend pode filtrar client-side por período visível sem precisar de endpoint novo, pelo menos enquanto o volume for baixo.

---

## 4. Modelos — limitações estruturais

- **`Appointment`**: já tem todos os campos que o calendário precisa exibir (`ScheduledAt`, `EndsAt`, `Status`, `ProfessionalId`/`ProfessionalName`, `ClientName`, `ServiceName`, `ArrivedAt`, `CalledAt`, `OperationalStage` derivado). Nenhuma limitação aqui — o `AppointmentDto` já é rico o suficiente para colorir/anotar um card no calendário exatamente como já faz em Recepção/Minha Agenda.
- **`Availability`/`AvailabilityPeriod`**: modelam a grade **por dia da semana** (não por data de calendário), com múltiplos períodos por dia e `ProfessionalId` nullable (null = regra geral da barbearia). Isso significa que **o frontend precisará resolver, ele mesmo, "quais são os horários de funcionamento de terça-feira dia 29" a partir da regra "terça-feira: 08h-12h e 13h-18h"** — não existe um endpoint que já devolva "disponibilidade resolvida para essas 7 datas concretas". A única resolução desse tipo (`ResolveEffectiveAvailability`) é interna ao motor de slots públicos, não é exposta como serviço reutilizável.
- **`AppointmentEvent`**: existe, é gravado consistentemente a cada transição (confirmar, check-in, chamar, iniciar, concluir, NoShow, reagendar, trocar profissional, cancelar), mas **nunca é lido de volta por nenhuma tela nem endpoint** — não há `GET /appointments/{id}/events`. Se o Bloco 3 (ou um bloco futuro) quiser mostrar um "histórico" no popover de um evento do calendário, esse endpoint de leitura precisa ser criado — não existe hoje.
- **`BarberProfile`/`Professional`**: sem limitação identificada para o propósito do calendário (já usados amplamente pela Operação do Dia).

**Nenhuma limitação estrutural bloqueia o Bloco 3** — o modelo de dados já suporta tudo que o calendário precisa exibir. A lacuna é inteiramente de **API de consulta** (falta de range), não de modelo.

---

## 5. Performance e gargalos

Este é o ponto mais importante da auditoria.

1. **Ausência de endpoint de range = N+1 de requisições.** Sem um novo endpoint, um calendário semanal precisaria de 7 chamadas HTTP e um mensal de ~30 — cada uma abrindo sua própria query com `Include` em `ClientProfile.User`, `Service`, `UpsellItems`, `Professional`. Isso é o principal risco de gargalo do Bloco 3 e a razão pela qual recomendo que o **Bloco 3.1 (diário) já saia acompanhado de um novo endpoint de range**, mesmo que o diário sozinho não precise dele — para não pagar o custo de reescrever a busca de dados de novo no Bloco 3.2.
2. **Sem índice em `ScheduledAt`.** A tabela `Appointments` tem índices em `BarberProfileId`, `ClientProfileId`, `ServiceId`, `ProfessionalId`, `UserCouponId` — mas **nenhum em `ScheduledAt`, nem composto `(BarberProfileId, ScheduledAt)`**. Uma query de range de 30 dias sem esse índice de apoio tende a degradar conforme a base cresce. Recomendo que a migration que introduzir o endpoint de range já inclua os índices compostos `(BarberProfileId, ScheduledAt)` e `(ProfessionalId, ScheduledAt)`.
3. **Sem paginação em nenhum endpoint de agendamento.** Tolerável hoje (escopo = 1 dia), mas se o range mensal devolver todos os agendamentos de todos os profissionais de uma barbearia grande de uma vez, sem paginação, a resposta pode ficar pesada. Vale considerar paginação por profissional ou por semana dentro do range, não necessariamente já no 3.1.
4. **`GET /appointments/slots` não deve ser reaproveitado pelo calendário.** Confirmado: com "qualquer profissional" selecionado, esse endpoint dispara ~3 queries por profissional ativo (folga + agendamentos do dia + bloqueios), o que para 5 profissionais já são ~17 queries para 1 dia de 1 serviço. Ele foi desenhado para "1 cliente escolhendo 1 horário público", não para desenhar a grade inteira do dono. Usar esse endpoint para pintar disponibilidade no calendário multiplicaria esse custo por dia visível — deve ficar de fora do design do Bloco 3.

---

## 6. Responsividade — riscos (sem implementar)

O padrão já estabelecido no projeto (Recepção, Minha Agenda) é mobile-first com breakpoint `sm` (640px): listas viram 3 linhas empilhadas no mobile, 1 linha no desktop, sem depender de scroll horizontal.

**Uma grade de calendário não se comporta como uma lista** — isso é o risco central a identificar aqui, sem resolver ainda:
- **Diário**: risco baixo. Uma coluna de horários com eventos empilhados funciona em qualquer largura, inclusive mobile — é essencialmente a mesma forma de lista que já existe hoje, só que ancorada num eixo de tempo.
- **Semanal**: risco médio-alto. Uma grade de 7 colunas (dia × hora) não cabe em 375px sem: (a) scroll horizontal dentro do card do calendário (aceitável, diferente de scroll horizontal da página inteira, que já é proibido no padrão do projeto), ou (b) um modo alternativo mobile que vira "dia único navegável" (reaproveitando visualmente o padrão de `AgendaPage.tsx` que já existe) em vez de tentar espremer 7 colunas na tela. Recomendo a opção (b): no mobile, a "visão semanal" degrada para o mesmo padrão de tira de dias + lista do dia selecionado que `AgendaPage.tsx` já usa — evita reinventar um comportamento novo e mantém consistência.
- **Mensal**: risco alto. Uma grade 7×5/6 com texto de cada agendamento é inviável em mobile sem virar apenas indicadores (pontinhos/contagem por dia) e abrir o dia em detalhe ao tocar — de novo, reaproveitando a lista de "1 dia" já existente como destino do toque.
- **Drag-and-drop em touch**: risco à parte, técnico. Bibliotecas de DnD variam muito em suporte a touch/mobile; a escolha da lib no Bloco 3.4 precisa considerar isso explicitamente (ex.: `@dnd-kit` tem suporte a sensores touch mais maduro que `react-dnd` puro com backend HTML5).

Nenhuma decisão de layout está sendo tomada aqui — só os riscos, como pedido.

---

## 7. Duplicações e lógica compartilhada a proteger

- **Tempo/prioridade**: `utils/appointmentTime.ts` já centraliza isso — o calendário deve importar dali, nunca recalcular "quanto tempo falta"/"prioridade operacional" com lógica própria.
- **Status/cor**: `AppointmentStatusBadge` já define a paleta de cores por status — o calendário deve herdar essa paleta para pintar os eventos, não inventar uma segunda paleta de cores de status.
- **Card de agendamento**: `AppointmentRow` já resolve responsividade de um card individual — mesmo que o card **dentro** de uma célula de calendário precise ser mais compacto que o da Recepção, deve nascer como uma variante do mesmo componente (ou um componente novo que reusa `AppointmentStatusBadge` internamente), não uma reescrita.
- **`DashboardPage.tsx`'s local `AppointmentRow`**: já é uma duplicação pré-existente (fora do escopo do Bloco 3, mas caiu no meu radar durante esta auditoria) — não deve servir de modelo para nada novo no calendário.

---

## 8. Arquitetura — risco de segunda implementação da Agenda

**Risco real e concreto, não hipotético.** Hoje já existem *duas* formas de "ver a agenda do dono" (`AgendaPage` e a sub-aba Agenda do `DashboardPage`), cada uma com seu próprio mecanismo de seleção de dia e sua própria chamada a `getBarber(date)`. Se o Bloco 3 criar o calendário como uma *terceira* tela isolada, com sua própria busca de dados, o projeto passa a ter três lugares diferentes decidindo "o que é hoje, o que é confirmado, o que está atrasado" — exatamente o padrão de duplicação que já motivou a extração de `AppointmentRow`/`AppointmentSection`/`AppointmentSection` no Bloco 2.16.

**A regra não-negociável para o Bloco 3, conforme você pediu:** o calendário deve consumir **a mesma fonte de dados** que Recepção/Minha Agenda/Dashboard já usam — ou seja, os mesmos endpoints de `appointmentsApi` (mais o novo endpoint de range a ser criado, que é uma **extensão** do mesmo padrão, não um sistema paralelo), o mesmo `AppointmentDto`, os mesmos helpers de `appointmentTime.ts`, os mesmos componentes de `components/appointments/`. O calendário é uma **nova forma de renderizar os mesmos dados**, não uma nova fonte de dados.

Recomendo, inclusive, que a criação do endpoint de range no backend seja aproveitada para o `AgendaPage.tsx` e `DashboardPage.tsx` migrarem para ele no futuro (fora do escopo imediato do Bloco 3, mas registrado como oportunidade) — hoje eles já fazem 1 chamada por dia; se o novo endpoint devolver um range e for cacheado corretamente pelo React Query, a UX de navegação de dia/semana nessas telas também melhora.

---

## 9. Recomendações

1. **Criar um novo método de repositório e endpoint de range antes/junto do Bloco 3.1**: `IAppointmentRepository.GetByBarberRangeAsync(barberProfileId, startDate, endDate)` (e equivalente por profissional), expostos como `GET /appointments/barber/range?from=&to=` (nome sugestivo, a decidir na hora do prompt de implementação). Isso evita que o Bloco 3.2 (semanal) precise refazer a camada de dados que o 3.1 (diário) já vai ter construído.
2. **Adicionar índices compostos `(BarberProfileId, ScheduledAt)` e `(ProfessionalId, ScheduledAt)`** na mesma migration que introduzir o endpoint de range.
3. **Resolver disponibilidade (`Availability`) client-side por enquanto** — mapear a regra semanal para as datas concretas visíveis no frontend, já que não há endpoint de "disponibilidade resolvida por range" hoje. Se isso ficar caro/repetitivo, considerar um endpoint de resolução no futuro — não bloqueia o Bloco 3.1/3.2.
4. **Não tocar em `GET /appointments/slots`** — ele continua servindo só o agendamento público, o calendário do dono nunca deve chamá-lo.
5. **Reaproveitar `AppointmentStatusBadge`/`AppointmentActionButton`/`appointmentTime.ts` desde o Bloco 3.1** — nenhuma paleta de cor ou cálculo de tempo novo.
6. **Mobile degrada para os padrões de lista já existentes** (dia único, tira de dias) em vez de tentar espremer grades de 7 ou 30 colunas na tela pequena — evita um quarto padrão de responsividade no projeto.
7. **Escolher a lib de drag-and-drop só no Bloco 3.4**, avaliando suporte a touch nessa hora (não precisa decidir agora).
8. **`react-calendar` (instalada, não usada)**: decidir explicitamente se vira o seletor de data de navegação do calendário ou se é removida como código morto — não deixar como está (dependência morta).
9. **`AppointmentEvent` continua só gravado, não lido** — fora do escopo do Bloco 3 a menos que vocês decidam que o popover de um evento do calendário deve mostrar histórico; se decidirem isso, é um endpoint novo (`GET /appointments/{id}/events`), pequeno e independente.

---

## 10. Plano de implementação do Bloco 3 (ordem confirmada, sem pular etapas)

### Bloco 3.1 — Calendário Diário
- Nova grade vertical de horários (eixo de tempo) para o dia selecionado, substituindo a lista simples por uma visão com posicionamento por hora.
- Construir (ou estender) o endpoint de range já pensando no 3.2, mesmo que o 3.1 só use 1 dia dele.
- Reaproveitar `AppointmentStatusBadge`, `appointmentTime.ts`.
- Validar com dono/recepção antes de avançar (mesma disciplina de aprovação módulo a módulo já seguida nos blocos anteriores).

### Bloco 3.2 — Calendário Semanal
- Evolui o 3.1 para 7 colunas (dia × hora) no desktop/tablet; degrada para o padrão de tira de dias + lista no mobile.
- Usa o endpoint de range já criado no 3.1, agora de fato buscando os 7 dias de uma vez.
- Resolver `Availability` por dia da semana para desenhar visualmente os horários de funcionamento (ex.: sombrear fora do expediente).

### Bloco 3.3 — Calendário Mensal
- Evolui o 3.2 para uma grade 7×5/6 de visão geral (indicadores de quantidade por dia no mobile, cards resumidos no desktop).
- Mesmo endpoint de range, expandindo a janela para ~30-42 dias (considerando dias de meses adjacentes visíveis na grade).
- Aqui a paginação/limitação de payload (recomendação 3 da seção de performance) passa a importar de verdade — é o ponto de maior volume de dados por requisição.

### Bloco 3.4 — Drag and Drop
- Só depois de diário/semanal estáveis, como você definiu.
- Escolher lib de DnD nesse momento (considerando touch).
- Mover um card = chamar `reschedule` (mudança de horário/dia) e, se aplicável, `assignProfessional` (mudança de profissional) — hoje são duas chamadas separadas; decidir nessa etapa se isso é aceitável ou se vale um endpoint combinado.
- Validar feedback de erro limpo (mesmo padrão já validado na Operação do Dia: "horário não disponível", sem quebrar o estado da tela) para quando um drop cair num slot ocupado.

---

## Conclusão

Nenhuma limitação estrutural nos modelos bloqueia o Bloco 3. A lacuna real é de **API de consulta por range** (inexistente hoje) e de **índices de banco** de apoio — ambos resolvíveis com uma extensão aditiva do backend existente, sem tocar em nada da Operação do Dia. Do lado do frontend, não há nenhuma grade de calendário para reaproveitar (as duas telas existentes são listas de um dia), mas há um conjunto sólido de componentes/helpers compartilhados da Operação do Dia que devem ser a base visual e lógica do calendário, evitando a criação de uma terceira fonte de verdade para "o que é a agenda de hoje". Não existe biblioteca de calendário ou drag-and-drop instalada — ambas as decisões (usar/remover `react-calendar`, e qual lib de DnD) ficam para o momento certo de cada bloco.
