# RELATÓRIO — Entrega 2: Agendamento Público

> Jornada de Agendamento, Entrega 2 de 5. Implementação controlada sobre `ENTREGA_2_AUDITORIA_AGENDAMENTO_PUBLICO.md`, já aprovado. Entrega 1 permanece congelada — nenhuma decisão arquitetural dela foi tocada. Gerado em 2026-07-20, **atualizado em 2026-07-21 com as correções pós-entrega da seção 13**.

---

## 1. Resumo

O fluxo público continua centralizado inteiramente em `BookingFlowModal.tsx`, sem segunda implementação paralela. Os sete ajustes definidos foram implementados:

- **Parte A**: removida a implementação morta de agendamento em `BarberStandalonePage.tsx` (nunca esteve conectada a nenhum botão).
- **Parte B**: login agora é exigido **antes** de abrir o modal, nos 4 pontos de entrada (botão genérico e clique em serviço, nas duas páginas públicas), com `returnTo` consistente.
- **Parte C**: serviços, profissionais, horários e upsells agora diferenciam carregando / vazio / erro — erro nunca mais parece "lista vazia", e tem retry usando o `refetch` da própria query.
- **Parte D**: sucesso invalida `['my-appointments']` de verdade e oferece ação direta pra `/appointments` (reaproveitando `AppointmentsPage.tsx` já existente), mantendo "Fechar".
- **Parte E**: cancelamento agora avisa o cliente por WhatsApp (melhor esforço, igual à confirmação), sem tocar em `SendCancellationAsync` (que já existia pronto, só nunca era chamado).
- **Parte F**: 6 testes automatizados novos no backend.
- **Parte G**: 7 cenários de validação manual, todos no navegador de verdade, com evidência de rede/estado — todos passaram.

---

## 2. Arquivos alterados

**Frontend:**
- `barbershop-frontend/src/pages/BarberStandalonePage.tsx` — remoção de código morto (Parte A) + gate de login nos dois pontos de entrada (Parte B).
- `barbershop-frontend/src/pages/BarberProfilePage.tsx` — gate de login nos dois pontos de entrada (Parte B).
- `barbershop-frontend/src/components/BookingFlowModal.tsx` — novo componente `ErrorState`; estados de erro em serviços/profissionais/horários/upsells (Parte C); invalidação de `my-appointments` + botão "Ver Meus Agendamentos" no sucesso (Parte D).

**Backend:**
- `BarberShop.Application/Services/AppointmentService.cs` — `CancelAsync` passa a chamar `whatsApp.SendCancellationAsync` (melhor esforço) depois de persistir o cancelamento (Parte E).

**Testes (projeto já existente desde a Entrega 1):**
- `BarberShop.Tests/TestFakes.cs` — `FakeWhatsAppService` ganhou rastreamento de chamadas de cancelamento e opção de simular falha.
- `BarberShop.Tests/TestFixture.cs` — novo overload de `BuildService` que expõe o fake do WhatsApp pro teste.
- `BarberShop.Tests/AppointmentCancelTests.cs` (novo arquivo) — os 6 testes da Parte F.

Nenhuma migration, nenhum endpoint novo, nenhuma mudança de contrato de API.

---

## 3. Código morto removido

Em `BarberStandalonePage.tsx`, confirmado por grep antes de remover que nada mais no arquivo referenciava:
- `selectedSlot` / `setSelectedSlot` (estado).
- `booking` / `setBooking` (estado, só usado dentro da própria função morta).
- `handleBook` (função — 0 chamadas em qualquer `onClick` do arquivo).
- A query de slots duplicada (`queryKey: ['slots', id, selectedService?.id, selectedDate]`, sem `professionalId`, sem passar pelo motor da Entrega 1).
- **Efeito cascata identificado e também removido**: `showPostBooking`/`setShowPostBooking` só era setado como `true` dentro do `handleBook` morto — ao remover `handleBook`, esse estado ficava impossível de ativar. O bloco de UI inteiro que dependia dele ("Post-Booking Suggestion Modal", ~70 linhas, sugestão de produtos depois de agendar) também foi removido, porque nunca mais poderia aparecer na tela.
- A query `store-products-standalone` teve a condição `enabled: activeSection === 'loja' || showPostBooking` simplificada pra `enabled: activeSection === 'loja'` — ela continua servindo a aba "Produtos" normalmente, só perdeu a referência ao estado morto.

