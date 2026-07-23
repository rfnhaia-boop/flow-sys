# AUDITORIA TÉCNICA — FLOW

> Auditoria read-only. Nenhum arquivo de código foi alterado. Gerada em 2026-07-20 a partir de leitura direta do código-fonte, execução de build/typecheck/lint, e inspeção de configuração de deploy. Repositório: `C:\Users\rafael\Projetos\barbearia-repo`.

---

## 1. Resumo executivo

O Flow **não é uma casca visual** — existe um back-end real (.NET 8, Clean Architecture, EF Core) com regras de negócio implementadas no domínio, persistência real (PostgreSQL em produção, SQLite em dev), autenticação JWT funcional e autorização por role aplicada no servidor (não só escondendo botão no front). A maior parte do que aparece na tela realmente lê/grava no banco.

**Onde o produto está:** muito mais perto de **acabamento** do que de reconstrução. Os módulos centrais de operação de uma barbearia — cadastro da empresa, serviços, profissionais, disponibilidade, agenda, agendamento (interno e público), atendimento, comissão/split financeiro e relatórios — estão implementados e conectados de ponta a ponta, com dados reais.

**O que precisa de atenção não é arquitetura, é lapidação pontual em 3 áreas:**
1. **Registro de pagamento**: existe `IsPaid`/`PaidAt` no agendamento, mas não existe um campo de "forma de pagamento" (dinheiro/Pix/débito/crédito/outro) preenchido pela equipe no fechamento do atendimento — hoje quem marca como pago é o **cliente**, não a equipe.
2. **Conflito de horário não é ciente de qual profissional foi escolhido** — o motor de disponibilidade (`GetAvailableSlotsAsync`/`HasConflictAsync`) verifica conflito por barbearia inteira, não por profissional. Numa barbearia com 4 cadeiras, isso pode bloquear incorretamente horários que na verdade estão livres em outro profissional.
3. **Armazenamento de imagem em disco local**, sem disco persistente configurado no `render.yaml` — funciona em dev, mas em produção no Render as fotos enviadas (banner, logo, galeria, produtos) seriam perdidas a cada redeploy.

Fora isso, o que falta para o MVP descrito (registro manual de pagamento + Pix estático + confirmação manual da equipe) é pequeno: a chave Pix já é cadastrada e persistida de verdade, e o QR Code Pix **não é fake** — é um payload EMV "Copia e Cola" real, com checksum CRC16 calculado corretamente a partir da chave Pix cadastrada. Falta só ligar isso a um passo de "equipe confirma recebimento" no fluxo de atendimento.

**Como cheguei nos números abaixo:** cada um dos 32 módulos pedidos foi classificado lendo o código do controller/serviço/entidade correspondente no back-end e o componente/página correspondente no front, e verificando se a chamada de API realmente existe e é usada (não é estimativa por amostragem).

- **15 de 32 módulos**: COMPLETO E FUNCIONAL
- **10 de 32 módulos**: FUNCIONAL COM PEQUENOS AJUSTES
- **3 de 32 módulos**: PARCIALMENTE IMPLEMENTADO
- **3 de 32 módulos**: NÃO ENCONTRADO (recuperação de senha self-service, tarefas/CRM de follow-up, log de auditoria)
- **1 de 32 módulos**: NÃO FOI POSSÍVEL VALIDAR (experiência mobile real em dispositivo)

Não há evidência de nenhum bloqueador que exija reescrever back-end, trocar banco ou mudar arquitetura.

---

## 2. Stack identificada

| Categoria | Tecnologia | Versão | Onde é usada | Observações |
|---|---|---|---|---|
| Linguagem back-end | C# / .NET | 8.0 (net8.0 nos `.csproj`) | `BarberShop.*` | Confirmado nos `.csproj` e uso de sintaxe C# 12 (primary constructors, ex: `AppointmentService(...)`) |
| Arquitetura back-end | Clean Architecture, 4 projetos | — | `BarberShop.Domain/Application/Infrastructure/API` | Domain sem dependência de Infra; Application define interfaces, Infra implementa |
| ORM | Entity Framework Core | 8.x (pacotes `Microsoft.EntityFrameworkCore.*`) | `BarberShop.Infrastructure` | Migrations reais em `Migrations/`, `AppDbContext` central |
| Banco (dev) | SQLite | — | `Program.cs:56-61`, `appsettings.Development.json` | `UseSqlite`, arquivo `barbershop.db` |
| Banco (prod) | PostgreSQL | via Npgsql.EntityFrameworkCore.PostgreSQL | `Program.cs:48-54` | Ativado quando env var `DATABASE_URL` existe; hospedado no Render conforme `render.yaml` |
| Autenticação | JWT Bearer + refresh token | `Microsoft.AspNetCore.Authentication.JwtBearer` | `Program.cs:63-78`, `AuthService.cs` | Hash de senha com BCrypt (custo 12), refresh token armazenado em `User.RefreshToken`/`RefreshTokenExpiry` |
| Rate limiting | `System.Threading.RateLimiting` (nativo .NET) | — | `Program.cs:92-103` | 100 requisições/min, política fixa global |
| Framework front-end | React | 19.x | `barbershop-frontend/package.json` | Confirmado por uso de hooks modernos e `react-dom/client` |
| Build tool | Vite | 8.x | `vite.config.ts` | — |
| Linguagem front-end | TypeScript | 6.x | todo `src/` | `tsc -p tsconfig.app.json --noEmit` passa limpo |
| Roteamento | react-router-dom | v7 | `src/App.tsx` | `BrowserRouter`, rotas protegidas por wrapper próprio |
| Estilo | Tailwind CSS | v4 (`@tailwindcss/vite`) | `src/index.css` + classes em todo o front | Sistema de tokens CSS próprio sobreposto (`--gold`, `--bg`, classes `.glass-*`) |
| Estado de servidor | TanStack React Query | v5 | `App.tsx` (QueryClient), usado em quase toda página | `retry: 1`, `staleTime: 30000` |
| Estado de UI/sessão | React Context API | — | `AuthContext`, `CartContext`, `ThemeContext` | Sem Redux/Zustand |
| HTTP client | Axios | 1.16.x | `src/api/client.ts` | Interceptor de refresh automático em 401 |
| Gráficos | Recharts | — | Financeiro, Ganhos, Relatórios | — |
| Animação | Framer Motion + GSAP | — | Landing, modais, cards | — |
| Mapa | Leaflet + react-leaflet | — | `MapaPage.tsx` | Coordenadas reais quando geocodificadas; fallback simulado quando não há endereço |
| Login social | `@react-oauth/google` | — | `LoginPage`, `main.tsx` | **`GOOGLE_CLIENT_ID` é um placeholder não substituído** (`src/main.tsx:6`) |
| Storage de arquivo | Sistema de arquivos local (`wwwroot/uploads`) | — | `LocalFileStorageService.cs` | Sem disco persistente configurado no Render — ver Riscos (§16) |
| API externa (geocoding) | Nominatim (OpenStreetMap) | — | `NominatimGeocodingService.cs` | HTTP puro, sem chave, fallback silencioso |
| API externa (WhatsApp) | Endpoint HTTP configurável | — | `WhatsAppService.cs` | Depende de `WhatsApp:ApiUrl`/`Token` em configuração; falha é engolida (não derruba o fluxo) |
| Deploy previsto | Render (API + Postgres) + Vercel (front) | — | `render.yaml`, `AllowedOrigins` apontando pra `vercel.app` | Confirmado por arquivo de config real no repo |

