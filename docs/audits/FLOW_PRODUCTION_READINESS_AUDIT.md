# Flow — Production Readiness Audit

Data da auditoria: 2026-07-23  
Escopo: repositório local, revisão estática, build, lint, testes e carregamento local sem criar dados.

## 1. Resumo executivo

**Recomendação: NO-GO para deploy público/piloto real neste momento.**

O Flow compila para produção e os testes de backend existentes passam, mas há bloqueadores objetivos de segurança e operação: um administrador previsível é criado automaticamente no primeiro boot, credenciais de desenvolvimento estão versionadas no `docker-compose.yml`, e o PostgreSQL de produção é iniciado com `EnsureCreated()` em vez de migrations. Isso impede um processo confiável de evolução do banco e torna o primeiro deploy inseguro.

Estimativa de prontidão: **55% para piloto real**. O cálculo considera 40% para fluxos essenciais conectados (agendamento/operação/agenda), 25% para dados e segurança, 20% para deploy/observabilidade e 15% para qualidade/validação. Os fluxos principais têm implementação real e testes de backend, mas segurança/deploy ainda não atendem ao mínimo de produção.

Principais bloqueadores:

- credenciais e senha inicial previsível em código/configuração versionada;
- bootstrap PostgreSQL ignora migrations;
- pagamento de pedidos é explicitamente simulado, porém altera pedido e estoque como pago;
- uploads não possuem validação central de tipo/tamanho;
- lint do frontend está vermelho (327 erros).

## 2. Stack e arquitetura encontradas

| Camada | Implementação |
|---|---|
| Frontend | React 19, TypeScript 6, Vite 8, React Router 7, TanStack Query 5, Tailwind/Framer Motion |
| Backend | ASP.NET Core/.NET 8, controllers REST, JWT bearer |
| Dados | Entity Framework Core 8; SQLite no desenvolvimento e PostgreSQL quando `DATABASE_URL` existe |
| Domínio | `Domain` + `Application` + `Infrastructure` + `API`; repositórios e serviços |
| Auth | JWT de curta duração + refresh token persistido; BCrypt para senhas; Google userinfo |
| Jobs | lembretes e expiração de pedidos por `BackgroundService` |
| Deploy declarado | Docker Compose local, Render para API e Vercel para frontend |

Não há server actions ou store global de estado além de contextos de autenticação, tema e carrinho. APIs ficam em `barbershop-frontend/src/api` e controllers em `BarberShop.API/Controllers`.

## 3. Mapa dos módulos

| Módulo | Estado | Integração | Mocks/riscos | Prontidão |
|---|---|---|---|---|
| Autenticação | Conectado | login, refresh, logout e proteção de rota | tokens no `localStorage`; Google sem validação explícita de `email_verified` | Parcial |
| Empresa/configuração | Conectado | perfil, serviços, disponibilidade, imagens | sem limite de upload | Parcial |
| Agendamento público | Conectado | serviços, slots, profissional, cupom e criação | mocks nas rotas `/b/preview` e `/b/1..4`; reagendamento não revalida disponibilidade | Parcial |
| Agenda/recepção | Conectado | confirmação, check-in, fila, chamada, início, no-show e cancelamento | chamada pode ser repetida; falta validação E2E | Parcial |
| Profissionais | Conectado | cadastro, login próprio, agenda, comissões e repasse | permissões são majoritariamente verificadas no servidor | Parcial |
| Clientes | Conectado | cadastro, busca e histórico por barbearia | sem consentimento/LGPD explícito | Parcial |
| Serviços/produtos | Conectado | catálogo, PDV por atendimento e estoque | uploads irrestritos; validações de domínio incompletas | Parcial |
| Marketplace | Conectado em modo demo | pedido, reserva de estoque, expiração e comissão | pagamento simulado marca pedido como pago | Não pronto para cobrança real |
| Página pública | Conectada | rota, serviços, produtos e booking | metadados são genéricos, sem Open Graph por barbearia; mock público exposto | Parcial |
| Modo operacional | Conectado no código | recepção, fila e painel profissional | sem teste E2E/mobile/touch executado | Parcial |

## 4. Resultado da linha de base