Confirmado depois da remoção: `CheckCircle` e `ShoppingBag` (ícones usados só no bloco removido) continuam em uso em outras partes do arquivo — nenhum import ficou órfão.

---

## 4. Regra final de autenticação

> ⚠️ **Superada pela seção 13.** O comportamento abaixo (redirecionar para `/login`) foi a versão original da Entrega 2 e **não é mais o comportamento atual** — o login foi corrigido para nunca sair da página pública. Mantido aqui só como histórico; ver §13.1 para a versão vigente.

**Antes de abrir o `BookingFlowModal`, em qualquer ponto de entrada (versão original, substituída):**

```
Não autenticado → redireciona para /login?returnTo=<página atual> → modal NÃO abre
Autenticado      → abre o modal normalmente
```

Aplicada de forma idêntica nos 4 pontos:
1. `BarberProfilePage.tsx` — botão "Agendar Novo Horário" (genérico).
2. `BarberProfilePage.tsx` — clique num serviço específico da lista.
3. `BarberStandalonePage.tsx` — botão "Agendar" da barra lateral (genérico).
4. `BarberStandalonePage.tsx` — botão "Agendar Horário" de cada card de serviço.

Todos usam agora o mesmo helper local `goToLogin()` (`navigate('/login?returnTo=' + encodeURIComponent(location.pathname + location.search))`), reaproveitando exatamente o padrão que já existia dentro do próprio `BookingFlowModal` — não foi inventado um mecanismo novo.

**"Preservar o serviço escolhido"**: quando autenticado, `setSelectedService(s)` continua sendo chamado antes de abrir o modal exatamente como antes — nada mudou nesse caminho. Quando não autenticado, o clique nem chega a selecionar o serviço (a pessoa é redirecionada antes), então não há estado de serviço pra preservar através do redirect — não foi implementada nenhuma persistência entre páginas pra isso (não foi pedido, e teria sido escopo além do ajuste).

**Defesas internas mantidas**: as checagens de `!user`/`!isClient` que já existiam dentro do `BookingFlowModal` (na transição Horário→Confirmar e dentro de `handleConfirm`) **não foram removidas** — continuam ali como segunda camada, agora redundante na prática (porque o modal só abre autenticado), exatamente como pedido.

---

## 5. Tratamento de loading, vazio e erro

| Consulta | Carregando | Vazio | Erro |
|---|---|---|---|
| Serviços | spinner | "Nenhum serviço cadastrado." | "Não foi possível carregar os serviços." + Tentar novamente |
| Profissionais | (sem spinner dedicado — seção só aparece com dado) | seção não aparece (comportamento original, barbearia sem equipe) | "Não foi possível carregar os profissionais." + Tentar novamente (compacto, não empurra o resto da tela) |
| Horários | spinner | "Sem horários disponíveis" | "Não foi possível carregar os horários." + Tentar novamente |
| Upsells (confirmação) | — | seção simplesmente não aparece (upsell é decorativo) | aviso inline pequeno + Tentar novamente, **não bloqueia** o botão de confirmar |

Retry sempre usa `refetch` da própria query (React Query) — nenhuma lógica de retry nova foi inventada. Posts/portfólio/fotos não ganharam tratamento de erro (não fazem parte da jornada principal, por instrução explícita).

Validado ao vivo (Parte G, Cenário 5): com o backend desligado, `BookingFlowModal.tsx` mostrou "Não foi possível carregar os serviços." com botão "Tentar novamente" — que, depois de o backend voltar, recarregou a lista corretamente com um clique.

---

