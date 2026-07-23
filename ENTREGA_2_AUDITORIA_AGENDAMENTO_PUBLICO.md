# ENTREGA 2 — Auditoria e Desenho do Agendamento Público

> Auditoria read-only. Nenhum código foi alterado, nenhuma migration criada. Gerada em 2026-07-20 a partir de leitura direta do código-fonte. A Entrega 1 está congelada e aprovada — esta auditoria assume o motor de disponibilidade dela como dado, não o reexamina.

---

## 1. Fluxo completo atual

O agendamento público tem **duas portas de entrada diferentes** que levam ao mesmo componente de agendamento (`BookingFlowModal`), mais uma **terceira via morta** (código legado não conectado) — detalhado em cada seção.

**Passo a passo real, hoje:**

1. **Entrada pela página pública** — duas rotas possíveis: `/barbers/:id` (`BarberProfilePage.tsx`, dentro do app, com navbar) ou `/b/:id` (`BarberStandalonePage.tsx`, página vitrine standalone, sem navbar, pensada pra link compartilhável). As duas carregam o perfil da barbearia via `GET /barbers/:id` (público).
2. **Cliente clica em "Agendar"** — de duas formas: (a) clicando num serviço específico da lista (`setSelectedService(s); setShowBooking(true)`, `BarberProfilePage.tsx:536`) — abre o modal já no passo "Profissional", pulando a escolha de serviço; (b) clicando no botão genérico "Agendar Novo Horário" (`BarberProfilePage.tsx:749`, `BarberStandalonePage.tsx:870`) — abre o modal no passo "Serviço".
3. **Checagem de login acontece em momentos diferentes dependendo da entrada**: o botão genérico já bloqueia ANTES de abrir o modal (`if (!user) navigate('/login')`); clicar num serviço específico abre o modal sem checar login nenhum — só barra mais tarde, na hora de avançar de "Horário" pra "Confirmar" (`BookingFlowModal.tsx:607-611`) e de novo dentro de `handleConfirm` (`BookingFlowModal.tsx:156-160`).
4. **Seleção de serviço** (`renderService`, `BookingFlowModal.tsx:246-307`) — lista vem de `GET /barbers/:id/services`. Cliente escolhe um; botão "Escolher Profissional" só habilita com serviço selecionado.
5. **Seleção de profissional** (`renderBarber`, `BookingFlowModal.tsx:310-515`) — lista vem de `GET /professionals/barber/:barberProfileId` (público). Se a barbearia não tem equipe cadastrada, essa seção nem aparece (`professionals && professionals.length > 0`) e o painel mostra o perfil da própria barbearia. Cliente pode escolher um profissional específico ou "Sem preferência" (equivale a não enviar `professionalId`).
6. **Carregamento de horários** (`renderDateTime`, `BookingFlowModal.tsx:546-621`) — dispara `GET /appointments/slots` com `barberProfileId`, `serviceId`, `date` e `professionalId` (se escolhido). **Já usa o motor da Entrega 1** — confirmado, `professionalId` é passado (`BookingFlowModal.tsx:111`).
7. **Seleção de data** — tira de uma faixa fixa de 14 dias a partir de hoje (`dates = Array.from({length:14})`, `BookingFlowModal.tsx:42`), sem calendário de mês completo. Trocar de data limpa o horário escolhido (`onClick={() => { setSelectedDate(d); setSelectedTime(null); }}`, linha 572) e o `useEffect` de limpeza (linha 117-119) cobre os outros casos (serviço/profissional mudarem).
8. **Seleção de horário** — grade dividida em Manhã/Tarde/Noite, só mostra os slots com `isAvailable: true`.
9. **Identificação do cliente** — implícita: é sempre o `User` autenticado (JWT). Não existe formulário de nome/telefone/e-mail no fluxo público — só existe login prévio. Detalhado na seção 4.
10. **Confirmação** (`renderConfirm`, `BookingFlowModal.tsx:624-815`) — mostra resumo, permite adicionar upsells e um cupom do cliente, campo de observação livre, calcula total com desconto.
11. **Criação do agendamento** — botão "Confirmar Agendamento" chama `createMutation.mutate(...)` → `POST /appointments` → `AppointmentService.CreateAsync` (o motor da Entrega 1 inteiro: resolve profissional, valida disponibilidade, autoatribuição se "sem preferência", conflito, transação serializável).
12. **Tela final** (`renderSuccess`, `BookingFlowModal.tsx:818-854`) — confirmação visual + prompt de avaliação (`ReviewPrompt`) + botão fechar. Não há link direto pra "meus agendamentos" nem contagem regressiva/nenhum próximo passo guiado.