---

## 3. Mapa do repositório

```
barbearia-repo/
├── BarberShop.Domain/          # Entidades e regras de negócio puras (sem dependência externa)
├── BarberShop.Application/     # Orquestração (Services) + Interfaces + DTOs
├── BarberShop.Infrastructure/  # EF Core, Migrations, Repositórios, serviços técnicos (arquivo, geocoding, notificação)
├── BarberShop.API/             # Controllers REST, Program.cs (composição/DI), Hosted Services (jobs em background)
├── barbershop-frontend/        # SPA React (Vite), consumindo a API acima via Axios
├── render.yaml                 # Deploy da API + banco no Render
├── docker-compose.yml          # Ambiente local (provavelmente Postgres local p/ testar prod-like)
└── COMO_RODAR.md                # Instruções de setup já documentadas
```

Não existe monorepo com múltiplos apps/pacotes — é um back-end único e um front-end único, comunicação só via REST/JSON. Não há pasta de testes automatizados em nenhum dos dois lados (ver §11).

---

## 4. Arquitetura atual (como funciona hoje, não como deveria)

- O cliente HTTP (`Axios`) injeta o JWT salvo em `localStorage` em toda requisição e, ao receber 401, tenta renovar via refresh token automaticamente; se falhar, dispara um evento global (`SESSION_EXPIRED_EVENT`) que desloga o usuário em qualquer tela.
- Toda rota de mutação de recurso "do barbeiro" resolve o barbeiro dono **a partir do JWT do usuário logado** (`barberRepo.GetByUserIdAsync(UserId)`), nunca a partir de um ID vindo da URL/query do cliente — isso é o que garante isolamento entre empresas hoje (ver §9).
- Regras de negócio (ex: `Appointment.Complete()`, `RecordFinancialSplit()`, `SetMonthlyGoal()`) moram nas próprias entidades de domínio, não nos controllers — os controllers só orquestram chamada de serviço de aplicação → repositório.
- O split financeiro (barbearia × profissional) é calculado e **gravado como snapshot** no momento da conclusão do atendimento (`ShopAmount`, `ProfessionalAmount`, `PaymentReceivedBy`, `SettlementStatus`), não recalculado depois.
- Jobs em background (`ReminderHostedService`, `OrderExpiryHostedService`) rodam dentro do próprio processo da API a cada 5 minutos — não há fila externa nem worker separado.
- O front-end não tem nenhuma camada de "estado global de negócio" própria — cada página busca seus dados via React Query direto dos endpoints REST; o único estado verdadeiramente global é sessão (Auth), carrinho (loja) e tema.

---

## 5. Banco de dados e persistência

**Solução atual**: EF Core Code-First. SQLite em dev, PostgreSQL em produção — trocado automaticamente por variável de ambiente (`Program.cs:48-61`), sem código condicional espalhado pelo resto do sistema (a troca é só na composição do `DbContext`).

**22 migrations aplicadas**, em ordem cronológica coerente com a evolução do produto (schema base → personalização visual → cupons/promoções/upsells → PDV → módulo de profissionais → split financeiro/settlement → metas mensais/Fidelix). Não há migration pendente nem sinal de schema divergente do modelo (`AppDbContextModelSnapshot.cs` presente e coerente).

**Principais entidades/tabelas** (30): `User`, `BarberProfile`, `ClientProfile`, `Professional`, `ProfessionalServiceCommission`, `Service`, `Appointment`, `AppointmentUpsellItem`, `BookingUpsell`, `Coupon`, `UserCoupon`, `Promotion`, `BarberPromotion`, `Product`, `Order`, `OrderItem`, `BarberCommission`, `Post`, `PostPhoto`, `Like`, `Comment`, `Review`, `Availability`, `DayOff`, `BarberSubscription`, `AdminRequest`, `Notification`, `BarberPhoto`, `ProfessionalPhoto`, `StoreInfo`.

**Isolamento entre empresas**: não existe uma coluna genérica `TenantId`/`OrganizationId` — o "tenant" é o próprio `BarberProfileId` (cada `BarberProfile` é uma empresa). Toda tabela operacional relevante (`Service`, `Appointment`, `Professional`, `Coupon`, `BookingUpsell`, `Availability`, `BarberPhoto`) tem FK direta ou indireta pra `BarberProfileId`, e as consultas sempre filtram por esse valor resolvido a partir do usuário logado (não do input do cliente). Isso é isolamento real, aplicado em toda consulta de leitura/escrita de dado sensível — ver evidências em §9.