## 6. Comportamento da tela de sucesso

Ao criar o agendamento com sucesso:
1. `qc.invalidateQueries({ queryKey: ['my-appointments'] })` roda no `onSuccess` do `createMutation` — confirmado em rede real (Parte G, Cenário 2): logo após o `POST /api/appointments → 201 Created`, um novo `GET /api/appointments/my` disparou sozinho.
2. A confirmação visual (ícone, resumo do agendamento, prompt de avaliação) continua idêntica.
3. Novo botão primário **"Ver Meus Agendamentos"** navega para `/appointments` (rota real, `AppointmentsPage.tsx`, já existente — nenhuma página nova foi criada) e fecha o modal.
4. "Fechar" continua disponível, agora como ação secundária (texto simples abaixo do botão principal), não removida.

Validado ao vivo: clicar em "Ver Meus Agendamentos" levou para `/appointments`, que mostrou "Ativos: 1" com o agendamento recém-criado na lista, sem precisar de refresh manual da página.

---

## 7. WhatsApp de cancelamento

`IWhatsAppService.SendCancellationAsync(phone, clientName, scheduledAt)` **já existia pronto e funcional** em `WhatsAppService.cs` (Application) — nunca precisou de mudança de contrato. O único problema era que nada no sistema o chamava.

`AppointmentService.CancelAsync` agora, **depois** de `appointment.Cancel(reason)` + `SaveChangesAsync` terem rodado com sucesso:
- Busca o `User` do cliente (dono do agendamento, não de quem cancelou — a mensagem sempre vai pro cliente, mesmo quando é o barbeiro quem cancela).
- Chama `whatsApp.SendCancellationAsync(...)` dentro de um `try/catch` que engole qualquer exceção — mesma política "melhor esforço" já usada em `CreateAsync` pra confirmação.
- Nenhuma notificação in-app existente (`NotifyClientCancelled`/`NotifyBarberClientCancelled`) foi removida ou alterada.

Não foi necessário nenhum impedimento/documentação de bloqueio — a interface já servia exatamente o que a Parte E pedia, sem alterar contratos.

Validado ao vivo (Parte G): cancelamento de um agendamento de teste completou normalmente (WhatsApp não configurado em dev retorna cedo dentro de `SendMessageAsync`, sem lançar erro) — confirmado também nos testes automatizados abaixo, incluindo o caso do WhatsApp **lançando exceção de propósito**.

---

## 8. Testes automatizados

6 testes novos em `BarberShop.Tests/AppointmentCancelTests.cs`, mesma infraestrutura da Entrega 1 (SQLite real em memória, repositórios de produção, `AppointmentService` real):

| Teste | O que garante |
|---|---|
| `Cancel_ContinuaPersistindoMesmoSeWhatsAppFalhar` | Com o fake configurado pra lançar exceção, o cancelamento ainda assim é persistido (`Status == Cancelled`) — a falha do WhatsApp não desfaz nada. |
| `Cancel_QuandoConcluido_ChamaSendCancellationAsyncComDadosDoCliente` | `SendCancellationAsync` é chamado exatamente uma vez, com telefone/nome do **cliente** (mesmo quando é o **barbeiro** quem cancela) e o horário certo. |
| `Cancel_ClienteDono_Consegue` | Regra de autorização preservada: cliente dono cancela normalmente. |
| `Cancel_BarbeiroDono_Consegue` | Regra de autorização preservada: barbeiro dono da barbearia cancela normalmente. |
| `Cancel_ClienteQueNaoEDono_LancaUnauthorized` | Cliente que não é dono do agendamento não consegue cancelar (`UnauthorizedAccessException`), e o agendamento continua intacto. |
| `Cancel_BarbeiroDeOutraBarbearia_LancaUnauthorized` | Barbeiro de outra barbearia não consegue cancelar agendamento alheio, agendamento continua intacto. |

Resultado: **15 testes no total** (9 da Entrega 1 + 6 novos), todos passando.

---

