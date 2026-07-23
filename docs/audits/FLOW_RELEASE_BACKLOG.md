# Flow — Release Backlog

## FLW-001

- **Título:** Remover bootstrap administrativo previsível
- **Tipo:** SEGURANÇA
- **Gravidade:** P0
- **Módulo:** Auth / Deploy
- **Descrição:** O primeiro boot cria administrador com credencial conhecida no código.
- **Evidência:** `BarberShop.API/Program.cs`, seed de administrador.
- **Critério de aceite:** Nenhuma senha fixa é criada; bootstrap exige segredo externo único ou procedimento administrativo seguro; credenciais anteriores rotacionadas.
- **Dependências:** decisão de operação e secret manager.
- **Risco:** comprometimento total da administração.
- **Estimativa relativa:** S
- **Recomendado para:** antes do deploy.

## FLW-002

- **Título:** Remover e rotacionar segredos versionados
- **Tipo:** SEGURANÇA
- **Gravidade:** P0
- **Módulo:** Ambiente / Deploy
- **Descrição:** Configurações versionadas contêm chaves/senhas de desenvolvimento.
- **Evidência:** `docker-compose.yml`, `BarberShop.API/appsettings.json`.
- **Critério de aceite:** Valores removidos do Git, variáveis obrigatórias documentadas, valores antigos rotacionados e deploy usa secret manager.
- **Dependências:** acesso ao provedor de deploy/banco.
- **Risco:** emissão de JWT e acesso não autorizado ao banco.
- **Estimativa relativa:** S
- **Recomendado para:** antes do deploy.

## FLW-003

- **Título:** Unificar migrations no PostgreSQL de produção
- **Tipo:** BLOQUEADOR DE PRODUÇÃO
- **Gravidade:** P0
- **Módulo:** Dados / Deploy
- **Descrição:** PostgreSQL usa `EnsureCreated()` enquanto SQLite usa EF migrations.
- **Evidência:** `BarberShop.API/Program.cs:148-170` e `BarberShop.Infrastructure/Migrations/`.
- **Critério de aceite:** Banco PostgreSQL novo e banco de staging aplicam migrations sem `EnsureCreated`; histórico EF é consistente e rollback foi ensaiado.
- **Dependências:** banco PostgreSQL de staging e plano de transição.
- **Risco:** schema não versionado e falhas em deploy futuro.
- **Estimativa relativa:** M
- **Recomendado para:** antes do deploy.

## FLW-004

- **Título:** Isolar checkout demonstrativo do financeiro real
- **Tipo:** INTEGRAÇÃO PENDENTE
- **Gravidade:** P1
- **Módulo:** Marketplace / Pagamento
- **Descrição:** A UI avisa que o pagamento é simulado, porém o backend marca pedido como pago, baixa estoque e cria comissão.
- **Evidência:** `LojaCheckoutPage.tsx`, `StoreController.CreateOrder` e `PayOrder`.
- **Critério de aceite:** Demo não persiste venda/estoque/comissão real, ou checkout real só é habilitado após integração aprovada e confirmação externa.
- **Dependências:** decisão de produto sobre gateway e comportamento demo.
- **Risco:** dados financeiros e estoque falsos.
- **Estimativa relativa:** M
- **Recomendado para:** antes do piloto.

## FLW-005

- **Título:** Revalidar disponibilidade no reagendamento
- **Tipo:** BUG
- **Gravidade:** P1
- **Módulo:** Agendamento
- **Descrição:** Reagendamento verifica conflito/bloqueio, mas não folga ou horário de trabalho.
- **Evidência:** `AppointmentService.RescheduleAsync` versus `CreateAsync`.
- **Critério de aceite:** Reagendamento fora de expediente, em folga e com profissional indisponível retorna erro; cenário permitido continua funcionando.
- **Dependências:** confirmação da regra operacional esperada.
- **Risco:** agendamentos em horários impossíveis.
- **Estimativa relativa:** S
- **Recomendado para:** antes do piloto.

## FLW-006

- **Título:** Validar e limitar uploads
- **Tipo:** SEGURANÇA
- **Gravidade:** P1
- **Módulo:** Uploads
- **Descrição:** Arquivos são gravados com extensão fornecida e sem limite/MIME central.
- **Evidência:** `LocalFileStorageService.cs` e endpoints com `IFormFile`.
- **Critério de aceite:** Allowlist, validação de conteúdo, limite de tamanho, resposta de erro clara e testes de arquivo inválido/acima do limite.
- **Dependências:** definição de formatos e tamanho máximo.
- **Risco:** armazenamento abusivo ou conteúdo ativo no domínio.
- **Estimativa relativa:** M
- **Recomendado para:** antes do piloto.

## FLW-007