**Concorrência**: 
- Estoque de produto na loja central usa transação `Serializable` explícita (`StoreController.cs:86`) e `ExecuteUpdateAsync` condicional no pagamento (`StoreController.cs:148`), evitando corrida entre pagamento e expiração automática do pedido (`OrderExpiryHostedService.cs`).
- Conflito de horário de agendamento **não** usa transação — é checagem "verifica então grava" (`HasConflictAsync` antes de `Appointment.Create`). Numa barbearia real (baixíssimo volume de cliques simultâneos no mesmo segundo, no mesmo horário, na mesma barbearia) o risco prático é baixo, mas tecnicamente existe uma janela de corrida. Classificado como risco **baixo** (ver §16).

**Soft delete**: aplicado de forma consistente em todas as entidades de domínio real via `Deactivate()` (`ServicesController.cs:81`, `MyProductsController.cs:100`, `UpsellsController.cs:144`, `ProfessionalsController.cs:299`, `BarbersController.cs:224` para fotos). `.Remove()` (hard delete) só aparece em 3 lugares, todos tabelas de associação/toggle sem valor histórico: remover barbearia de uma promoção, remover override de comissão por serviço, e toggle de curtida.

**Auditoria/histórico**: não existe uma tabela de log de auditoria dedicada. O que existe é `CreatedAt`/`UpdatedAt` em toda entidade (via `BaseEntity`) e, especificamente em `AdminRequest`, campos de quem revisou e quando. Não há histórico de "quem alterou o quê" em entidades de negócio (ex: não dá pra saber quem mudou o preço de um serviço). Classificado como **NÃO ENCONTRADO** no módulo 28.

**Pontos positivos**: schema normalizado e coerente, FKs corretas, enums bem definidos, sem sinal de dado órfão estrutural (nenhuma tabela solta sem FK de volta pro dono). O banco atual **atende ao MVP** — não há necessidade técnica de trocar SQLite/Postgres por outra coisa.

---

## 6. Matriz de módulos