## 9. Validações manuais

Todos os 7 cenários pedidos foram executados num navegador real (Chromium via preview), contra o backend/frontend rodando de verdade — não simulado.

| Cenário | Resultado |
|---|---|
| 1 — Cliente deslogado (botão genérico + clique em serviço, nas duas páginas) | ✅ Os 4 pontos de entrada redirecionam pra `/login?returnTo=...` sem abrir o modal. |
| 2 — Logado + profissional específico | ✅ Fluxo completo até sucesso; `POST /appointments` retornou `201` com o `professionalId` do profissional escolhido; item apareceu em "Meus Agendamentos" sem reload manual. |
| 3 — Logado + "Sem preferência" | ✅ Requisição de slots sem `professionalId`; resposta do `POST` confirmou autoatribuição real pelo backend (`professionalId` preenchido mesmo sem escolha explícita). |
| 4 — Troca de profissional | ✅ Horário selecionado (10:00) foi limpo ao voltar e trocar de profissional; nova requisição de slots disparou com o `professionalId` do novo profissional. |
| 5 — Erro de API | ✅ Com o backend desligado, apareceu "Não foi possível carregar os serviços." (não "lista vazia"); "Tentar novamente" recarregou corretamente depois do backend voltar. |
| 6 — Concorrência | ✅ Duas tentativas pro mesmo profissional/horário: a primeira (via UI) criou o agendamento (`201`); a segunda (requisição direta à API, mesmíssimo horário) foi rejeitada com `"Horário não disponível."`, sem duplicar nada. |
| 7 — Página standalone (`/b/:id`) | ✅ Rede confirmou **uma única** chamada de slots por combinação serviço/profissional/data — a duplicidade do código morto (Parte A) não existe mais. |

---

## 10. Builds e checks

```
dotnet build BarberShop.API   → 0 erros, 0 warnings
dotnet build BarberShop.Tests → 0 erros, 0 warnings
dotnet test  BarberShop.Tests → 15 aprovados, 0 falhas, 0 ignorados

cd barbershop-frontend
npx tsc -p tsconfig.app.json --noEmit → 0 erros
npm run build (tsc -b && vite build)  → build de produção concluído sem erro
npx eslint src/components/BookingFlowModal.tsx src/pages/BarberProfilePage.tsx src/pages/BarberStandalonePage.tsx
  → 117 erros/2 warnings, mas o número CAIU em BarberStandalonePage.tsx (76, era 82 na
    auditoria anterior) porque a remoção de código morto também removeu `any`/variáveis
    não usadas que já existiam ali. Nenhuma categoria nova de problema foi introduzida —
    são os mesmos padrões pré-existentes (`no-explicit-any`, `no-unused-vars`) já presentes
    no resto do projeto, incluindo em código que esta entrega não tocou.
```

---

## 11. Limitações restantes

- **Erros do backend voltam como HTTP 500 com stack trace, não como JSON estruturado.** Confirmado na validação do Cenário 6: a tentativa de conflito retornou `500` com o corpo cru da exceção .NET (`InvalidOperationException: Horário não disponível.` + stack trace completo), não um `400` limpo com `{ "message": "..." }`. O front-end ainda se recupera bem (o `onError` do `createMutation` cai no fallback genérico "Erro ao criar agendamento." quando não acha um campo `.message` no corpo), mas a mensagem específica do backend não chega ao usuário nesse formato, e expor stack trace é uma prática ruim de produção. **Isso já existia antes desta entrega** (não é causado por nada implementado aqui) e afeta a API inteira, não só agendamento — corrigir exigiria um middleware global de tratamento de exceção, fora do escopo definido ("não implementar" não listou isso explicitamente, mas também não foi pedido; registro como achado, não como pendência desta entrega).
- **A seção de profissionais no passo "Profissional" não tem spinner de carregamento dedicado** — ela só aparece quando os dados chegam (ou o erro, agora tratado). Não chega a ser um problema visível (a lista carrega rápido), mas é assimétrico em relação a serviços/horários, que têm spinner explícito.
- **Nenhuma das exclusões da lista "Não implementar" foi tocada** — confirmado item a item ao final deste relatório (§12).
- **Lint**: 117 apontamentos nos 3 arquivos alterados, mas nenhum novo em categoria — mesma dívida de estilo já presente no projeto (detalhado em §10).

