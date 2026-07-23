# Flow — Visão Geral do Sistema

> Documento de referência para qualquer pessoa (ou IA) entender rapidamente o que o Flow é, como está construído, o que já existe funcionando, quais são as regras de negócio críticas e o que ainda falta. Gerado em 2026-07-20 a partir de inspeção direta do código-fonte.

---

## 1. O que é o Flow

SaaS de agendamento e gestão para barbearias (arquitetura pensada para ser clonável para outras verticais — clínicas, salões, etc — mas hoje 100% barbearia). Cobre:

- Agendamento online do cliente final (marketplace de barbearias + página pública individual `/b/:id`)
- Operação do dia a dia da barbearia: agenda, walk-in, PDV (venda de produto/serviço extra no balcão), confirmação/conclusão de atendimento
- Gestão de equipe: profissionais com login próprio, comissão por serviço, metas, fechamento de repasse (settlement)
- Financeiro: split automático barbearia × profissional, relatórios, metas mensais (barbearia e por profissional)
- Marketing/retenção: cupons, promoções, upsells no checkout, avaliações, feed social (posts/likes/comments)
- Loja: loja central (produtos da plataforma) + mini-loja por barbearia, com comissão de indicação
- Admin: aprovação de acesso admin, moderação de produtos/loja, notificações broadcast

Nome do namespace no backend ainda é `BarberShop.*` (histórico do projeto, antes chamado "Barbearia Rafa").

---

## 2. Arquitetura técnica

**Backend**: .NET 8, Clean Architecture em 4 projetos:
- `BarberShop.Domain` — entidades, enums, regras de negócio no próprio domínio (métodos como `Complete()`, `RecordFinancialSplit()`, `SetMonthlyGoal()`)
- `BarberShop.Application` — services de orquestração (`AppointmentService`, `AuthService`, `CouponService`, etc) e interfaces
- `BarberShop.Infrastructure` — EF Core, repositórios, migrations, serviços técnicos (geocoding, WhatsApp, notificações)
- `BarberShop.API` — controllers REST, autenticação JWT, hosted services (jobs em background)

Banco: SQLite em dev, PostgreSQL em produção (Neon/Render) — trocado via variável de ambiente `DATABASE_URL`.

**Frontend**: `barbershop-frontend/` — React 19 + Vite + TypeScript, React Router v7, Tailwind CSS v4, TanStack React Query (cache de servidor), Context API (sem Redux/Zustand) para auth/carrinho/tema, Framer Motion + GSAP para animação, Recharts para gráficos, Axios com refresh token automático.

**Autenticação**: JWT com refresh token. 4 tipos de usuário (`UserType`): Client, Barber, Professional, Admin — cada um com sua própria "home" e conjunto de rotas protegidas por role.

---

## 3. Modelo de domínio (entidades principais)

Todas herdam de `BaseEntity` (Id, CreatedAt, UpdatedAt, IsActive, soft-delete via `Deactivate()`).

| Entidade | Papel |
|---|---|
| `User` | Conta de login. 1:1 opcional com `BarberProfile` ou `ClientProfile`. Profissional também é `User` (`UserType.Professional`) vinculado a um `Professional`. |
| `BarberProfile` | A barbearia em si: dados públicos, endereço/geo, pagamento aceito, `CommissionPercent` da loja, `MonthlyGoal`, integração Fidelix. |
| `ClientProfile` | Cliente final: contador de atendimentos, pontos de fidelidade. |
| `Professional` | Funcionário da barbearia. Pode ou não ter login próprio (`UserId?`). Comissão padrão de produto/serviço + `MonthlyGoal`. |
| `ProfessionalServiceCommission` | Override de % de comissão para um profissional em um serviço específico (mais granular que o padrão). |
| `Service` | Serviço oferecido (preço, duração, categoria). |
| `Appointment` | **Entidade central.** Máquina de estados (`AppointmentStatus`): Pending → Confirmed → InProgress → Completed (ou Cancelled/NoShow). Carrega snapshot do split financeiro no momento da conclusão. |
| `AppointmentUpsellItem` | Item extra vendido dentro de um agendamento (upsell no checkout ou venda PDV avulsa). |
| `BookingUpsell` | Oferta de upsell configurada pelo barbeiro (produto ou serviço, com desconto) que aparece no fluxo de agendamento do cliente. |
| `Coupon` / `UserCoupon` | Cupom (campanha, global ou de uma barbearia) e a instância resgatada/concedida para um usuário específico. |
| `Promotion` / `BarberPromotion` | Banner/campanha de marketing, pode ser associada a N barbearias. |
| `Product` / `Order` / `OrderItem` / `BarberCommission` | Loja: produto (central ou de uma barbearia), pedido, item do pedido, comissão de indicação quando a venda veio de um link de barbeiro. |
| `Post` / `PostPhoto` / `Like` / `Comment` | Feed social da barbearia. |
| `Review` | Avaliação (1-5) vinculada a um `Appointment` concluído; recalcula `AverageRating` da barbearia. |
| `Availability` / `DayOff` | Grade de horário semanal + folgas pontuais do barbeiro. |
| `BarberSubscription` | Assinatura do plano Pro (`Active`/`Expired`/`Cancelled`). |
| `AdminRequest` | Fluxo de aprovação para virar Admin (pending/approved/rejected). |