| Item | Comando | Resultado | Evidência/impacto |
|---|---|---|---|
| Instalação frontend | `npm ci` | Falhou | Arquivo nativo `lightningcss` estava em uso. `npm install` restaurou dependências, com avisos de limpeza de binários bloqueados. |
| Lint frontend | `npm run lint` | Falhou | 327 erros e 6 avisos. Há `any`, imports não usados e regras de hooks/pureza. Não bloqueia o bundle, mas invalida a porta de qualidade. |
| TypeScript frontend | `npx tsc --noEmit` | Passou | Executado na sequência da linha de base; sem diagnóstico de TypeScript. |
| Build frontend | `npm run build` | Passou | Vite concluiu; alerta: bundle principal minificado ~2,03 MB (gzip ~530 KB). |
| Restore solução | `dotnet restore BarberShop.slnx` | Falhou | SDK local não reconhece o formato XML `.slnx`; não é erro dos projetos individuais. |
| Build API | `dotnet build BarberShop.API/BarberShop.API.csproj --no-restore --output C:\tmp\flow-audit-api-build` | Passou | 0 erros, 0 avisos. |
| Testes backend | `dotnet test BarberShop.Tests/BarberShop.Tests.csproj --no-restore` | Passou | 81/81 testes aprovados. |
| Execução local | portas 5173 e 7000 | Passou | Aplicação carregou em `http://localhost:5173/`; página `/b/preview` abriu. |
| Console local | navegador | Falhou parcialmente | React reportou chaves duplicadas em `/b/preview`; sem exceção fatal. |

## 5. Bloqueadores P0

### P0-01 — Bootstrap cria conta administrativa previsível

- **Tipo:** SEGURANÇA / BLOQUEADOR DE PRODUÇÃO
- **Evidência:** `BarberShop.API/Program.cs`, bloco de seed após migrations.
- **Cenário:** banco novo cria automaticamente um administrador com credenciais conhecidas no código.
- **Impacto:** qualquer pessoa que conheça o padrão pode obter acesso administrativo ao primeiro deploy.
- **Recomendação:** remover a senha fixa. Exigir bootstrap por variável de ambiente temporária, comando administrativo autenticado ou seed de operador com senha gerada fora do repositório. Rotacionar qualquer credencial já utilizada antes do deploy.
- **Status:** não alterado; exige decisão operacional de bootstrap.

### P0-02 — Segredos versionados na configuração local de containers

- **Tipo:** SEGURANÇA / BLOQUEADOR DE PRODUÇÃO
- **Evidência:** `docker-compose.yml` contém senha de banco e chave JWT literais; `BarberShop.API/appsettings.json` também possui valores de desenvolvimento sensíveis.
- **Impacto:** segredos podem vazar por Git, cópias locais e logs; a chave JWT permite assinar tokens se for usada fora do ambiente local.
- **Recomendação:** revogar/rotacionar imediatamente os valores existentes, substituir por variáveis obrigatórias sem default e usar arquivo não versionado/secret manager. Não registrar os valores em tickets ou relatórios.
- **Status:** não alterado; requer rotação de segredo e escolha de operação.

### P0-03 — PostgreSQL de produção ignora migrations

- **Tipo:** BLOQUEADOR DE PRODUÇÃO / DADOS
- **Evidência:** `BarberShop.API/Program.cs:148` usa `EnsureCreated()` quando `DATABASE_URL` está definido; `BarberShop.Infrastructure/Migrations/` contém migrations EF.
- **Cenário:** banco PostgreSQL novo é criado pelo modelo atual, sem `__EFMigrationsHistory`; depois, novas migrations não têm trilha confiável para aplicar. O comportamento ainda difere de SQLite, que usa `Migrate()`.
- **Impacto:** deploys futuros e recuperação de banco ficam inseguros; risco de divergência do schema.
- **Recomendação:** definir e testar uma única estratégia de migrations para PostgreSQL e SQLite; executar migration em staging com cópia de dados antes do primeiro deploy.
- **Status:** não alterado; P0 que exige plano de migração e validação em banco alvo.

## 6. Problemas P1

### P1-01 — Pagamento demonstrativo persiste pagamento e baixa estoque

- **Tipo:** INTEGRAÇÃO PENDENTE
- **Evidência:** `barbershop-frontend/src/pages/LojaCheckoutPage.tsx` declara modo demonstração, mas chama `POST /store/orders` e `PUT /store/orders/{id}/pay`; `StoreController` muda o status para `Paid` e gera comissão.
- **Impacto:** operação pode interpretar vendas fictícias como receita real e afetar estoque/comissões.
- **Recomendação:** antes do piloto, separar pedido-demo de pedido real (ou ocultar checkout/ação de pagar em produção até gateway aprovado). Requer decisão de produto.