---

## 12. Confirmação: arquitetura da Entrega 1 preservada

- `HasConflictAsync`, `GetAvailableSlotsAsync`, `AutoAssignProfessionalAsync`, `BlocksSlot`, `CountsTowardDailyLoad` — **nenhum foi alterado**. O agendamento público continua sendo o principal consumidor desse motor, exatamente como documentado na auditoria.
- `User` = identidade, `Professional` = vínculo, `Availability`/`DayOff` = disponibilidade do vínculo, `Appointment.ProfessionalId` = responsável pelo atendimento — nenhuma dessas definições foi tocada; a Entrega 2 só consumiu esse modelo já pronto (confirmado na prática: a resposta do `POST /appointments` sempre trouxe `professionalId` resolvido corretamente, seja escolha direta ou autoatribuição).
- Nenhuma migration foi criada. Nenhum endpoint foi criado, removido ou teve sua assinatura alterada — `POST /appointments`, `GET /appointments/slots`, `PUT /appointments/{id}/cancel` continuam exatamente com o mesmo contrato.
- Nenhum item da lista "Não implementar" foi implementado: cliente visitante, criação automática de cliente, busca por telefone/e-mail, calendário mensal, janela maior que 14 dias, reserva temporária de slot, idempotency key, reatribuição manual de profissional, disponibilidade configurável por profissional, múltiplos vínculos por login, mudanças no JWT, alterações de migration/schema — todos confirmadamente ausentes do diff desta entrega.

---

## 13. Correções pós-entrega (2026-07-21)

Depois da entrega original, Rafael identificou que o agendamento público ainda estava "vazando" pro sistema interno em três pontos, e que a regra de pagamento tinha uma falha de negócio. Todos os pontos abaixo foram corrigidos, testados e validados ao vivo no navegador.

### 13.1 Login deixou de navegar para `/login` — agora é popup na própria página

**Problema identificado**: ao clicar em "Agendar" deslogado, o cliente era redirecionado para a tela `/login` do sistema (mesma usada pelo dono da barbearia pra gerenciar o negócio) e só voltava pra página pública depois — quebrando a identidade visual de "minha página" que Rafael quer isolada do sistema interno.

**Correção**: novo componente `barbershop-frontend/src/components/auth/AuthPopup.tsx` — login e cadastro (toggle entre os dois modos) renderizados como popup **dentro** da página atual, sem navegação. Conectado em:
- `BookingFlowModal.tsx` — os 2 pontos internos que antes chamavam `navigate('/login?returnTo=...')` (no botão "Faça Login para Continuar" do passo Horário, e dentro de `handleConfirm`) agora abrem o popup (`setShowAuthPopup(true)`).
- `BarberStandalonePage.tsx` e `BarberProfilePage.tsx` — o `goToLogin()` que redirecionava foi trocado por um helper `requireAuth(action)`: se já logado, executa a ação na hora; se não, guarda a ação pendente, abre o popup, e executa a ação assim que o login/cadastro é concluído (ex: abrir o modal de agendamento no serviço certo).

Login e cadastro usam o mesmo `useAuth()`/`authApi` de sempre — não foi criado nenhum backend ou contrato de autenticação novo, só a casca de apresentação mudou de página cheia para popup.

**Validado ao vivo**: cliques em "Agendar" (deslogado) em `/b/preview` e em `/barbers/456e71b6-...` abriram o popup sem sair da URL da página; cadastro de conta nova e login com conta existente funcionaram, popup fechou sozinho e o agendamento continuou de onde parou.