---

## 2. Front-end

| Etapa | Arquivo | Componente/hook | Estado envolvido |
|---|---|---|---|
| Entrada (rota autenticada) | `src/pages/BarberProfilePage.tsx` | `useQuery(['barber', id])` → `barbersApi.getById` | `selectedService`, `showBooking` |
| Entrada (rota standalone) | `src/pages/BarberStandalonePage.tsx` | idem + `isPreview` (modo demo) | `showBooking`, `selectedService` |
| Modal completo | `src/components/BookingFlowModal.tsx` | componente principal, ~920 linhas | `step`, `selectedServiceId`, `selectedProfessionalId`, `selectedDate`, `selectedTime`, `selectedUpsells`, `selectedUserCouponId`, `notes` |
| Serviços | `BookingFlowModal.tsx:65-69` | `useQuery(['barber-services', barberId])` → `barbersApi.getServices` | — |
| Posts/portfólio | `BookingFlowModal.tsx:71-75` | `useQuery(['barber-posts', barberId])` → `postsApi.getBarberPosts` | — |
| Upsells | `BookingFlowModal.tsx:77-81` | `useQuery(['barber-upsells', barberId])` → `upsellsApi.getByBarber` | — |
| Profissionais | `BookingFlowModal.tsx:83-87` | `useQuery(['barber-professionals', barberId])` → `professionalsApi.getByBarber` | — |
| Cupons do cliente | `BookingFlowModal.tsx:89-93` | `useQuery(['my-coupons'])` → `couponsApi.getMyCoupons`, só roda `enabled: !!user` | — |
| Fotos do profissional | `BookingFlowModal.tsx:101-105` | `useQuery(['professional-photos', id])` → `professionalsApi.getPhotos` | — |
| Horários | `BookingFlowModal.tsx:109-113` | `useQuery(['slots', barberId, serviceId, professionalId, data])` → `appointmentsApi.getSlots` | reexecuta sozinho quando qualquer item da `queryKey` muda (React Query) |
| Criação | `BookingFlowModal.tsx:121-135` | `useMutation` → `appointmentsApi.create` | `createMutation.isPending` desabilita o botão de confirmar |

**Validações no front**: nenhuma validação de formulário tradicional (não há campo de texto obrigatório fora de observação, que é opcional). As únicas "validações" são desabilitar botões (`disabled={!selectedServiceId}`, `disabled={!selectedTime}`, `disabled={createMutation.isPending}`) e os dois pontos de checagem de login já citados.

**Loaders**: `Loader2` (spinner) em 3 pontos — lista de serviços (`loadingServices`), lista de horários (`loadingSlots`), botão de confirmar (`createMutation.isPending`).

**Mensagens de erro**: só no `onError` do `createMutation` (`BookingFlowModal.tsx:125-134`) — tenta extrair mensagem da API (`err.response.data.message`/`.title`), com fallback pra mensagens genéricas de 401/403, exibidas via `toast.error`. Não há tratamento de erro nas outras queries (serviços, profissionais, horários) — se falharem, a tela simplesmente mostra o estado "vazio" (ex: "Nenhum serviço cadastrado" mesmo que o erro real seja de rede), sem indicar que houve falha de verdade.