### P1-02 — Reagendamento não revalida janela de trabalho/folga do profissional

- **Tipo:** BUG
- **Evidência:** `AppointmentService.RescheduleAsync`; verifica conflito e bloqueio, mas não chama a mesma validação de disponibilidade/folga usada em `CreateAsync`.
- **Cenário:** reagendar para horário sem expediente ou em folga pode ser aceito se não houver outro atendimento no intervalo.
- **Recomendação:** reaplicar `IsProfessionalAvailableAsync` (e disponibilidade geral quando não há profissional) antes de persistir. Cobrir com teste de reagendamento em folga e fora de horário.
- **Status:** não alterado; é P1 de regra operacional, documentado antes de mudar.

### P1-03 — Uploads aceitam qualquer extensão/tamanho

- **Tipo:** SEGURANÇA
- **Evidência:** `LocalFileStorageService.UploadAsync` grava a extensão fornecida; múltiplos controllers recebem `IFormFile` sem validação compartilhada de MIME, extensão ou tamanho.
- **Impacto:** consumo de disco, hospedagem de arquivo inesperado e possível conteúdo ativo servido no mesmo domínio.
- **Recomendação:** validar allowlist de imagem, assinatura/MIME, limite de tamanho e rejeitar extensões executáveis; adicionar limites de requisição e storage externo antes de escala.

## 7. Problemas P2

- **P2-01 — Rate limit configurado mas não associado a endpoints.** `Program.cs` registra política `fixed`, porém não há `RequireRateLimiting`, `EnableRateLimiting` em controller ou `GlobalLimiter`. A proteção não é efetiva.
- **P2-02 — Refresh token armazenado em texto no banco e tokens em `localStorage`.** `AuthService` persiste token bruto; `client.ts` o mantém no navegador. Melhorar com hash no servidor e estratégia de cookie seguro/mitigação XSS antes de expansão pública.
- **P2-03 — Google login não verifica explicitamente `email_verified` e não valida ID token/audience via biblioteca.** `AuthService.GoogleLoginAsync` usa endpoint userinfo. Validar token ID/audience e conta verificada.
- **P2-04 — Página pública usa metadados únicos estáticos.** `index.html` tem título genérico; uma SPA não publica Open Graph específico por barbearia e compartilhamento tende a ser genérico.
- **P2-05 — Mock público exposto por rotas fixas.** `BarberStandalonePage.tsx` responde a `/b/preview` e `/b/1..4` com perfis fictícios. Em produção pode confundir clientes e indexadores.
- **P2-06 — Avisos React de chaves duplicadas.** Observado em `/b/preview` no navegador local. A origem exata não foi isolada com segurança; requer correção acompanhada de teste visual.
- **P2-07 — Sem validação central de paginação.** `BarbersController.GetMyClients` aceita `page` sem limite mínimo/máximo; valores negativos podem gerar comportamento inconsistente no provider.
- **P2-08 — Build do frontend concentra código em bundle grande.** Vite alertou ~530 KB gzip no bundle principal; prejudica primeira carga móvel.

## 8. Itens P3 e P4

- **P3-01 — Lint com 327 erros/6 avisos.** Principalmente `any`, imports não usados e regras novas de hooks. Tratar em lotes, sem usar disable global.
- **P3-02 — Testes não cobrem UI/E2E.** Há 81 testes de backend, mas não há scripts de teste frontend nem caminho automatizado de booking/recepção.
- **P3-03 — Produtos seed e nomes fictícios.** `Program.cs` cria catálogo inicial quando não há produto; confirmar se deve existir no primeiro piloto.
- **P3-04 — Logs estruturados limitados.** Há middleware e logs de jobs, mas não há rastreamento, alertas, analytics ou correlação de requisição declarados.
- **P4-01 — Cache/revalidação/SEO avançado.** Não bloqueia o piloto, mas deve ser planejado após estabilização.

## 9. Autenticação, autorização e multi-tenant

Pontos positivos:

- `ProtectedRoute` restringe papéis no cliente e controllers usam `[Authorize]` no servidor.
- operações de agenda, profissionais, fotos, serviços e clientes verificam associação da barbearia na maior parte dos fluxos revisados.
- `CancelAsync` e `RescheduleAsync` verificam cliente, proprietário ou recepcionista com vínculo na barbearia, em vez de confiar só no papel.
- consultas de profissionais verificam propriedade/usuário profissional antes de retornar ganhos e estatísticas.