**Pendência conhecida**: o visual do popup ainda é um placeholder (reaproveita o `glass-panel` padrão) — Rafael pediu que o login do cliente tenha uma cara visualmente diferente do login do sistema; isso depende de uma direção de design (prompt já preparado pra rodar no Gemini) que ainda não foi aplicada.

### 13.2 "Meus Agendamentos" saiu do sistema — agora vive dentro da página pública

**Problema identificado**: ver, pagar, cancelar e reagendar ficavam em `/appointments`, dentro do `<Layout>` do sistema — exigindo sair da página pública pra qualquer uma dessas ações, mesmo sem ter acabado de agendar.

**Correção**: novo painel `barbershop-frontend/src/components/appointments/MyAppointmentsPanel.tsx`, com toda a lógica portada de `AppointmentsPage.tsx` (abas Ativos/Histórico, cancelar, reagendar, avaliar — mesma `queryKey: ['my-appointments']`, mesma invalidação) mas reskinado pro visual dark/glass da página pública, aberto como popup em vez de rota.
- Novo submódulo de pagamento embutido: `barbershop-frontend/src/components/appointments/PaymentPanel.tsx` (Pix com QR real, cartão, dinheiro). A lógica de geração do payload Pix foi extraída para `barbershop-frontend/src/utils/pix.ts` e reaproveitada tanto pelo `PagamentoPage.tsx` (rota antiga, mantida) quanto pelo novo painel — sem duplicar a parte mais delicada (CRC16/TLV do Pix).
- Pontos de entrada: reaproveitado o ícone de usuário em `BarberStandalonePage.tsx` (antes abria um modal morto de "login por WhatsApp" que não fazia nada — removido) e um novo ícone de calendário em `BarberProfilePage.tsx`. Os dois exigem login (via `requireAuth`/`AuthPopup`) e funcionam mesmo sem ter acabado de agendar, como pedido.

**Validado ao vivo**: criei um agendamento de teste, paguei via Pix pelo painel (QR gerado, status virou "Pago"), cancelei outro (foi pro Histórico com o status certo) — em nenhum momento a URL saiu de `/barbers/456e71b6-...`.

### 13.3 Pagamento não pode mais acontecer antes da confirmação do barbeiro

**Problema identificado** (regra de negócio, apontado por Rafael): o botão "Pagar" aparecia mesmo com o agendamento ainda `Pending` (não aceito pelo barbeiro). Se o cliente pagasse e o barbeiro não pudesse atender aquele horário, geraria confusão de reagendamento com pagamento já feito.

**Correção em duas camadas**:
- **Frontend**: `MyAppointmentsPanel.tsx` e `AppointmentsPage.tsx` (sistema) só mostram "Pagar" quando `status === 'Confirmed'`. Enquanto `Pending`, aparece o aviso "Aguardando confirmação da barbearia — o pagamento libera depois que ela aceitar." no lugar do botão.
- **Backend (domínio)**: `BarberShop.Domain/Entities/Appointment.cs` — `MarkPaid()` agora lança `InvalidOperationException` se o status for `Pending` ("Aguarde a confirmação da barbearia antes de pagar.") ou `Cancelled`/`NoShow`. Essa é a camada que realmente protege a regra — mesmo que alguém chame a API de pagamento diretamente, sem passar pela UI, o sistema recusa.

Dois testes novos em `BarberShop.Tests/AppointmentPaymentTests.cs`: `MarkPaid_QuandoPendente_LancaErroENaoMarcaComoPago` e `MarkPaid_QuandoConfirmado_MarcaComoPago`.

**Validado ao vivo**: criei um agendamento (ficou `Pending`), abri "Meus Agendamentos" — apareceu o aviso amarelo, sem botão Pagar, só Reagendar/Cancelar.

### 13.4 Notificação de confirmação — o sino já existia pronto, só nunca estava ligado