| Módulo | Status | Front-end | Back-end | Persistência | Integração | Principais pendências |
|---|---|---|---|---|---|---|
| 1. Landing page | COMPLETO E FUNCIONAL | `HomePage.tsx` | — (institucional) | — | — | Nenhuma |
| 2. Login e autenticação | FUNCIONAL COM PEQUENOS AJUSTES | `LoginPage.tsx`, `AuthContext.tsx` | `AuthController.cs`, `AuthService.cs` | `User` (JWT + refresh token) | Google OAuth **quebrado** (placeholder) | Substituir `GOOGLE_CLIENT_ID` real |
| 3. Recuperação de senha | NÃO ENCONTRADO | — | — | — | — | Não existe fluxo "esqueci minha senha" self-service para Client/Barber/Professional |
| 4. Onboarding | COMPLETO E FUNCIONAL | `OnboardingWizard.tsx` | `BarbersController`, `ServicesController`, `AvailabilityController` | Real | Real | — |
| 5. Empresa e configurações | COMPLETO E FUNCIONAL | `ConfiguracoesPage.tsx` | `BarbersController.cs` (`PUT /profile`) | `BarberProfile` (endereço, Pix, formas aceitas, horário) | Geocoding real (Nominatim) | — |
| 6. Usuários | FUNCIONAL COM PEQUENOS AJUSTES | `ProfilePage.tsx` | `UsersController.cs` | `User` | — | Só edição do próprio perfil; não há tela de "membros da equipe" genérica além de Profissionais |
| 7. Papéis e permissões | FUNCIONAL COM PEQUENOS AJUSTES | `ProtectedRoute` (por role) | `[Authorize(Roles=...)]` em ~90 endpoints | `UserType` enum (4 papéis) | Real, aplicado no servidor | Papéis fixos (não há permissão granular customizável) |
| 8. Profissionais | COMPLETO E FUNCIONAL | `ProfissionaisPage.tsx`, `ProfessionalDetailPage.tsx` | `ProfessionalsController.cs` (extenso) | `Professional`, `ProfessionalServiceCommission`, `ProfessionalPhoto` | Real | — |
| 9. Clientes | COMPLETO E FUNCIONAL | `MeusClientesPage.tsx` | `BarbersController.GetMyClients` | `ClientProfile` + agregação de `Appointment` | Real | — |
| 10. Serviços | COMPLETO E FUNCIONAL | `AdminProdutosPage`/telas de serviço | `ServicesController.cs` | `Service` | Real, com checagem de ownership | — |
| 11. Produtos | COMPLETO E FUNCIONAL | `AdminProdutosPage.tsx` (mini-loja), `AdminPanelPage` (loja central) | `MyProductsController.cs`, `AdminController.cs` | `Product` com controle de estoque | Real | — |
| 12. Disponibilidade | FUNCIONAL COM PEQUENOS AJUSTES | `ConfiguracoesPage.tsx` | `AvailabilityController.cs` | `Availability`, `DayOff` | Real | Motor de slot não distingue profissional (ver §16, risco médio) |
| 13. Agenda | FUNCIONAL COM PEQUENOS AJUSTES | `AgendaPage.tsx` | `AppointmentsController.cs` | `Appointment` | Real | Mesmo risco de §12 herdado no cálculo de conflito |
| 14. Agendamento interno (walk-in) | COMPLETO E FUNCIONAL | `AgendaPage.tsx` (botão walk-in) | `POST /appointments/walkin`, `/professional-walkin` | Real | Real | — |
| 15. Agendamento público | FUNCIONAL COM PEQUENOS AJUSTES | `BookingFlowModal.tsx` | `AppointmentsController.Create`, `GetSlots` | Real | Real | `GET /appointments/slots` não recebe `professionalId` — ver §16 |
| 16. Página pública da empresa | COMPLETO E FUNCIONAL | `BarberStandalonePage.tsx`, `BarberProfilePage.tsx` | `BarbersController.cs` (público) | Real | Galeria, mapa e cupons reais (concluídos nesta mesma leva de trabalho) | — |
| 17. Página do profissional | PARCIALMENTE IMPLEMENTADO | Profissional aparece **dentro** da página pública da empresa (seleção no agendamento) | `ProfessionalsController.GetByBarber` (público) | Real | Parcial | Não existe uma página pública própria/link individual por profissional (tipo `/pro/:id`) |
| 18. Atendimento | COMPLETO E FUNCIONAL | `AtendimentoPage.tsx` (kiosk), `AgendaPage.tsx` | `AppointmentsController` (confirm/start/complete, espelhado barbeiro/profissional) | Real | Real | — |
| 19. Vendas (PDV) | FUNCIONAL COM PEQUENOS AJUSTES | `AgendaPage.tsx`, `AtendimentoPage.tsx` | `sellProduct`/`professionalSellProduct/Service` | `AppointmentUpsellItem` (`IsPdvSale`) | Real | Não captura forma de pagamento da venda avulsa |
| 20. Pagamentos manuais | PARCIALMENTE IMPLEMENTADO | `PagamentoPage.tsx` | `PUT /appointments/{id}/pay` | `Appointment.IsPaid`/`PaidAt` | Parcial | Sem campo de forma de pagamento; quem marca é o **cliente**, não a equipe — ver §10 |
| 21. Pix e QR Code | FUNCIONAL COM PEQUENOS AJUSTES | `PagamentoPage.tsx` (`generatePixPayload`, `crc16`) | `BarberProfile.PixKey`/`AcceptsPix` | Chave Pix real e persistida | QR real (EMV Copia-e-Cola), não é mock | Falta ligar ao fechamento do atendimento como confirmação da equipe |
| 22. Financeiro | COMPLETO E FUNCIONAL | `FinanceiroPage.tsx`, `RelatoriosPage.tsx`, `GanhosPage.tsx` | `ReportsController.cs`, `ProfessionalsController.GetFinancialSummary` | Real | Real | Receita de relatório usa preço **atual** do serviço, não snapshot histórico — ver §16 |
| 23. Comissões | COMPLETO E FUNCIONAL | `FinanceiroPage.tsx`, `ProfessionalDetailPage.tsx` | Cascata serviço → profissional → padrão; `PUT /{id}/settle` | `ProfessionalServiceCommission`, `SettlementStatus` | Real | — |
| 24. CRM | PARCIALMENTE IMPLEMENTADO | `MeusClientesPage.tsx`, `RelatoriosPage.tsx` (clientes recorrentes + cupom) | `BarbersController`, `ReportsController`, `CouponsController.Grant` | Real | Real (dado → ação com cupom) | Sem funil/tarefas de follow-up (ver módulo 25) |
| 25. Tarefas | NÃO ENCONTRADO | — | — | — | — | Não existe entidade de tarefa/lembrete de CRM |
| 26. Dashboard | COMPLETO E FUNCIONAL | `DashboardPage.tsx` | `DashboardController.cs` | Real | Real | — |
| 27. Notificações | COMPLETO E FUNCIONAL | `NotificationsPanel.tsx`, `usePushNotifications.ts` | `Notification` entity, `AdminController.Broadcast`, `ReminderHostedService` | Real (tabela `Notifications`) | Real | — |
| 28. Auditoria | NÃO ENCONTRADO | — | — | Só `CreatedAt`/`UpdatedAt` genéricos | — | Sem log de "quem alterou o quê" |
| 29. Arquivos e imagens | FUNCIONAL COM PEQUENOS AJUSTES | Uploads em várias páginas | `LocalFileStorageService.cs` | Disco local (`wwwroot/uploads`) | Real localmente | **Sem disco persistente no Render** — risco de perda em produção, ver §16 |
| 30. Experiência mobile | NÃO FOI POSSÍVEL VALIDAR | Classes responsivas Tailwind presentes em todo o código | — | — | — | Não testado visualmente em viewport/dispositivo real nesta auditoria |
| 31. Animações e acabamento visual | COMPLETO E FUNCIONAL | Framer Motion, GSAP, sistema `.glass-*` em `index.css` | — | — | — | — |
| 32. Integração entre módulos | FUNCIONAL COM PEQUENOS AJUSTES | Vários exemplos reais (relatório→cupom) | — | — | `ConexoesPage.tsx`: WhatsApp e Google Agenda só em `localStorage` (apenas interface); Fidelix é integração real via API externa | — |

---

## 7. Evidências por módulo (destaques — módulos já cobertos na íntegra na matriz acima)

