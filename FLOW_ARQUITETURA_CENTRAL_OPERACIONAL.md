# Flow — Evolução da Arquitetura: Central Operacional

**Natureza deste documento:** análise arquitetural pura. Nenhuma tela, componente ou layout foi implementado. Nenhuma regra de negócio existente foi alterada.

**Premissa aceita:** a Central Operacional não é um módulo novo — é uma **camada de orquestração** sobre os módulos especialistas já validados (Recepção, Minha Agenda, Atendimento, Dashboard, Agenda, Walk-in, Reagendamento, Troca de Profissional, `AppointmentEvent`, Estados Operacionais).

---

## 0. O que a arquitetura atual já garante (base para tudo abaixo)

Antes de responder às 10 perguntas, vale registrar os 4 fatos estruturais que sustentam toda a proposta:

1. **Já existe uma única fonte de verdade para regra de negócio de agendamento**: `AppointmentService.cs`. Toda transição de estado (confirmar, check-in, chamar, iniciar, concluir, NoShow, cancelar, reagendar, trocar profissional, criar walk-in — nos dois lados, dono/recepção e profissional) passa por lá. Não existe hoje nenhuma tela que decide sozinha se uma transição é válida; todas chamam o backend e reagem ao resultado.
2. **Já existe um padrão de resolução de identidade/escopo**: `ResolveActingContextAsync` decide, a partir do usuário autenticado, se ele age como dono (`Barber`) ou como recepcionista com vínculo ativo (`BarberStaffMembership.IsActive`), e resolve o `barberProfileId` daí — nunca a partir de um parâmetro livre do cliente. Esse é o embrião natural de um "contexto de atuação" que a Central também deve reaproveitar, não reinventar.
3. **Já existe um vocabulário visual/lógico compartilhado (Bloco 2.16)**: `AppointmentRow`, `AppointmentSection`, `AppointmentActionButton`, `AppointmentStatusBadge`, `utils/appointmentTime.ts` (tempo/prioridade), `WalkInModal`/`RescheduleModal` com contexto (`Reception`/`Professional`). Qualquer coisa nova deve nascer em cima disso.
4. **Já existe uma tabela de auditoria (`AppointmentEvent`)**, mas — achado desta análise, confirmado agora no código — ela é **gravada de forma assimétrica e nunca lida de volta** (detalhe na Seção 7). Isso é o ponto mais importante a resolver antes de qualquer proposta "orientada a eventos" de verdade.

---

## 1. Como integrar uma Central Operacional utilizando TODOS os módulos já existentes?

A Central não deve ter sua própria lógica de estado. Ela é uma **nova lente sobre os mesmos dados**, não uma nova fonte de dados. Na prática:

- **Backend**: a Central consome os mesmos métodos de `AppointmentService` já usados por Recepção/Minha Agenda/Dashboard (`GetBarberAppointmentsAsync`, `GetProfessionalAppointmentsAsync`, `GetQueueAsync`, e as ações de transição). Se precisar de uma visão "tudo que está acontecendo agora, cruzando profissionais", isso é uma **nova função de leitura agregada** que chama/compõe os métodos já existentes — nunca uma query paralela que reimplementa a derivação de `OperationalStage` ou as regras de conflito.
- **Frontend**: a Central é uma página nova que importa `appointmentsApi` (as mesmas funções), os mesmos componentes de `components/appointments/`, e o mesmo `appointmentTime.ts`. O que muda é a **composição visual** (um painel tipo "mapa da operação" — por profissional, por status, por urgência — em vez das seções fixas de Recepção ou do spotlight de Minha Agenda), não os dados nem as regras.
- **Disciplina não-negociável**: a Central nunca fala com `AppointmentRepository`/`AppDbContext` diretamente, nunca decide uma transição de estado por conta própria, e nunca duplica um cálculo de prioridade/atraso/espera que já existe em `appointmentTime.ts`.

## 2. Como evitar duplicação de regras de negócio?

Três disciplinas resolvem isso:

1. **Toda regra de "isso pode acontecer?" mora só no backend, em `AppointmentService`.** A Central nunca decide localmente se um NoShow é válido, se há conflito de horário, se um reagendamento é permitido — ela chama a ação e trata o erro (já existe o padrão de erro limpo via middleware global + `getErrorMessage`, validado na Operação do Dia).
2. **Toda regra de "como isso aparece?" mora só em `appointmentTime.ts` e `AppointmentStatusBadge`.** Prioridade operacional, tempo de espera, atraso, cor por status — a Central importa, não recalcula.
3. **A camada de leitura agregada (se precisar existir) é read-only e composicional, nunca uma reimplementação.** Se a Central precisar de "todos os agendamentos de todos os profissionais de hoje, com stage", o jeito certo é um método novo em `AppointmentService` que reaproveita o mesmo `MapFromLoaded`/`BuildDto` que já deriva `OperationalStage` — não uma query SQL nova que recalcula isso na mão.