**Terceira via (código morto)**: `BarberStandalonePage.tsx` tem uma implementação de agendamento paralela e mais simples, nunca conectada a nenhum botão: `selectedSlot`/`setSelectedSlot` (linha 279), `handleBook` (linha 441-455, chama `appointmentsApi.create` **sem** `professionalId`), e uma query de slots própria (linha 420-424, também **sem** `professionalId` — não usa o motor da Entrega 1). `handleBook` nunca é chamado em nenhum `onClick` do arquivo; `selectedSlot`/`setSelectedSlot` nunca aparecem fora dessa função morta; a variável `slots` (derivada da query) nunca é lida em nenhum JSX. A query, porém, **está habilitada** (`enabled: !!id && !!selectedService && showBooking`) e dispara de verdade toda vez que o modal de agendamento é aberto nessa página — uma chamada de API desperdiçada, sem efeito nenhum na tela, mas que roda mesmo assim.

---

## 3. Backend

| Rota | Método | Controller | Service | Repository | O que faz |
|---|---|---|---|---|---|
| `/api/barbers/:id` | GET | `BarbersController.GetById` | — (direto no controller) | `IBarberRepository` | Perfil público da barbearia; geocodifica sob demanda se faltar lat/lng |
| `/api/barbers/:id/services` | GET | `BarbersController` | — | `AppDbContext` direto | Lista de serviços ativos |
| `/api/professionals/barber/:barberProfileId` | GET | `ProfessionalsController.GetByBarber` | — | `AppDbContext` direto | Lista pública de profissionais ativos da barbearia (usada em "Escolher Profissional") |
| `/api/professionals/:id/photos` | GET | `ProfessionalsController` | — | `AppDbContext` direto | Galeria de trabalhos do profissional selecionado |
| `/api/posts/barber/:barberProfileId` | GET | `PostsController.GetBarberPosts` | — | `AppDbContext` direto | Feed/portfólio pra preencher fotos quando nenhum profissional está selecionado |
| `/api/upsells/barber/:barberProfileId` | GET | `UpsellsController` | — | `AppDbContext` direto | Ofertas extras mostradas no passo de confirmação |
| `/api/coupons/my-coupons` | GET | `CouponsController` | `CouponService` | `IRepository<UserCoupon>` | Cupons já resgatados pelo cliente logado, filtrados no front pelos aplicáveis a essa barbearia |
| `/api/appointments/slots` | GET | `AppointmentsController.GetSlots` | `AppointmentService.GetAvailableSlotsAsync` | `IAppointmentRepository`, `IRepository<Professional>`, `IRepository<DayOff>` | Motor de disponibilidade da Entrega 1 — por profissional específico ou agregado ("qualquer profissional") |
| `/api/appointments` | POST | `AppointmentsController.Create` (`[Authorize(Roles="Client")]`) | `AppointmentService.CreateAsync` | `IAppointmentRepository` + vários outros (upsell, cupom, cliente) | Cria o agendamento: resolve profissional (direto ou autoatribuição), valida disponibilidade/conflito dentro de transação serializável, anexa upsells, aplica cupom, notifica o barbeiro, tenta enviar WhatsApp |
| `/api/appointments/:id/cancel` | PUT | `AppointmentsController.Cancel` (`[Authorize]`, sem role específica) | `AppointmentService.CancelAsync` | `IAppointmentRepository` | Cancela; a checagem de "quem pode" é feita dentro do service (ver §8) |
| `/api/appointments/:id/reschedule` | PUT | `AppointmentsController.Reschedule` (`[Authorize]`, sem role específica) | `AppointmentService.RescheduleAsync` | `IAppointmentRepository` | Reagenda; revalida conflito (agora por profissional, desde a Entrega 1) |
| `/api/appointments/:id/pay` | PUT | `AppointmentsController.Pay` (`[Authorize(Roles="Client")]`) | `AppointmentService.MarkPaidAsync` | `IAppointmentRepository` | Cliente marca como pago manualmente (já mapeado como lacuna na auditoria técnica anterior) |
| `/api/appointments/my` | GET | `AppointmentsController.GetMine` (`[Authorize(Roles="Client")]`) | `AppointmentService.GetClientAppointmentsAsync` | `IAppointmentRepository` | "Meus agendamentos" — não é chamado pelo `BookingFlowModal`, só pela página separada `AppointmentsPage.tsx` |