- **Autenticação**: `BarberShop.Application/Services/AuthService.cs` — registro cria `User` + `BarberProfile`/`ClientProfile` + disponibilidade padrão (seg-sáb 8h-18h) + serviço padrão "Corte de cabelo" para barbeiro novo. Login gera JWT com claims de `UserId`/`Role`. `BarberShop.API/Controllers/AuthController.cs:49,58` exige `[Authorize]` pra `/logout` e `/me`.
- **Isolamento por barbearia**: em `BarberShop.API/Controllers/ProfessionalsController.cs` há 16 ocorrências de `barberRepo.GetByUserIdAsync(UserId, ct)` — ou seja, toda ação de equipe resolve "qual é a minha barbearia" a partir do token, nunca aceita um `barberProfileId` vindo do cliente.
- **Split financeiro**: `BarberShop.Domain/Entities/Appointment.cs:99` — `RecordFinancialSplit(commissionPercent, shopAmount, professionalAmount, paymentReceivedBy)`, chamado de dentro de `AppointmentService.RecordProfessionalFinancialSplitAsync`, usada tanto no fluxo do barbeiro quanto do profissional.
- **Pix real**: `barbershop-frontend/src/pages/PagamentoPage.tsx:13-44` implementa `crc16()` e `generatePixPayload()` seguindo o padrão EMV do Banco Central (não é texto aleatório), usando `barberProfile?.pixKey` vindo de `GET /barbers/me` (dado real do banco).
- **Conflito de agenda não filtra por profissional**: `BarberShop.Infrastructure/Repositories/AppointmentRepository.cs:65-70` — `HasConflictAsync(barberProfileId, start, end, ...)` só recebe `barberProfileId`, sem `professionalId`. `AppointmentService.cs:583-617` (`GetAvailableSlotsAsync`) usa `GetByBarberAsync(barberProfileId, ...)`, mesma limitação. `AppointmentsController.cs:66-74` (`GET /slots`) não aceita `professionalId` como parâmetro.
- **Sem forma de pagamento manual**: `Appointment.cs:130-135` — `MarkPaid()` só seta `IsPaid=true`/`PaidAt`, sem parâmetro de método. Endpoint correspondente (`PUT /appointments/{id}/pay`) tem `[Authorize(Roles = "Client")]` — quem chama é o cliente.
- **Upload de arquivo sem disco persistente**: `BarberShop.Infrastructure/Services/LocalFileStorageService.cs:9` grava em `Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "uploads")`; `render.yaml` não declara nenhuma seção `disk:` para o serviço `barbearia-rafa-api`.

---

## 8. Fluxos de ponta a ponta

**FLUXO A — Empresa** (criar → serviço → profissional → disponibilidade → página pública)
**Funciona integralmente.** `AuthService.RegisterBarberAsync` já cria disponibilidade padrão e um serviço inicial; dali em diante `ServicesController`, `ProfessionalsController` e `AvailabilityController` completam o cadastro, e a página pública (`/b/:id`) fica disponível automaticamente porque lê do mesmo `BarberProfile`. Nenhuma etapa manual extra de "publicar".

**FLUXO B — Cliente** (página pública → serviço → profissional → horário → dados → agendar → confirmação)
**Funciona, com uma quebra pontual.** O fluxo de tela existe de ponta a ponta em `BookingFlowModal.tsx` → `AppointmentsController.Create`. A quebra: como o cálculo de horário livre (`/appointments/slots`) não recebe `professionalId`, numa barbearia com mais de um profissional o sistema pode mostrar um horário como "ocupado" mesmo que o profissional escolhido esteja livre (porque olha a agenda da barbearia inteira, não da pessoa). Não impede agendar — só pode reduzir incorretamente as opções mostradas.

**FLUXO C — Operação** (aparece na agenda → chega → inicia → finaliza → serviços preservados)
**Funciona integralmente.** `AppointmentsController` tem o ciclo completo (`confirm`/`start`/`complete`) espelhado pro fluxo do barbeiro e do profissional; `AppointmentUpsellItem` preserva os itens extras vendidos durante o atendimento.

**FLUXO D — Comercial** (atendimento finalizado → venda/cobrança → forma de pagamento → marcado manualmente → financeiro atualiza)
**Funciona parcialmente — quebra em "forma de pagamento é selecionada" e "pagamento é marcado manualmente [pela equipe]".** A conclusão do atendimento (`Complete`/`ProfessionalComplete`) já gera o registro financeiro (`ShopAmount`/`ProfessionalAmount`) e isso alimenta o Financeiro corretamente. O que não existe é uma etapa, no momento do fechamento, onde a equipe escolhe "recebi em dinheiro/Pix/débito/crédito" — o único sinalizador de pagamento (`IsPaid`) é acionado pelo **cliente**, num fluxo separado (`PagamentoPage`), não pela equipe no balcão.

**FLUXO E — Pix** (empresa cadastra Pix → sistema gera QR → cliente paga fora → equipe confirma manualmente)
**Funciona parcialmente — quebra no último passo.** Os 3 primeiros passos existem e são reais: chave Pix cadastrada e persistida (`ConfiguracoesPage` → `BarbersController`), QR Code real gerado a partir dela (`PagamentoPage.tsx`), pagamento acontece fora da Flow (não movimenta dinheiro, como pedido). Falta o quarto passo: um botão/ação explícito de "equipe confirma recebimento do Pix" vinculado ao atendimento — hoje isso se confundiria com o mesmo `IsPaid` genérico do Fluxo D, que não distingue Pix de outra forma.

**FLUXO F — Gestão** (operação realizada → histórico do cliente → dashboard atualiza → financeiro reflete → gestor consulta)
**Funciona integralmente**, com uma ressalva de qualidade de dado: `AppointmentsPage.tsx` (histórico do cliente), `DashboardController` e `ReportsController` todos refletem dados reais e atualizados. A ressalva: o relatório financeiro usa o **preço atual** do `Service` (`Service.Price`, navegação ao vivo) para calcular receita histórica, em vez de um valor congelado no momento do atendimento — se o barbeiro mudar o preço de um serviço hoje, os relatórios de meses passados mudam de valor retroativamente (ver §16).

---

## 9. Autenticação, permissões e multiempresa

**O que existe e é real:**
- Cadastro, login (e-mail/senha + Google, este último quebrado por config), logout, refresh token automático — tudo no servidor, `AuthController.cs`.
- Proteção de rota no front (`ProtectedRoute` por role) **e** no back (`[Authorize(Roles = "...")]` em ~90 endpoints, verificado por grep — não é só cosmético).
- Autorização de dono de recurso: além do role, cada controller resolve "de quem é esse recurso" a partir do `UserId` do token (não de um parâmetro da URL), então trocar o ID na URL não dá acesso a dado de outra barbearia — confirmado em `BarbersController`, `ServicesController`, `ProfessionalsController`, `UpsellsController`, `CouponsController`, `MyProductsController`.
- Multiempresa: cada `BarberProfile` é isolado por ser a raiz de todo o grafo de dados (serviços, profissionais, agendamentos, cupons, produtos da mini-loja). Não há como um barbeiro autenticado listar/editar dado de outra barbearia através dos endpoints protegidos testados.