Diagrama simplificado de relação (financeiro):

```
BarberProfile ─┬─ Service ──┐
               ├─ Professional ─┬─ ProfessionalServiceCommission
               │                └─ (login próprio via User, opcional)
               └─ Appointment ──┬─ Service (snapshot preço)
                                 ├─ Professional (opcional)
                                 ├─ AppointmentUpsellItem[]
                                 ├─ UserCoupon (desconto aplicado)
                                 └─ campos de split: ShopAmount, ProfessionalAmount,
                                    PaymentReceivedBy, SettlementStatus
```

---

## 4. Regras de negócio críticas (o que não é óbvio olhando só a tela)

### 4.1 Split financeiro (o coração do sistema)
Quando um agendamento é concluído **e tem um `Professional` atribuído**, o sistema calcula automaticamente:
- `ShopAmount` = parte que fica com a barbearia
- `ProfessionalAmount` = parte que vai para o profissional
- Usa o **% de comissão específico do serviço** (`ProfessionalServiceCommission`) se existir; senão cai no % padrão do `Professional` (`ServiceCommissionPercent`/`ProductCommissionPercent`, dependendo se é serviço ou produto vendido).
- Desconto de cupom é **subtraído proporcionalmente** da parte do profissional (não da barbearia).
- Receita efetiva usada em relatórios sempre é: `Service.Price + UpsellsTotal - DiscountAmount` (nunca só o preço bruto do serviço) — função `EffectiveRevenue` no `ReportsController`.
- `PaymentReceivedBy` registra quem recebeu o dinheiro na hora (Shop/Professional/App) — importante porque define quem "deve" repasse para quem.
- `SettlementStatus` (Pendente/Repassado) controla o fechamento de período: o barbeiro marca como repassado via `PUT /professionals/{id}/settle`.
- Isso é calculado tanto no fluxo "barbeiro conclui direto" quanto "profissional conclui pelo próprio login" (código unificado em `RecordProfessionalFinancialSplitAsync`, dentro de `AppointmentService`).

### 4.2 Ownership / autorização
Todo endpoint de mutação em recurso "de um barbeiro" (serviço, upsell, cupom, foto, cancelamento/reagendamento de agendamento) valida que o registro pertence ao barbeiro autenticado antes de permitir a ação. Isso foi auditado e corrigido em várias rotas nesta sessão (Services, Upsells, fotos, cupons, cancel/reschedule).

### 4.3 Timezone
Backend sempre trabalha em UTC. Conversão para horário de Brasília é manual: `+/- 3 horas` fixo (sem horário de verão, já abolido no Brasil). Usado em cálculo de slot disponível e em agrupamentos por hora nos relatórios (`ScheduledAt.AddHours(-3).Hour`).

### 4.4 Cupons
- Cupom pode ser global (`TargetBarberId == null`) ou exclusivo de uma barbearia.
- Barbeiro pode **conceder diretamente** um cupom a um cliente específico (`POST /coupons/{id}/grant`), sem o cliente precisar resgatar sozinho — usado na página de Relatórios, seção "Clientes da Barbearia", com dedupe (não deixa conceder duas vezes sem confirmação explícita na UI) e respeito ao `TotalLimit` do cupom.
- Também existe sorteio aleatório de cupom (`POST /coupons/generate`), limitado a 1 por usuário.

### 4.5 Metas (Meta Mensal)
Existem duas metas independentes mas exibidas de forma cruzada: `BarberProfile.MonthlyGoal` (meta da barbearia inteira) e `Professional.MonthlyGoal` (meta individual). Cada uma é editável tanto pela visão do barbeiro (Financeiro) quanto — no caso do profissional — pelo próprio profissional (Ganhos). Persistidas de verdade no banco (não é mock).