Não existe nenhum endpoint dedicado ao agendamento público além dos listados — o fluxo público reusa exatamente os mesmos endpoints que o app autenticado usaria.

---

## 4. Cliente

- **Precisa login?** Sim, sempre. Não existe agendamento como visitante/anônimo no fluxo público — `POST /appointments` exige `[Authorize(Roles = "Client")]`, e o front bloqueia em dois pontos antes de deixar chegar lá (§1, passo 3).
- **Pode agendar como visitante?** Não.
- **Existe criação automática de cliente?** Só fora do fluxo público — `CreateWalkInAsync`/`ProfessionalCreateWalkInAsync` (usados pelo balcão da barbearia, não pelo cliente) criam um `User` novo automaticamente se o telefone informado não bate com nenhum cadastro (`AppointmentService.cs`, e-mail placeholder `walkin-{guid}@flow.local`). O fluxo público nunca passa por esse caminho.
- **Existe reutilização de cliente?** Sim, mas de um jeito trivial: como é sempre o `User` logado, "reutilização" é automática — cada `Appointment` novo usa o mesmo `ClientProfile` de sempre (`clientProfileRepo.FindAsync(p => p.UserId == clientUserId)`).
- **Existe busca por telefone?** Não, no fluxo público. (Existe no walk-in do balcão, `ClientPhone` em `CreateWalkInAppointmentDto` — endpoint de staff, não público.)
- **Existe busca por e-mail?** Não, em lugar nenhum do fluxo de agendamento (nem público nem walk-in) — só existe checagem de e-mail duplicado no fluxo de criação de acesso de profissional (`ProfessionalsController.CreateAccess`, sem relação com clientes).

---

## 5. Profissionais

- **Como são carregados**: `GET /professionals/barber/:barberProfileId`, público, sem autenticação — retorna só profissionais ativos (`ProfessionalsController.GetByBarber`).
- **Quando aparecem**: a seção "Com quem você quer cortar?" só é renderizada se `professionals && professionals.length > 0` (`BookingFlowModal.tsx:322`) — uma barbearia sem equipe cadastrada não mostra essa seção, e o painel mostra o perfil da barbearia no lugar do profissional.
- **Quando não aparecem**: barbearia sem nenhum `Professional` ativo cadastrado.
- **Como funciona "Qualquer profissional"**: botão "Sem preferência" (`BookingFlowModal.tsx:329-340`) simplesmente mantém `selectedProfessionalId = null` — nenhum profissional é mostrado como "escolhido", e ao confirmar, `professionalId: undefined` é enviado no `POST /appointments`, disparando a autoatribuição da Entrega 1 no back-end.
- **O front já usa o motor da Entrega 1?** No `BookingFlowModal.tsx` (a via real), **sim**, integralmente — `professionalId` participa tanto da busca de slots quanto da criação. Na via morta de `BarberStandalonePage.tsx` (§2), **não** — mas essa via não está conectada a nenhum botão, então não afeta o comportamento real hoje.

---

## 6. Horários