- **Título:** Tornar rate limit efetivo
- **Tipo:** SEGURANÇA
- **Gravidade:** P2
- **Módulo:** API
- **Descrição:** Política é registrada, mas não aplicada a rotas ou globalmente.
- **Evidência:** `Program.cs`, ausência de `RequireRateLimiting`/`GlobalLimiter`.
- **Critério de aceite:** Limite aplicado e testado em endpoints públicos de auth, slots e store, com resposta 429.
- **Dependências:** definição de limiares por rota/IP.
- **Risco:** abuso e força bruta.
- **Estimativa relativa:** S
- **Recomendado para:** antes do piloto.

## FLW-008

- **Título:** Remover mocks públicos de produção
- **Tipo:** DADO MOCKADO
- **Gravidade:** P2
- **Módulo:** Página pública
- **Descrição:** IDs especiais renderizam barbearias fictícias publicamente.
- **Evidência:** `BarberStandalonePage.tsx:139-264`.
- **Critério de aceite:** Preview só existe em ambiente/admin autorizado ou rotas fictícias retornam 404 em produção.
- **Dependências:** decisão de manter preview de design.
- **Risco:** clientes e indexadores veem dados irreais.
- **Estimativa relativa:** XS
- **Recomendado para:** antes do piloto.

## FLW-009

- **Título:** Resolver chaves duplicadas na página pública
- **Tipo:** USABILIDADE
- **Gravidade:** P2
- **Módulo:** Página pública
- **Descrição:** React registrou chaves duplicadas durante abertura de `/b/preview`.
- **Evidência:** smoke test local em 2026-07-23.
- **Critério de aceite:** Console sem aviso de chave duplicada para página pública e listas de serviços/produtos/cupom avaliadas.
- **Dependências:** reprodução isolada.
- **Risco:** itens renderizados incorretamente ao atualizar listas.
- **Estimativa relativa:** S
- **Recomendado para:** antes do piloto.

## FLW-010

- **Título:** Adicionar proteção de autenticação para tokens
- **Tipo:** SEGURANÇA
- **Gravidade:** P2
- **Módulo:** Auth
- **Descrição:** Refresh token fica bruto no banco e tokens ficam no `localStorage`.
- **Evidência:** `AuthService.cs`, `src/api/client.ts`.
- **Critério de aceite:** Refresh token armazenado com hash e estratégia documentada contra XSS/roubo de sessão; revogação testada.
- **Dependências:** decisão de arquitetura de sessão.
- **Risco:** sequestro de sessão após XSS/vazamento de banco.
- **Estimativa relativa:** M
- **Recomendado para:** durante o piloto.

## FLW-011

- **Título:** Validar Google login por ID token/audience
- **Tipo:** SEGURANÇA
- **Gravidade:** P2
- **Módulo:** Auth
- **Descrição:** Integração consulta userinfo, sem verificação explícita de audiência e e-mail verificado.
- **Evidência:** `AuthService.GoogleLoginAsync`.
- **Critério de aceite:** Token validado pela biblioteca oficial com client ID esperado e `email_verified`; testes de token inválido.
- **Dependências:** configuração Google de produção.
- **Risco:** associação indevida de identidade.
- **Estimativa relativa:** S
- **Recomendado para:** antes do piloto.

## FLW-012

- **Título:** Restaurar qualidade do lint frontend
- **Tipo:** DÍVIDA TÉCNICA
- **Gravidade:** P3
- **Módulo:** Frontend
- **Descrição:** Lint retorna 327 erros e 6 avisos.
- **Evidência:** `npm run lint` em 2026-07-23.
- **Critério de aceite:** `npm run lint` sem erros; correções entregues em lotes revisáveis sem desligar regras globalmente.
- **Dependências:** priorização por módulo.
- **Risco:** regressões ocultas e dificuldade de manutenção.
- **Estimativa relativa:** L
- **Recomendado para:** durante o piloto.

## FLW-013

- **Título:** Criar testes E2E críticos
- **Tipo:** DÍVIDA TÉCNICA
- **Gravidade:** P3
- **Módulo:** Qualidade
- **Descrição:** Há 81 testes backend, sem script de testes frontend/E2E.
- **Evidência:** `package.json` não possui script `test`; `BarberShop.Tests` contém testes unitários/integrados de backend.
- **Critério de aceite:** Caminhos de criar conflito, check-in/fila, concluir, pagamento demo e isolamento multi-tenant exercitados em ambiente de teste.
- **Dependências:** fixture/test database.
- **Risco:** falhas de integração só aparecem manualmente.
- **Estimativa relativa:** L
- **Recomendado para:** pós-piloto.

## FLW-014

- **Título:** Otimizar bundle e metadados públicos
- **Tipo:** PERFORMANCE
- **Gravidade:** P3
- **Módulo:** Página pública
- **Descrição:** bundle principal excede alerta Vite e metadados são genéricos.
- **Evidência:** `npm run build`; `index.html`.
- **Critério de aceite:** divisão de rotas/páginas pesadas e estratégia de título/Open Graph por barbearia definida.
- **Dependências:** decisão de SSR/prerender ou metadata service.
- **Risco:** primeira carga móvel lenta e compartilhamento fraco.
- **Estimativa relativa:** M
- **Recomendado para:** pós-piloto.