### 4.6 Gráficos com poucos dados
Recharts (`AreaChart`/`LineChart`) desenha um ponto solto e sem linha quando há menos de 2 pontos de dado — visualmente parece quebrado. Padrão estabelecido no código: sempre checar `array.length < 2` e mostrar uma mensagem amigável no lugar do gráfico nesse caso.

### 4.7 Base de clientes é da barbearia, não do profissional
Decisão de produto explícita: o relatório de "Clientes Recorrentes" agrega por **toda a barbearia** (todos os profissionais + atendimento direto), não por profissional individual — para que a barbearia não perca a base de clientes se um profissional sair.

---

## 5. Mapa de endpoints (API) — por controller

| Controller | Rota base | Quem acessa | Resumo |
|---|---|---|---|
| `AuthController` | `/api/auth` | Público/qualquer logado | registro (cliente/barbeiro), login, login Google, refresh, logout, `/me` |
| `AdminAuthController` | `/api/admin/auth` | Público + Admin | solicitação de acesso admin, aprovação/rejeição |
| `AdminController` | `/api/admin` | Admin | produtos da loja central, config da loja, broadcast de notificação, pedidos, clientes |
| `BarbersController` | `/api/barbers` | Público + Barber | busca, perfil público, perfil próprio, upload de banner/logo/fotos, meta, clientes da barbearia, WhatsApp |
| `ServicesController` | `/api/services` | Barber | CRUD de serviços |
| `AvailabilityController` | `/api/availability` | Barber | grade de horários |
| `AppointmentsController` | `/api/appointments` | Client/Barber/Professional | ciclo de vida completo do agendamento, walk-in, PDV, slots disponíveis |
| `ProfessionalsController` | `/api/professionals` | Barber/Professional | CRUD de equipe, comissões por serviço, metas, ganhos, resumo financeiro, fechamento de repasse, acesso/login do profissional |
| `ReportsController` | `/api/reports` | Barber | relatório de receita completo (mês/serviço/dia/categoria/hora, top clientes) |
| `DashboardController` | `/api/dashboard` | Barber | resumo do dia |
| `CouponsController` | `/api/coupons` | Público + Client + Barber | cupons ativos, resgate, sorteio, criação, concessão manual |
| `PromotionsController` | `/api/promotions` | Público + Admin | banners/campanhas |
| `UpsellsController` | `/api/upsells` | Público + Barber | ofertas de upsell |
| `PostsController` | `/api/posts` | Público + Barber + logado | feed social, likes, comentários |
| `ReviewsController` | `/api/reviews` | Client | avaliação pós-atendimento |
| `RankingController` | `/api/ranking` | Público | ranking de barbearias |
| `StoreController` | `/api/store` | Público + Client + Barber | loja central, pedidos, comissão de indicação |
| `MyProductsController` | `/api/my-products` | Barber | mini-loja própria do barbeiro |
| `SubscriptionsController` / `PlansController` | `/api/subscriptions`, `/api/plans` | Barber / Público | assinatura do plano Pro |
| `UsersController` | `/api/users` | Logado | perfil, notificações |

Jobs em background: `ReminderHostedService` (lembrete de agendamento 45-75min antes) e `OrderExpiryHostedService` (cancela pedido pendente há +30min e devolve estoque).

---

## 6. Mapa de telas (frontend)

### Público / marketing
`/` Home · `/busca` marketplace/feed · `/mapa` mapa das barbearias · `/ranking` ranking · `/planos` planos · `/b/:id` página standalone de uma barbearia (link compartilhável) · `/barbers/:id` perfil dentro do app · `/loja` loja central

### Cliente
`/appointments` meus agendamentos · `/loja/checkout` checkout · `/pagamento` pagamento de agendamento · `/profile` perfil

### Barbeiro (dono)
`/dashboard` visão geral do dia · `/agenda` agenda operacional · `/relatorios` analytics avançado (o mais rico em gráficos) · `/financeiro` split e metas · `/profissionais` + `/profissionais/:id` equipe · `/meus-clientes` CRM · `/cupons` marketing · `/ofertas` upsells · `/produtos` mini-loja · `/minha-pagina` editor da página pública · `/configuracoes` dados da barbearia · `/conexoes` integrações (WhatsApp, Pix, Google Agenda, Fidelix)

### Profissional (funcionário com login próprio)
`/minha-area` home do profissional · `/atendimento/:id` tela full-screen tipo kiosk durante o atendimento · `/meus-ganhos` financeiro pessoal