**O que falta / é mais fraco:**
- **Não existe recuperação de senha self-service.** O único "reset de senha" que existe é o barbeiro resetando a senha de um profissional da própria equipe (`ProfessionalsController.cs:348`, `POST /{id}/access/reset-password`) — não é o usuário recuperando a própria senha esquecida.
- Papéis são fixos (`Client`/`Barber`/`Professional`/`Admin`), sem sistema de permissão granular customizável — suficiente pro MVP, mas vale saber que não escala pra "sub-papéis" sem código novo.
- Páginas públicas (`/b/:id`, `/busca`, `/mapa`) e endpoints públicos (`[AllowAnonymous]`) foram checados e só expõem dado que já é intencionalmente público (perfil da barbearia, serviços, horários, avaliações) — não vazam dado de outro usuário.

Não há evidência de acesso indevido por alteração de URL/ID nos fluxos testados — a segurança aqui é real (validada no servidor), não apenas visual.

---

## 10. Pagamento e Pix

Respostas diretas, conforme pedido:

- **Já existe registro manual de pagamento?** Parcialmente. Existe `Appointment.IsPaid`/`PaidAt`, mas quem aciona é o cliente (`PUT /appointments/{id}/pay`, role `Client`), não a equipe no fechamento do atendimento. Não existe campo de **forma** de pagamento.
- **Já existem formas de pagamento?** Como preferência da empresa, sim — `BarberProfile.AcceptsPix`/`AcceptsCard`/`AcceptsCash` (booleanos de configuração). Como registro por transação individual, não — nenhuma entidade grava "esse atendimento específico foi pago em dinheiro/Pix/débito/crédito".
- **Já existe chave Pix?** Sim, real e persistida — `BarberProfile.PixKey` (string), editável em `ConfiguracoesPage.tsx`, gravado via `BarbersController.UpdateProfile`.
- **Já existe geração de QR Code?** Sim, e não é decorativo — `PagamentoPage.tsx` monta um payload Pix EMV "Copia e Cola" de verdade (chave, nome, cidade, valor, CRC16) e renderiza o QR via API externa de imagem. Está no front-end (não no back), o que é aceitável pro modelo proposto (sem gateway).
- **O fechamento de atendimento cria venda ou financeiro?** Sim — `Complete()`/`ProfessionalComplete()` já gravam o split financeiro (`ShopAmount`/`ProfessionalAmount`/`PaymentReceivedBy`) e isso alimenta `ReportsController`/`FinanceiroPage` de verdade. O que falta é a forma de pagamento, não o registro financeiro em si.
- **Menor conjunto de ajustes para o MVP descrito:**
  1. Adicionar um campo de forma de pagamento no momento da conclusão do atendimento (ex: enum `PaymentMethod { Dinheiro, Pix, DebitCard, CreditCard, Other }` no `Appointment`, preenchido pela equipe no `Complete`/`ProfessionalComplete`).
  2. Trocar quem aciona "pago": hoje é o cliente numa tela separada; o MVP pede que seja a equipe no balcão — ou manter os dois caminhos, mas deixar claro qual é o "de verdade" operacionalmente.
  3. Exibir o QR Pix (que já existe) dentro da própria tela de atendimento/agenda, não só numa página de pagamento separada do cliente.

Nenhuma dessas mudanças exige gateway, adquirente ou nova tabela de "venda" — o esqueleto financeiro (Appointment com split) já existe e absorve isso com um campo a mais.

---

## 11. Qualidade técnica

- **Build (.NET)**: ✅ passou. `dotnet build BarberShop.API` → 4 projetos, **0 erros, 0 warnings**.
- **Typecheck (front)**: ✅ passou. `npx tsc -p tsconfig.app.json --noEmit` → **0 erros**.
- **Lint (front)**: ⚠️ roda, mas com débito de qualidade — `npx eslint .` → **318 erros, 6 warnings em 38 arquivos**. Nenhum é erro de lógica/runtime; a esmagadora maioria é estilo/tipagem:
  - `@typescript-eslint/no-explicit-any` — 181 ocorrências (uso de `any` em vez de tipo específico, principalmente em `BarberStandalonePage.tsx`, `BarberProfilePage.tsx`, `RelatoriosPage.tsx`)
  - `@typescript-eslint/no-unused-vars` — 111 ocorrências (variáveis/imports não usados)
  - `react-hooks/*` (set-state-in-effect, exhaustive-deps, purity, immutability, static-components) — 26 ocorrências somadas, code smells reais mas não bugs confirmados em produção
  - Arquivos mais afetados: `BarberStandalonePage.tsx` (82), `HomePage.tsx` (32), `BarberProfilePage.tsx` (25), `RelatoriosPage.tsx` (20), `MapaPage.tsx` (18)
- **Testes automatizados**: ❌ não existem. Não há projeto `.Tests` no back-end (nenhum resultado de busca por `*Test*`/`*Tests*` fora de `bin`/`obj`/`node_modules`), e o `package.json` do front não tem script `test`. Toda validação até hoje foi manual/E2E no navegador.
- **TODO/FIXME/HACK**: nenhuma ocorrência literal encontrada em `.cs` nem `.tsx`/`.ts`. Indícios reais de pendência foram encontrados por outras strings (ver §15), não por marcadores de código.
- **Imports quebrados**: nenhum — build e typecheck limpos descartam isso.
- **Código morto/duplicado**: não foi feita uma varredura exaustiva de código morto (fora de escopo de uma auditoria read-only rápida), mas o volume de `no-unused-vars` do lint (111) é um proxy razoável de que há import/variável sobrando espalhado, principalmente em páginas grandes como `BarberStandalonePage.tsx`.
- **Duplicação importante identificada nesta auditoria**: o padrão "resolver o barbeiro pelo token" (`GetByUserIdAsync`) se repete quase idêntico em 10 controllers — funciona, mas é candidato natural a virar um filtro/middleware compartilhado no futuro (não é bug, é oportunidade de simplificação).