Riscos/limitações:

- Não foi executado teste de isolamento com duas empresas reais e chamadas API autenticadas distintas; a conclusão é estática, não uma certificação de tenant isolation.
- endpoints públicos expõem catálogo/perfis por design; `StoreController.GetProduct` retorna produto ativo por ID mesmo se ele não estiver listado publicamente.
- tokens em `localStorage` ampliam impacto de XSS. Refresh token não é hash no banco.

## 10. Dados e migrations

- Há schema EF completo com relações, enums armazenados como string, precisão decimal para valores monetários e índices de conflito/relacionamento relevantes.
- Agendamento usa transação serializável e revalidação de conflito na criação. Marketplace também usa transação para estoque e job de expiração com transição atômica.
- As migrations estão presentes, inclusive disponibilidade, profissionais, comissão e recepção.
- O uso de `EnsureCreated()` em PostgreSQL é incompatível com a estratégia versionada de migrations (P0-03).
- Não foram encontrados soft delete consistentes para todas as entidades; serviços/profissionais/fotos têm desativação, outras entidades dependem de status.
- Datas usam UTC com conversor no contexto e utilitário BRT; ainda precisa de teste de borda em mudança de dia/horário de verão inexistente/fuso do piloto.

## 11. Deploy e ambiente

- Render possui API e banco declarados; Vercel possui rewrite de SPA.
- `AllowedOrigins` de produção está declarado no Render, mas valores de fallback são localhost.
- Docker Compose tem credenciais fixas para desenvolvimento e endpoint frontend apontando para localhost, portanto não é configuração de produção.
- Upload local é volume Docker; em Render/free ou instâncias efêmeras não é storage durável. Necessita storage persistente/objeto para fotos no piloto real.
- Não há `.env.example` de backend nem lista completa documentada de variáveis obrigatórias.
- Swagger fica habilitado sem condicional de ambiente. Avaliar exposição no domínio público.

## 12. Fluxos funcionais auditados

| Fluxo | Resultado |
|---|---|
| Criar agendamento | Implementado com serviço, cliente, profissional, disponibilidade e transação; não executado contra banco real nesta auditoria. |
| Detectar conflito | Implementado e coberto por testes `AppointmentAvailabilityTests`/`AppointmentGuardTests`. |
| Cancelar/reagendar | Cancelamento possui ownership; reagendamento tem lacuna de disponibilidade (P1-02). |
| Check-in/fila/chamar/iniciar | Implementado por transições do domínio e eventos; sem E2E. |
| Concluir atendimento | Implementado, inclui split quando profissional está atribuído. |
| Comissão profissional | Comissão padrão e por serviço; snapshots e repasse pendente implementados. |
| Produtos/PDV | Inclusão e remoção existem; pagamento de marketplace permanece simulado. |
| Página pública | Carrega localmente e exibe serviços; usa mocks para rotas de preview. |

## 13. Mocks e integrações pendentes

- pagamento de loja/Pix/cartão: **simulado**, sem gateway e sem confirmação externa;
- QR Pix no checkout: demonstrativo;
- perfis `/b/preview` e `/b/1..4`: dados mockados;
- imagens e produtos seed: dados demonstrativos iniciais;
- WhatsApp: serviço HTTP existe, mas depende de configuração externa e não foi validado contra provedor;
- geocoding Nominatim: integração declarada, não exercitada nesta auditoria.

## 14. Correções realizadas

Nenhuma correção de código foi aplicada nesta auditoria. A regra da missão exige documentar P0/P1 de negócio/operação antes de alterá-los; os achados acima exigem decisão de bootstrap, migrations e comportamento de pagamento.

O único efeito de ambiente foi `npm install` para restaurar dependências depois de `npm ci` interrompido por arquivo bloqueado. Nenhum segredo foi alterado ou exposto neste documento.

## 15. Itens não alterados por exigirem decisão de produto

- separar checkout demo de pedido financeiro real;
- estratégia de bootstrap do primeiro administrador;
- estratégia de migrations PostgreSQL e plano de transição;
- persistência de uploads (volume versus storage de objeto);
- manter/remover rotas públicas de preview;
- regra exata de reagendamento fora de expediente/folga.

## 16. Checklist para deploy