- **Como são buscados**: `appointmentsApi.getSlots(barberId, serviceId, data, professionalId?)` → `GET /appointments/slots` → `AppointmentService.GetAvailableSlotsAsync` (motor completo da Entrega 1: grade efetiva por profissional/geral, folga, conflito por status, agregação "qualquer profissional").
- **Quando são atualizados**: a `queryKey` do React Query (`['slots', targetBarberId, selectedServiceId, selectedProfessionalId, data]`, `BookingFlowModal.tsx:110`) inclui todos os quatro parâmetros relevantes — qualquer mudança neles dispara refetch automático, é o próprio React Query que cuida disso, não precisa de `invalidateQueries` manual.
- **Quando são invalidados**: nunca de forma explícita (não há `queryClient.invalidateQueries(['slots', ...])` em lugar nenhum) — dependem só da troca de `queryKey`. Isso significa que, se dois clientes tiverem o modal aberto na mesma tela de horários ao mesmo tempo, nenhum dos dois vê o horário "sumir" quando o outro confirma — só descobre no erro ao tentar confirmar (comportamento aceitável, mas vale registrar).
- **Troca de profissional**: dispara novo fetch (via `queryKey`) e limpa `selectedTime` (`useEffect`, `BookingFlowModal.tsx:117-119`).
- **Troca de serviço**: idem — novo fetch (a duração do serviço afeta o cálculo de slot) e limpa `selectedTime`.
- **Troca de data**: idem, mais um clique adicional que já limpa o horário na hora (`onClick` da data, linha 572) redundante com o `useEffect` — não é bug, é só duplicidade inofensiva (o `useEffect` já cobriria sozinho).

---

## 7. Confirmação

- **Quando o usuário confirma**: clique único em "Confirmar Agendamento" (`renderConfirm`, botão com `disabled={createMutation.isPending}`).
- **Existe nova consulta antes de confirmar?** Não no front (não há um "recheck" de disponibilidade logo antes do `POST`) — mas o **back-end** já faz isso: `CreateAsync` revalida `HasConflictAsync` dentro da transação serializável, imediatamente antes de gravar (Entrega 1, §6 do relatório anterior).
- **Existe trava temporária (reserva de horário)?** Não existe uma "reserva" no sentido de bloquear o slot enquanto o cliente está no passo de confirmação — o horário continua livre pra qualquer outro até o `POST` de fato ser processado. A proteção é só no momento da escrita (transação + revalidação), não uma pré-reserva otimista.
- **É só `CreateAsync`?** Sim, é o único caminho — não há um passo intermediário de "reservar" antes de "confirmar".
- **Risco de clique duplo?** Baixo, mitigado no front (`disabled={createMutation.isPending}` desabilita o botão assim que a primeira chamada começa) — mas não há nenhuma proteção adicional no back-end contra dois `POST` idênticos disparados por outros meios (ex: dois requests via API direta, sem passar pelo botão). Não é um bug novo — decorre de o front não ter idempotency key nenhuma; o back-end trata como "dois agendamentos distintos tentando o mesmo horário", que já cai na proteção de conflito normal da Entrega 1 (o segundo perde).
- **Risco de dois clientes simultâneos no mesmo horário?** Coberto pela transação serializável + revalidação da Entrega 1 — um dos dois recebe erro claro (`"Horário não disponível."` ou a mensagem de conflito de concorrência), nenhum agendamento duplicado é persistido. Esse era exatamente o Cenário 6/testes de concorrência já validados na Entrega 1.

---

## 8. Cancelamento

- **Existe?** Sim — `PUT /appointments/:id/cancel`.
- **Quem pode cancelar?** A checagem não é por role no controller (`[Authorize]` genérico), é dentro de `AppointmentService.CancelAsync`: permite se `isOwnerBarber` (o barbeiro dono daquele agendamento) **ou** `isOwnerClient` (o cliente dono do agendamento). Qualquer um dos dois. **Admin não tem esse poder** — não há nenhum caminho de admin cancelando agendamento de terceiros.
- **Cliente**: sim, pode cancelar o próprio.
- **Barbeiro**: sim, pode cancelar qualquer agendamento da própria barbearia.
- **Admin**: não.
- Notificação: `CancelAsync` dispara `NotifyClientCancelled`/`NotifyBarberClientCancelled` dependendo de quem cancelou (notificação in-app, não WhatsApp).
- **Não usado pelo `BookingFlowModal`** — cancelamento acontece em telas separadas (`AppointmentsPage.tsx` do lado do cliente, `AgendaPage.tsx` do lado do barbeiro), fora do escopo do fluxo de criação auditado aqui.

## 9. Reagendamento