## 3. Quais funções devem permanecer especialistas?

Continuam vivendo nos módulos dedicados, sem virar um botão de um clique na Central:

- **Atendimento** (`AtendimentoPage`): estado demais por natureza (timer, carrinho de produtos/serviços extras, split de comissão, forma de pagamento). Sempre abre a tela cheia.
- **Configuração de disponibilidade/folga/bloqueio** (`WeeklyAvailabilityEditor`, `DayOff`, `ScheduleBlock`): são regras recorrentes, não momentos operacionais do dia — não fazem sentido como "gatilho rápido".
- **Gestão de equipe** (criar acesso de profissional/recepcionista, comissão, meta): administrativo e sensível, fora do fluxo de "agora".
- **Financeiro/Relatórios**: agregação financeira já tem seu próprio lugar; a Central não deve virar um segundo dashboard financeiro.
- **Recepção continua sendo o posto de trabalho de quem está fisicamente na recepção o dia todo** — a Central pode disparar as mesmas ações, mas não substitui a tela otimizada pra uso contínuo por uma pessoa fixa naquele posto.
- **Minha Agenda continua sendo a superfície pessoal do profissional** — a Central é uma visão de dono/gestor cruzando profissionais, não um substituto da ferramenta individual de cada um.

## 4. Quais ações podem ser executadas diretamente pela Central via Gatilhos Operacionais, sem abrir outro módulo?

Candidatas naturais — todas já existem hoje como **uma chamada HTTP só, sem estado intermediário pra carregar**:

- Confirmar agendamento (Pendente → Confirmado)
- Marcar chegada (check-in)
- Chamar cliente
- Marcar não compareceu (quando as condições já validadas no backend permitem — a Central não reimplementa o gate, só oferece o botão quando o DTO já indica que é válido, do mesmo jeito que Minha Agenda faz hoje)
- Cancelar agendamento
- Trocar profissional (o backend já valida conflito e devolve erro limpo)

Traço comum: nenhuma dessas ações exige formulário, carrinho ou múltiplos campos — é clique → chamada → refletir o novo estado. É exatamente o desenho de "gatilho operacional" que a proposta pede.

## 5. Quais ações obrigatoriamente devem abrir o módulo especialista?

- **Iniciar atendimento** (o clique em si pode ficar na Central, mas o destino é sempre `/atendimento/:id` — nunca um "iniciar" que já embute venda/comissão na própria Central).
- **Concluir atendimento** (envolve `paymentReceivedBy`, split financeiro) — sempre dentro do `AtendimentoPage`.
- **Criar walk-in completo** — precisa de nome/telefone/serviço/profissional; pode abrir o `WalkInModal` já existente (reaproveitado, não uma tela nova), mas não é um botão de um clique puro.
- **Reagendar para um horário específico** — precisa de seletor de data/hora; mesma lógica do walk-in, reaproveita `RescheduleModal` como modal, não vira um "gatilho" instantâneo.
- Qualquer coisa de configuração de disponibilidade, equipe ou financeiro (ver Seção 3).

## 6. Como estruturar a arquitetura para que a Central apenas observe, apresente contexto e dispare ações, sem assumir regra de negócio?

Proposta de 3 camadas, todas já parcialmente existentes:

```
┌─────────────────────────────────────────────┐
│ CENTRAL OPERACIONAL (nova)                   │
│ - observa (lê os mesmos DTOs)                │
│ - apresenta contexto (compõe visualmente)    │
│ - dispara gatilhos (chama ações existentes)  │
│ - ZERO regra de negócio própria              │
└──────────────┬────────────────────────────────┘
               │ consome
┌──────────────▼────────────────────────────────┐
│ CAMADA DE LEITURA AGREGADA (nova, pequena)    │
│ - read-only, sem side effects                 │
│ - compõe/chama os métodos já existentes de    │
│   AppointmentService (não reimplementa)       │
└──────────────┬────────────────────────────────┘
               │ compõe
┌──────────────▼────────────────────────────────┐
│ AppointmentService (JÁ EXISTE — fonte única   │
│ de verdade de toda regra de transição)        │
│ - usado hoje por Recepção/Minha Agenda/       │
│   Dashboard/Agenda/Atendimento                │
└─────────────────────────────────────────────┘
```

No frontend, o espelho disso é: Central usa os mesmos hooks de React Query (mesmas `queryKey`s onde fizer sentido, pra até compartilhar cache com Recepção/Minha Agenda) e as mesmas funções de `appointmentsApi` para mutações — nenhuma mutação nova é inventada, apenas reexposta num layout diferente.