**Descoberta**: o backend já dispara `NotifyClientConfirmed` (mensagem "Agendamento confirmado! ✅") sempre que o barbeiro confirma um agendamento (`ConfirmAsync`/`ProfessionalConfirmAsync` em `AppointmentService.cs`) — isso não precisou de nenhuma mudança. E o componente `NotificationsPanel.tsx` (badge de não-lidas, lista, marcar como lida, busca real em `/users/notifications`) **já existia pronto e completo** no projeto. O problema: ele nunca era renderizado em lugar nenhum — os dois sininhos visíveis no `Navbar.tsx` só chamavam `requestPermission` (pedido de permissão de push do navegador), sem mostrar nenhuma notificação real.

**Correção**: troquei os dois sinos mortos do `Navbar.tsx` (bloco do barbeiro e bloco do cliente) pelo `<NotificationsPanel />` real, e adicionei o mesmo componente em `BarberStandalonePage.tsx` (que não usa o `<Layout>` do sistema, então não herdava o Navbar). O hook `usePushNotifications`/`requestPermission` ficou órfão nesse ponto específico e foi removido do arquivo (não fazia nada além de pedir permissão sem usar o resultado).

**Validado ao vivo**: o sino agora abre um dropdown real, buscando `/users/notifications` de verdade — mostrou "Nenhuma notificação / Você está em dia!" corretamente pro cliente de teste (que nunca teve um agendamento confirmado por um barbeiro de verdade). O caminho "barbeiro confirma → notificação chega → badge acende" já existe no backend e não foi alterado; só não foi possível gerar esse cenário fim-a-fim nesta validação por falta de um login de barbeiro à mão — a validação confirma a fiação (busca real, estado vazio correto), não o disparo completo.

### 13.5 Builds e testes desta rodada

```
dotnet build BarberShop.Domain / Application / Tests / API → 0 erros, 0 warnings novos
dotnet test  BarberShop.Tests → 17 aprovados (15 + 2 novos), 0 falhas

cd barbershop-frontend
npx tsc -p tsconfig.app.json --noEmit → 0 erros
npm run build                          → build de produção sem erro
npx eslint (arquivos alterados)        → nenhuma categoria nova de problema;
  MyAppointmentsPanel.tsx e PaymentPanel.tsx (novos) saíram com 0 apontamentos
```

### 13.6 Arquivos novos/alterados nesta rodada

**Novos**: `components/auth/AuthPopup.tsx`, `components/appointments/MyAppointmentsPanel.tsx`, `components/appointments/PaymentPanel.tsx`, `utils/pix.ts`, `BarberShop.Tests/AppointmentPaymentTests.cs`.

**Alterados**: `BookingFlowModal.tsx`, `BarberStandalonePage.tsx`, `BarberProfilePage.tsx`, `pages/client/AppointmentsPage.tsx`, `pages/PagamentoPage.tsx` (só passou a importar `utils/pix.ts`), `components/layout/Navbar.tsx`, `BarberShop.Domain/Entities/Appointment.cs`.

Nenhuma migration nova. Nenhum contrato de API quebrado — o único endpoint com comportamento novo é `PUT /appointments/{id}/pay`, que passa a rejeitar (`400`/exceção de domínio) um agendamento `Pending`, o que é a correção pedida, não uma mudança de contrato.

---

## Status final

**ENTREGA 2 CONCLUÍDA, com correções pós-entrega aplicadas (§13).** Os 7 ajustes originais (Partes A-G) seguem implementados e válidos. Depois da entrega, Rafael identificou que login e "Meus Agendamentos" ainda vazavam pro sistema interno, e que o pagamento podia acontecer antes da confirmação do barbeiro — os quatro pontos (login em popup, Meus Agendamentos embutido com pagamento Pix/cartão/dinheiro, bloqueio de pagamento pré-confirmação em duas camadas, e ativação do sino de notificações que já existia mas nunca estava ligado) foram corrigidos, testados (17 testes de backend, 0 falhas) e validados ao vivo no navegador. Nenhuma decisão arquitetural da Entrega 1 foi alterada em nenhum momento. Pendência conhecida: visual definitivo do popup de login (aguardando direção de design).