- **Existe?** Sim — `PUT /appointments/:id/reschedule`.
- **Como funciona**: mesma checagem de dono (barbeiro ou cliente) que o cancelamento. Revalida conflito via `HasConflictAsync(appointment.BarberProfileId, appointment.ProfessionalId, ...)` — desde a Entrega 1, escopado pelo profissional já atribuído ao agendamento (antes era a barbearia inteira). `Reschedule()` sempre volta o status pra `Pending` (perde a confirmação anterior, comportamento pré-existente, não alterado).
- Também não é usado pelo `BookingFlowModal` — é ação de tela separada (`AppointmentsPage.tsx`/`AgendaPage.tsx`).

---

## 10. WhatsApp

- **Existe confirmação?** Sim — `AppointmentService.CreateAsync` chama `whatsApp.SendConfirmationAsync(...)` logo após criar o agendamento (`AppointmentService.cs`, dentro de `try/catch` que engole qualquer erro — "WhatsApp é opcional", não derruba a criação do agendamento se falhar).
- **Existe lembrete?** Sim — `ReminderHostedService` (job em background, roda a cada 5 minutos), busca agendamentos `Confirmed` com `ScheduledAt` entre 45 e 75 minutos no futuro e `ReminderSent == false`, dispara `WhatsAppService.SendReminderAsync` via `INotificationService.NotifyClientReminder` e marca `ReminderSent = true`.
- **Existe integração de verdade?** Depende de configuração externa — `WhatsAppService` faz uma chamada HTTP pra uma API configurável (`WhatsApp:ApiUrl`/`Token` em appsettings), não é uma integração nativa da Meta/WhatsApp Business embutida. Sem essa config em produção, os envios falham silenciosamente (comportamento by-design, "best effort").
- **Quais serviços são chamados**: `IWhatsAppService.SendConfirmationAsync` (na criação), `SendReminderAsync` (no job de lembrete). `SendCancellationAsync` existe na interface mas **não encontrei nenhuma chamada real a ele** — cancelamento hoje só notifica in-app (`NotifyClientCancelled`), não manda WhatsApp de cancelamento. Vale registrar como lacuna pequena.

---

## 11. Problemas encontrados

**Críticos**: nenhum encontrado. O fluxo de criação já herda toda a proteção de concorrência/conflito da Entrega 1.

**Médios**:
1. `BarberStandalonePage.tsx` tem uma implementação de agendamento morta e paralela (`handleBook`, `selectedSlot`, query de slots própria) que **não usa `professionalId`** — hoje inofensiva porque não está conectada a nenhum botão, mas é um risco real se alguém reconectar esse código sem perceber que ele não passou pela Entrega 1. Dispara uma chamada de API desnecessária toda vez que o modal abre nessa página (linha 420-424).
2. `SendCancellationAsync` existe na interface `IWhatsAppService` mas nunca é chamado — cliente não recebe WhatsApp quando um agendamento é cancelado, só notificação in-app.
3. Nenhuma das queries de apoio do modal (serviços, profissionais, upsells, posts) trata erro de rede — falha vira silenciosamente "lista vazia" na tela, sem indicar que algo deu errado.

**Baixos**:
4. Checagem de login acontece em dois momentos diferentes dependendo de como o cliente entrou no fluxo (§1, passo 3) — inconsistente, mas não quebra nada, só é uma experiência ligeiramente diferente conforme o ponto de entrada.
5. Seleção de data limitada a uma janela fixa de 14 dias corridos, sem navegação por mês/calendário completo.
6. Tela de sucesso não linka pra "Meus Agendamentos" nem invalida a query `['my-appointments']` — se o cliente for direto pra essa tela depois, os dados podem estar desatualizados até o React Query refazer o fetch por conta própria (`staleTime` de 30s configurado globalmente, então o atraso é pequeno, mas existe).
7. Duplicidade inofensiva: `onClick` do chip de data já limpa `selectedTime` manualmente, e o `useEffect` de limpeza faria o mesmo — não é bug, só código redundante.

---

## 12. Lacunas

Pra considerar a Entrega 2 "pronta" (implementação, não esta auditoria):