## 7. Existe algum ponto atual que precisaria ser refatorado antes?

Sim — e este é o achado mais concreto desta análise, verificado agora diretamente no código.

**O log de eventos (`AppointmentEvent`) está incompleto e assimétrico.** `LogEventAsync` é chamado em apenas 8 pontos de `AppointmentService.cs`, todos dentro dos métodos usados por **dono/recepção**:

| Ação | Evento logado? |
|---|---|
| `AssignProfessionalAsync` | ✅ `ProfessionalAssigned` |
| `StartAsync` | ✅ `Started` |
| `CheckInAsync` | ✅ `CheckedIn` |
| `MarkCalledAsync` | ✅ `Called` |
| `MarkNoShowAsync` | ✅ `MarkedNoShow` |
| `CompleteAsync` | ✅ `Completed` |
| `CancelAsync` | ✅ `Cancelled` |
| `RescheduleAsync` | ✅ `Rescheduled` |
| `ConfirmAsync` (Pendente → Confirmado) | ❌ nenhum evento |
| `ProfessionalConfirmAsync` | ❌ nenhum evento |
| `ProfessionalCheckInAsync` | ❌ nenhum evento |
| `ProfessionalMarkCalledAsync` | ❌ nenhum evento |
| `ProfessionalStartAsync` | ❌ nenhum evento |
| `ProfessionalCompleteAsync` | ❌ nenhum evento |
| `ProfessionalMarkNoShowAsync` | ❌ nenhum evento |

Ou seja: **hoje, tudo que o profissional faz na própria "Minha Agenda" não deixa rastro nenhum no histórico do agendamento.** Só as ações do lado dono/recepção são registradas. Isso já foi um risco silencioso mesmo sem a Central; se a Central Operacional pretende usar esse histórico como parte do contexto que apresenta (ou, mais adiante, como espinha dorsal de uma arquitetura orientada a eventos — Seção 9), essa assimetria **precisa ser corrigida antes**, senão a Central vai "observar" um histórico que mente por omissão sobre metade das ações reais do dia.

Achados secundários (menores, mas relevantes):
- `AppointmentEvent` é gravado e **nunca lido de volta** — não existe `GET /appointments/{id}/events` nem qualquer tela que exiba histórico. A Central seria a primeira coisa no sistema a realmente consumir esse dado.
- **Não existe barramento de eventos** — nem in-process, nem externo. "Evento" hoje é só uma linha de auditoria passiva, não algo que dispara reação em outro lugar do sistema.
- **Toda atualização em tela hoje é polling** (React Query `refetchInterval` entre 10s e 30s, configurado independentemente em cada página) — não há push. A Central herdaria essa mesma limitação de "quase tempo real" se não introduzir algo novo.
- Sem endpoint de range de datas (achado já registrado na auditoria do Bloco 3/Calendário, ainda válido aqui): se a Central quiser mostrar contexto além do dia atual, esbarra na mesma lacuna.

## 8. Como preparar essa arquitetura para múltiplas unidades, dezenas de profissionais e futura IA operacional?

- **Múltiplas unidades**: hoje `1 BarberProfile = 1 unidade física`, sem nenhum conceito de "organização" agrupando várias unidades sob o mesmo dono. `ResolveActingContextAsync` resolve exatamente uma barbearia por usuário — essa premissa quebra no dia em que existir mais de uma. Se multi-unidade é um objetivo real (não hipotético), o momento certo de introduzir uma entidade `Organization`/`Account` com `BarberProfile.OrganizationId` é **agora**, antes de mais tabelas/telas dependerem de `BarberProfileId` como única chave de escopo — quanto mais tarde, mais caro migrar.
- **Dezenas de profissionais**: volta direto para os gargalos já identificados na auditoria do calendário — sem endpoint de range e sem índice composto em `(BarberProfileId, ScheduledAt)`/`(ProfessionalId, ScheduledAt)`, uma Central cruzando dezenas de profissionais bate no mesmo N+1 e no mesmo full-scan que um calendário mensal bateria. É a mesma correção de infraestrutura servindo os dois propósitos.
- **IA operacional futura**: a pré-condição técnica não é "ter Central" — é **ter eventos de domínio completos e propagáveis**. Um agente de IA operacional precisa reagir a algo que aconteceu (um evento real, publicado), não fazer polling/scraping de tela. Isso aponta direto pra Seção 7 e 9: consertar a lacuna do log de eventos e introduzir um mecanismo de propagação não é "bonus" — é pré-requisito de infraestrutura pra qualquer automação futura, incluindo IA.

## 9. Proposta de arquitetura orientada a eventos usando os estados já existentes