---

## 12. O que deve ser mantido

- Toda a arquitetura em 4 camadas (Domain/Application/Infrastructure/API) — está limpa, compila sem warning, e as regras de negócio já moram no lugar certo (entidade, não controller).
- O padrão de isolamento multiempresa via resolução do barbeiro pelo token — é a barreira de segurança real do sistema, não deve ser tocado, só replicado.
- O split financeiro como snapshot gravado na conclusão do atendimento — é sofisticado, correto (já foi validado matematicamente em sessão anterior com casos de comissão + upsell + desconto) e não deveria ser refeito.
- Os 22 migrations e o schema atual — não há motivo técnico para trocar de banco.
- O sistema de cupom com concessão manual (`grant`) + dedupe + confirmação na UI — funcionalidade completa e conectada a um processo real.
- O sistema visual (`index.css`, classes `.glass-*`) — maduro, reutilizável, não precisa de retrabalho.
- A geração de payload Pix EMV no front — está correta e não deveria virar uma dependência de gateway externo desnecessariamente cedo.

## 13. O que deve ser conectado

- **Motor de disponibilidade/conflito por profissional**: `HasConflictAsync` e `GetAvailableSlotsAsync` já recebem `barberProfileId` — só falta adicionar `professionalId` opcional aos dois e ao endpoint `/slots`, filtrando por profissional quando informado (a estrutura de dados, `Appointment.ProfessionalId`, já existe).
- **QR Pix dentro do fluxo de atendimento**: o gerador de payload já existe em `PagamentoPage.tsx` — é uma questão de reaproveitar essa função dentro de `AgendaPage.tsx`/`AtendimentoPage.tsx` no momento de fechar o atendimento, em vez de só existir numa tela isolada do cliente.
- **Conexões (WhatsApp, Google Agenda)**: hoje só gravam estado local (`localStorage`) em `ConexoesPage.tsx` — não precisam virar integração nova, mas devem deixar de aparentar estar "conectadas de verdade" quando não estão (ver §14).

## 14. O que deve ser lapidado

- Substituir o placeholder `GOOGLE_CLIENT_ID` (`src/main.tsx:6`) por uma credencial real antes de produção, ou remover o botão de login Google até lá.
- Adicionar validação de forma de pagamento (ver §10) sem precisar de nova arquitetura — só um campo a mais no `Appointment` e um pequeno ajuste de UI.
- Limpar os 318 apontamentos de lint aos poucos (não é bloqueador, é dívida) — priorizar `no-unused-vars` (fácil, mecânico) antes de `no-explicit-any` (exige tipar de verdade).
- Rotular com clareza na UI que Conexões (WhatsApp/Google Agenda) ainda não são integrações reais, para não gerar expectativa errada no barbeiro.
- Congelar o preço do serviço no relatório financeiro (usar `FinalPrice`/um snapshot em vez de `Service.Price` ao vivo) para relatórios históricos não mudarem retroativamente.

## 15. O que realmente falta (obrigatório para o MVP, ausente hoje)

- Campo de **forma de pagamento** por atendimento, preenchido pela equipe (não existe).
- Ação explícita de **equipe confirma recebimento** (Pix ou qualquer forma), distinta do "cliente marcou como pago" atual.
- **Recuperação de senha self-service** (não existe para nenhum papel).
- **Filtro por profissional** no cálculo de horário disponível/conflito (existe o dado, falta usar no filtro).
- Disco persistente configurado para upload de imagem em produção (ou trocar para um storage externo simples) — sem isso, fotos somem a cada deploy.

Nada além disso é obrigatório pela lista de MVP fornecida — o resto (fidelidade completa, IA, apps nativos, etc.) já está corretamente fora de escopo e, de fato, não foi construído além do necessário.

---

## 16. Riscos bloqueadores

| Risco | Classificação | Evidência | Por que importa |
|---|---|---|---|
| Upload de imagem em disco local sem disco persistente no Render | **Alto** | `LocalFileStorageService.cs:9`, ausência de `disk:` em `render.yaml` | Fotos de banner/logo/galeria/produto somem a cada redeploy em produção |
| Conflito de horário não filtra por profissional | **Médio** | `AppointmentRepository.cs:65-70`, `AppointmentService.cs:583-617`, `AppointmentsController.cs:66-74` | Pode bloquear incorretamente horários livres em barbearias com mais de 1 profissional — reduz a experiência do agendamento público, não corrompe dado |
| Ausência de forma de pagamento por atendimento | **Médio** | `Appointment.cs:130-135`, endpoint `/pay` com role `Client` | Não é bloqueador técnico, mas é o item mais próximo do que o MVP pediu explicitamente e ainda não existe |
| Relatório financeiro usa preço ao vivo do serviço, não snapshot | **Médio** | `ReportsController.EffectiveRevenue` lê `a.Service?.Price` | Relatórios de meses passados mudam de valor se o preço do serviço mudar hoje — risco de o barbeiro desconfiar dos números |
| Login Google quebrado (placeholder) | **Baixo** | `main.tsx:6` | Só afeta quem tenta logar via Google; login por e-mail/senha funciona normalmente |
| Corrida em criação de agendamento (check-then-act sem transação) | **Baixo** | Ausência de transação em `AppointmentService.CreateAsync` ao redor de `HasConflictAsync` + `Create` | Cenário de dois cliques simultâneos no mesmo segundo, mesmo horário, mesma barbearia — estatisticamente raro no uso real |
| Ausência de log de auditoria | **Baixo** | Só `CreatedAt`/`UpdatedAt` genéricos | Relevante pra suporte/disputa futura, não impede operar |