1. Remover ou reconectar corretamente a via morta de `BarberStandalonePage.tsx` (decisão: apagar é o mais simples, já que `BookingFlowModal` já cobre o mesmo caso de uso corretamente).
2. Tratamento de erro visível nas queries de apoio (serviço, profissional, upsell) — hoje erro de rede parece "sem dados cadastrados".
3. Unificar o momento da checagem de login (escolher um dos dois padrões e aplicar nos dois pontos de entrada).
4. Ligar `SendCancellationAsync` no fluxo de cancelamento (hoje só notificação in-app).
5. Considerar invalidar `['my-appointments']`/oferecer link direto na tela de sucesso.

Nenhuma dessas lacunas depende de mudança de arquitetura ou de banco — todas são ajuste de código dentro do que já existe.

---

## 13. Dependências da Entrega 3

- **Nada do agendamento público em si depende da Entrega 3** (agenda interna) pra funcionar — os dois fluxos usam o mesmo motor de back-end (`AppointmentService`), mas são independentes na prática.
- O que a Entrega 3 vai precisar **de volta** da Entrega 1 (não o contrário): o mesmo `HasConflictAsync`/`GetAvailableSlotsAsync` por profissional, já pronto.
- Ponto de atenção cruzado: se a Entrega 3 (agenda interna) implementar reatribuição manual de profissional com checagem de conflito (lacuna já registrada no relatório da Entrega 1, §11), isso não afeta o agendamento público, mas os dois deveriam continuar usando a mesma função de conflito pra não divergir de novo.

---

## 14. Arquitetura

Confirmado por leitura direta do código, sem exceção encontrada em nenhum ponto do fluxo público auditado:

- **`User`** = identidade — todo cliente do fluxo público é resolvido a partir do `UserId` do JWT (`clientUserId` em `CreateAsync`), nunca criado ou buscado por telefone/e-mail nesse caminho.
- **`Professional`** = vínculo — `selectedProfessionalId` no front sempre se refere a um `Professional.Id` (vínculo com a barbearia atual), nunca a um `User.Id` diretamente.
- **`Availability`** = disponibilidade do vínculo — `GetAvailableSlotsAsync` (chamado por `GetSlots`) já usa a resolução por `ProfessionalId` da Entrega 1 corretamente.
- **`Appointment`** = o atendimento em si, com `ProfessionalId` apontando pro vínculo responsável.

Nenhuma decisão arquitetural da Entrega 1 foi ou precisa ser alterada pra Entrega 2 — o agendamento público já é, hoje, o principal consumidor do motor construído na Entrega 1.

---

## 15. Plano de implementação (ordem sugerida, não executado)

1. Remover o código morto de agendamento em `BarberStandalonePage.tsx` (`handleBook`, `selectedSlot`, `setSelectedSlot`, a query de slots duplicada) — risco baixo, é exclusão de código não utilizado.
2. Padronizar o momento da checagem de login nos dois pontos de entrada do `BookingFlowModal` (escolher: sempre no clique do botão, ou sempre no avanço de step — não os dois critérios diferentes coexistindo).
3. Adicionar tratamento de erro visível nas queries de apoio (serviços/profissionais/upsells) — estado de erro distinto de "lista vazia".
4. Ligar `SendCancellationAsync` no `CancelAsync` (pequeno, isolado, sem risco pro resto do fluxo).
5. Avaliar invalidar `['my-appointments']`/adicionar link na tela de sucesso — melhoria de UX, não bloqueador.
6. (Opcional, decisão de produto) Ampliar a janela de seleção de data além de 14 dias fixos, se fizer sentido pro negócio.
7. Testes automatizados cobrindo o fluxo de criação via `POST /appointments` a partir da perspectiva pública (já parcialmente coberto pelos testes da Entrega 1 no nível de serviço — validar se cobre os casos de erro exibidos no front).
8. Validação final: repetir manualmente o fluxo completo (serviço → profissional → horário → confirmação → sucesso) num navegador real, incluindo o caso "qualquer profissional" e o caso de conflito (dois clientes/duas abas).