- [ ] Rotacionar todas as credenciais versionadas e removê-las do repositório.
- [ ] Remover seed de administrador previsível e definir bootstrap seguro.
- [ ] Trocar `EnsureCreated()` por migrations testadas no PostgreSQL alvo.
- [ ] Configurar storage persistente para uploads.
- [ ] Tornar pagamento demo inequivocamente isolado ou oculto em produção.
- [ ] Aplicar validação de upload e rate limit efetivo.
- [ ] Preencher variáveis obrigatórias de backend e frontend por secret manager.
- [ ] Reexecutar build, testes e smoke test no domínio de staging.

## 17. Checklist para operação sombra

- [ ] Criar duas barbearias e dois clientes de teste; validar acesso cruzado por API.
- [ ] Criar, reagendar, cancelar e concluir agendamento em horário de expediente e fora dele.
- [ ] Validar check-in, fila, chamada e profissional atribuído.
- [ ] Validar comissão por serviço/produto e fechamento de repasse.
- [ ] Validar expiração de pedido sem pagamento e recomposição de estoque.
- [ ] Testar upload permitido, rejeitado e acima do limite.
- [ ] Registrar logs de erro e rotas 404/500.

## 18. Checklist para primeiro piloto

- [ ] Um único domínio aprovado em CORS.
- [ ] Contas reais criadas por fluxo seguro, sem credenciais seed.
- [ ] Catálogo/serviços/horários revisados pela barbearia piloto.
- [ ] Checkout desligado ou rotulado como demonstração sem gerar receita/estoque real.
- [ ] Responsável definido para suporte, rollback e exportação de dados.

## 19. Plano recomendado de execução

1. Resolver P0-01, P0-02 e P0-03 em staging vazio.
2. Escolher o comportamento de checkout demo e implementar isolamento (P1-01).
3. Corrigir e testar disponibilidade no reagendamento (P1-02).
4. Implementar validação e limites de upload (P1-03) e ativar rate limit real.
5. Fazer operação sombra com isolamento entre duas empresas.
6. Corrigir mocks públicos, metadados e erros React visíveis.
7. Reduzir lint em lotes e adicionar testes E2E mínimos.
8. Autorizar primeiro piloto apenas após checklist de deploy e sombra concluídos.

## 20. Conclusão

O projeto tem uma base funcional consistente: API em camadas, estados de agendamento, transações de disponibilidade/estoque, permissões por papel e 81 testes de backend aprovados. Entretanto, o sistema **não deve ser publicado para piloto real ainda** porque os P0 de segredos, administrador inicial e migrations comprometem segurança e operação. Após resolver os três P0 e os P1 de checkout/reagendamento/upload, a recomendação pode ser reavaliada como **GO COM RESTRIÇÕES** para operação assistida.

## 21. Evidências e limitações

### Arquivos criados

- `docs/audits/FLOW_PRODUCTION_READINESS_AUDIT.md`
- `docs/audits/FLOW_RELEASE_BACKLOG.md`

### Arquivos analisados (principais)

- `barbershop-frontend/package.json`, `src/App.tsx`, `src/contexts/AuthContext.tsx`, `src/api/client.ts`, `src/pages/BarberStandalonePage.tsx`, `src/pages/LojaCheckoutPage.tsx`
- `BarberShop.API/Program.cs`, controllers de auth, appointments, barbers, professionals, store, services, availability, day offs e schedule blocks
- `BarberShop.Application/Services/AuthService.cs`, `AppointmentService.cs`
- `BarberShop.Infrastructure/Data/AppDbContext.cs`, repositório de agendamentos e storage local
- migrations, Dockerfiles, `docker-compose.yml`, `render.yaml`, `vercel.json`, `.gitignore`

### Comandos executados

- `npm ci` (falhou por arquivo nativo em uso)
- `npm install` (restauração concluída com avisos de limpeza)
- `npm run lint`, `npx tsc --noEmit`, `npm run build`
- `dotnet restore BarberShop.slnx`, `dotnet build BarberShop.API/BarberShop.API.csproj --no-restore --output C:\\tmp\\flow-audit-api-build`, `dotnet test BarberShop.Tests/BarberShop.Tests.csproj --no-restore`
- inspeção de portas locais e smoke test do frontend em `localhost`

### Limitações

- não houve teste destrutivo nem criação de agendamentos/pedidos no banco local;
- não houve acesso a ambiente Render/Vercel/produção nem a secret manager;
- não foi feita auditoria de dependências por CVE via rede;
- não foram executados testes E2E/mobile;
- não foram revelados valores de `.env` ou segredos.