### Admin
`/admin/login`, `/admin/solicitar`, `/admin` (painel único: solicitações, produtos, loja, notificações broadcast, pedidos, clientes)

---

## 7. O que está simulado / incompleto (gaps reais, verificados no código)

Isto é o que falta de verdade — sem chute, tudo confirmado por grep no código:

1. **Nenhum gateway de pagamento real.** Todo fluxo de pagamento (checkout da loja, pagamento de agendamento, assinatura do plano Pro) é simulado: QR code Pix gerado manualmente (payload EMV feito à mão, sem validar com banco nenhum), sem integração com Stripe/Mercado Pago/PagSeguro/etc. Já está **rotulado como "modo demonstração" na UI** (decisão do Rafael, feita nesta sessão) em `LojaCheckoutPage.tsx` e `BarberStandalonePage.tsx`. `PagamentoPage.tsx` e `PlanosPage.tsx` ainda simulam sem aviso explícito na tela.
2. **Login Google não vai funcionar em produção**: `src/main.tsx` tem um `GOOGLE_CLIENT_ID` placeholder (`'SEU_CLIENT_ID_DO_GOOGLE_AQUI...'`) nunca substituído por uma credencial real.
3. **Excluir cupom não implementado**: `CuponsPage.tsx` mostra toast "Remoção disponível em breve" — o botão existe mas não faz nada no backend.
4. **"Gerador de catálogo com IA"** em `MinhaPaginaPage.tsx` é só um botão anunciado, sem funcionalidade por trás.
5. **Mapa usa coordenadas simuladas** para barbearias sem endereço geocodificado (fallback "realista" ao redor de Jundiaí) — cosmético, não é dado real de localização.
6. **Conexões (`ConexoesPage.tsx`)**: WhatsApp, Pix e Google Agenda aparecem como "disponíveis" mas o estado de conexão é só salvo no `localStorage` do navegador — não há de fato uma integração OAuth/API por trás, exceto a Fidelix (que consulta uma API externa real).
7. **`WhatsAppService`** (envio de mensagens de confirmação/lembrete) depende de uma API HTTP externa configurável (`WhatsApp:ApiUrl`/`Token`) que precisa ser configurada em produção — se não configurada, falha silenciosamente sem quebrar o fluxo principal.
8. **`ITokenService`, `IFileStorageService`, `ICurrentUserService`** são interfaces declaradas em `IAuthService.cs` sem implementação visível em `Application/Services` — provavelmente implementadas em `Infrastructure` (vale conferir se não é resíduo morto).
9. **Mistura de padrão de acesso a dados**: parte dos controllers usa repositórios (`IBarberRepository` etc.), parte usa `AppDbContext` direto — inconsistência de estilo, não bug, mas vale padronizar um dia.

Não há nenhum `TODO`/`FIXME` literal no código — os itens acima foram encontrados por indícios reais (strings "simulado", "em breve", dados mock, placeholders).

---

## 8. Convenções e padrões estabelecidos (para manter consistência em features novas)

- Toda mutação em recurso de barbeiro precisa checar ownership antes de agir.
- Receita "de verdade" em qualquer relatório = `Service.Price + UpsellsTotal - DiscountAmount`, nunca preço bruto.
- Split financeiro só existe quando há `Professional` atribuído ao agendamento.
- Nenhuma feature nova deveria ficar isolada — a diretriz de produto (Rafael) é sempre conectar dados/insights a uma ação real dentro do sistema (ex: lista de clientes recorrentes → botão de enviar cupom, reaproveitando o sistema de cupons já existente).
- Gráficos de linha/área com <2 pontos: mostrar placeholder, não o gráfico quebrado.
- Fuso: sempre BRT = UTC-3, fixo, sem DST.
- Migrations em SQLite: `SumAsync` não suporta `decimal` — sempre materializar em lista antes de somar quando a expressão for decimal.

---

## 9. Como rodar localmente

**Backend**:
```
dotnet build BarberShop.API
dotnet run --project BarberShop.API --urls http://localhost:7000
```
Swagger em `http://localhost:7000/swagger`.

**Frontend**:
```
cd barbershop-frontend
npm run dev   # http://localhost:5173
```
Typecheck: `npx tsc -p tsconfig.app.json --noEmit` (rodar de dentro de `barbershop-frontend`; na raiz é um no-op silencioso).

**Migrations**:
```
dotnet ef migrations add <Nome> --project BarberShop.Infrastructure --startup-project BarberShop.API
dotnet ef database update --project BarberShop.Infrastructure --startup-project BarberShop.API
```