`AppointmentEventType` (`CheckedIn`, `Called`, `Started`, `Completed`, `Cancelled`, `Rescheduled`, `ProfessionalAssigned`, `MarkedNoShow`) já é um vocabulário de eventos de domínio razoável — só precisa de três coisas pra virar "orientado a eventos" de verdade:

1. **Fechar a lacuna de cobertura** (Seção 7): logar também `Confirmed` (novo valor no enum) e garantir que os métodos `Professional*` chamem o mesmo `LogEventAsync` que os métodos de dono/recepção já chamam — mesmo evento, independente de quem executou (o `PerformedByUserId` já resolve "quem fez").
2. **Introduzir um publicador de eventos no mesmo ponto onde `LogEventAsync` já roda.** Não precisa ser um message broker externo no dia 1 — um dispatcher in-process simples (ex.: uma interface `IAppointmentEventPublisher` chamada logo depois de `LogEventAsync`, dentro da mesma unidade de trabalho) já é suficiente pra desacoplar "o que aconteceu" de "quem precisa saber". Isso preserva a estrutura de queries EF Core já existente — é uma adição, não uma reescrita.
3. **A Central Operacional vira UM assinante entre outros possíveis**, nunca a origem do evento. Um exemplo de topologia:

```
AppointmentService (transição de estado)
        │
        ├─▶ grava Appointment (fonte de verdade do estado atual)
        ├─▶ grava AppointmentEvent (fonte de verdade do histórico)
        └─▶ publica evento de domínio (novo)
                 │
                 ├─▶ Central Operacional (atualiza painel)
                 ├─▶ canal push pro frontend (SignalR/WebSocket — reduz
                 │    dependência de polling de 10-30s pra Recepção/
                 │    Minha Agenda/Central, sem trocar a lógica delas)
                 └─▶ (futuro) agente de IA operacional / notificações
```

O ponto central da proposta: **o evento nasce onde a regra de negócio já nasce hoje** (dentro de `AppointmentService`, no mesmo método que já valida a transição), então não existe risco de o evento e o estado real divergirem — eles são gravados atomicamente, como já acontece com `Appointment` + `AppointmentEvent` hoje.

## 10. Riscos técnicos, gargalos de performance e oportunidades de reutilização

**Riscos técnicos:**
- Maior risco: a Central "aprender" a decidir localmente quando uma ação é válida (por exemplo, esconder/mostrar um botão de NoShow com uma lógica própria em vez de confiar no que o backend já expõe) — isso recria exatamente o problema que a extração de componentes do Bloco 2.16 evitou. A regra de "quando mostrar o quê" deve continuar vindo do mesmo lugar que já serve Recepção e Minha Agenda.
- Risco de a lacuna do log de eventos (Seção 7) passar despercebida e a Central apresentar um "histórico" que parece completo mas não é — falsa confiança pior que não ter histórico nenhum.
- Risco de multiplicar polling: se a Central for adicionada como mais uma tela com `refetchInterval` próprio, sem endpoint agregado, o número de requisições simultâneas por usuário sobe (Recepção + Central + eventualmente Dashboard todos pollando ao mesmo tempo) — reforça a necessidade de uma leitura agregada real, não só "mais uma chamada".

**Gargalos de performance (heranças diretas da auditoria do calendário, plenamente aplicáveis aqui):**
- Ausência de endpoint de range de datas para agendamentos.
- Ausência de índice em `ScheduledAt` (e composto com `BarberProfileId`/`ProfessionalId`).
- `GET /appointments/slots` continua caro (~3 queries por profissional ativo) e não deve ser reaproveitado pela Central, pelo mesmo motivo que não deve ser reaproveitado pelo calendário.

**Oportunidades de reutilização (a maior parte do trabalho da Central é composição, não criação):**
- DTOs (`AppointmentDto` com `OperationalStage`/`ArrivedAt`/`CalledAt` já prontos)
- Todos os componentes de `components/appointments/`
- `utils/appointmentTime.ts` inteiro
- Padrão `ResolveActingContextAsync` como base de "quem pode ver o quê"
- Padrão de erro limpo (middleware global + `getErrorMessage`) já validado ponta a ponta na Operação do Dia
- `AppointmentEventType` como vocabulário de partida pros eventos de domínio, uma vez corrigida a cobertura

---

## Conclusão — arquitetura proposta em uma frase

A Central Operacional deve ser construída como **uma camada de composição e disparo, sem estado e sem regra própria, sentada sobre o `AppointmentService` já existente**, e sua viabilidade real de virar "orientada a eventos" depende de duas correções de infraestrutura que já existem em forma embrionária hoje: **fechar a lacuna do log de eventos** (Seção 7) e **introduzir um publicador de eventos no mesmo ponto onde a transição de estado já é gravada** (Seção 9) — ambas aditivas, nenhuma exige tocar nas telas especialistas já validadas na Operação do Dia.