Nenhum risco encontrado é classificado como **crítico** — não há evidência de mistura de dados entre empresas, de falha de segurança que vaze dado de outro usuário, nem de dependência quebrada/abandonada que impeça build ou deploy.

---

## 17. Plano mínimo para concluir o MVP

**1. Corrigir bloqueadores**
- *Objetivo*: garantir que imagens enviadas em produção não se percam.
- *Arquivos prováveis*: `render.yaml`, `BarberShop.Infrastructure/Services/LocalFileStorageService.cs`.
- *Dependências*: nenhuma.
- *Risco*: baixo (é configuração de infra, não mudança de lógica).
- *Critério de aceite*: upload sobrevive a um redeploy manual no Render.
- *Estimativa*: pequena.

**2. Conectar funcionalidades existentes**
- *Objetivo*: filtrar disponibilidade/conflito por `professionalId`.
- *Arquivos prováveis*: `AppointmentRepository.cs` (`HasConflictAsync`), `AppointmentService.cs` (`GetAvailableSlotsAsync`, `CreateAsync`), `AppointmentsController.cs` (`GetSlots`), `BookingFlowModal.tsx` (enviar `professionalId` já escolhido).
- *Dependências*: nenhuma — `Appointment.ProfessionalId` já existe.
- *Risco*: médio (mexe em lógica de disponibilidade usada em produção).
- *Critério de aceite*: dois profissionais da mesma barbearia podem ser agendados no mesmo horário sem conflito falso.
- *Estimativa*: média.

**3. Completar lacunas pequenas**
- *Objetivo*: adicionar forma de pagamento e ação de "equipe confirma recebimento" no fechamento do atendimento.
- *Arquivos prováveis*: `Appointment.cs` (novo enum/campo `PaymentMethod`), migration nova, `AppointmentService.cs` (`Complete`/`ProfessionalComplete`), `AgendaPage.tsx`/`AtendimentoPage.tsx` (seletor de forma de pagamento).
- *Dependências*: nenhuma.
- *Risco*: baixo/médio (toca schema, mas é aditivo, não destrutivo).
- *Critério de aceite*: ao concluir um atendimento, a equipe escolhe a forma de pagamento e isso fica salvo e visível no financeiro.
- *Estimativa*: média.

**4. Reforçar permissões**
- *Objetivo*: implementar recuperação de senha self-service.
- *Arquivos prováveis*: `AuthController.cs`, `AuthService.cs`, novo endpoint `/auth/forgot-password` + `/auth/reset-password`, envio de e-mail (ou WhatsApp, já há `WhatsAppService`).
- *Dependências*: precisa de um canal de envio (e-mail ainda não está configurado no projeto — verificar se existe `IEmailService`; não foi encontrado nesta auditoria).
- *Risco*: médio (depende de infraestrutura de envio ainda não confirmada).
- *Critério de aceite*: usuário que esqueceu a senha consegue redefini-la sem depender de um admin.
- *Estimativa*: média.

**5. Concluir Pix simples**
- *Objetivo*: expor o QR Pix (já existente) dentro da tela de atendimento/agenda, e ligar a confirmação ao campo de forma de pagamento da tarefa 3.
- *Arquivos prováveis*: reaproveitar `generatePixPayload`/`crc16` de `PagamentoPage.tsx`, mover ou extrair pra um componente compartilhado usado também em `AgendaPage.tsx`.
- *Dependências*: tarefa 3.
- *Risco*: baixo.
- *Critério de aceite*: barbeiro consegue mostrar o QR Pix pro cliente direto da tela de atendimento e marcar como recebido.
- *Estimativa*: pequena.

**6. Validar os fluxos**
- *Objetivo*: repetir o teste E2E manual (já feito uma vez nesta sessão para o fluxo geral) cobrindo especificamente os Fluxos B, D e E depois dos ajustes acima.
- *Arquivos prováveis*: nenhum (é validação manual/navegador).
- *Dependências*: tarefas 2, 3, 5.
- *Risco*: baixo.
- *Critério de aceite*: os 6 fluxos documentados em §8 passam a "funciona integralmente".
- *Estimativa*: pequena.

**7. Preparar produção**
- *Objetivo*: substituir `GOOGLE_CLIENT_ID` placeholder (ou remover o botão), confirmar `Jwt:Key`/variáveis de ambiente de produção, confirmar disco persistente (tarefa 1) está de fato ativo no Render.
- *Arquivos prováveis*: `main.tsx`, `render.yaml`, variáveis de ambiente no painel do Render/Vercel.
- *Dependências*: tarefa 1.
- *Risco*: baixo.
- *Critério de aceite*: build de produção sobe sem placeholder visível e sobrevive a um redeploy sem perda de dado/imagem.
- *Estimativa*: pequena.

---

## 18. Veredito técnico

- **O projeto precisa ser reconstruído?** Não. Não há nenhuma evidência de dependência quebrada, mistura de dados entre empresas, falha de segurança grave ou incompatibilidade estrutural que justifique reescrever qualquer camada.
- **O back-end existente pode ser mantido?** Sim, integralmente. Arquitetura limpa, build limpo, isolamento multiempresa real, regras de negócio corretamente localizadas no domínio.
- **Quais partes precisam apenas de acabamento?** Disponibilidade/conflito por profissional, forma de pagamento manual, recuperação de senha, disco persistente de upload, e limpeza gradual do lint — nenhuma dessas é uma reconstrução, são ajustes localizados e aditivos.
- **Qual deveria ser a primeira tarefa de produção?** Resolver o disco persistente de upload (§17, tarefa 1) — é o único item desta lista com risco classificado como **Alto**, é rápido de corrigir, e é o tipo de problema que só aparece depois que já tem cliente real usando (fotos "sumindo" no primeiro redeploy pós-lançamento).
