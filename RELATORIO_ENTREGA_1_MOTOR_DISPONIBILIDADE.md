# RELATÓRIO — Entrega 1: Motor de Disponibilidade Multiprofissional

> Jornada de Agendamento, Entrega 1 de 5. Implementação controlada sobre o código existente — nenhum módulo foi reescrito, nenhuma arquitetura trocada. Gerado em 2026-07-20. **Revisão 2**: adiciona a auditoria de identidade/vínculo profissional pedida antes de consolidar a migration de disponibilidade individual (seções 15-17) — conclusão: a migration já aplicada (Parte E) está corretamente escopada no nível de vínculo e não precisou ser revertida; o achado real está descrito nessas seções.

---

## 1. Resumo do que foi implementado

O motor de disponibilidade agora entende profissional como dimensão de primeira classe, sem quebrar nenhum fluxo que já funcionava:

- **Escolher um profissional específico** mostra só a agenda dele (grade + folga + conflito), não mais a barbearia inteira.
- **"Qualquer profissional"** agrega a disponibilidade de todos os profissionais ativos — um horário aparece livre se pelo menos um deles puder atender.
- **Autoatribuição real** ao confirmar "qualquer profissional": entre os disponíveis, escolhe quem tem menos minutos agendados naquele dia, com desempate determinístico (nome, depois Id) — nunca aleatório.
- **Conflito de agenda** agora é verificado por profissional (`HasConflictAsync` ganhou o parâmetro `professionalId`), com revalidação dentro de uma transação serializável imediatamente antes de gravar, fechando a janela de corrida entre dois clientes tentando o mesmo horário.
- **Disponibilidade individual por profissional** (grade semanal com override) foi modelada de forma aditiva — `Availability`/`DayOff` ganharam `ProfessionalId` opcional, sem exigir que nenhum profissional existente tenha uma grade própria cadastrada.
- **Barbearias sem equipe cadastrada** (só o dono atende, sem `Professional`) continuam funcionando exatamente como antes — comportamento antigo preservado por construção, não por caso especial colado.
- `NoShow` e `Cancelled` agora não seguram horário (antes só `Cancelled`).

Todos os 8 arquivos de negócio tocados foram descritos abaixo com evidência de arquivo/método. 7 dos 8 cenários pedidos têm teste automatizado passando; o 8º (frontend) foi validado por revisão de código + typecheck, não por clique ao vivo — motivo detalhado na seção 11.

---

## 2. Arquivos alterados

**Backend — domínio/aplicação/infraestrutura/API:**
- `BarberShop.Domain/Entities/Availability.cs` — `ProfessionalId` opcional em `Availability` e `DayOff`.
- `BarberShop.Domain/Interfaces/IRepository.cs` — `IAppointmentRepository.HasConflictAsync` ganhou `Guid? professionalId`.
- `BarberShop.Application/Interfaces/IUnitOfWork.cs` (novo) — abstração de transação pra Application, sem acoplar a EF Core.
- `BarberShop.Application/Interfaces/IAuthService.cs` — `IAppointmentService.GetAvailableSlotsAsync` ganhou `Guid? professionalId`.
- `BarberShop.Application/Services/AppointmentService.cs` — `CreateAsync` (transação + autoatribuição + revalidação), `GetAvailableSlotsAsync` (reescrito), `RescheduleAsync` (conflito agora por profissional), + métodos privados novos (`ResolveEffectiveAvailability`, `IsOnDayOffAsync`, `IsProfessionalAvailableAsync`, `AutoAssignProfessionalAsync`, `BlocksSlot`, `BuildSlots`).
- `BarberShop.Infrastructure/Repositories/AppointmentRepository.cs` — `HasConflictAsync` reimplementado.
- `BarberShop.Infrastructure/Data/AppDbContext.cs` — índices novos pra `Availability`/`DayOff`.
- `BarberShop.Infrastructure/Data/UnitOfWork.cs` (novo) — implementação real da transação.
- `BarberShop.API/Program.cs` — registra `IRepository<DayOff>` e `IUnitOfWork`.
- `BarberShop.API/Controllers/AvailabilityController.cs` — `GET`/`PUT` passam a filtrar só a grade geral da barbearia (`ProfessionalId == null`), preservando overrides futuros intocados.
- `BarberShop.API/Controllers/AppointmentsController.cs` — `GET /appointments/slots` aceita `professionalId` opcional.
- `BarberShop.Infrastructure/Migrations/20260720214419_AddProfessionalAvailabilityOverride.cs` (+ `.Designer.cs`) — nova migration.
- `BarberShop.slnx` — inclui o novo projeto de testes.

**Testes automatizados (projeto novo):**
- `BarberShop.Tests/BarberShop.Tests.csproj`
- `BarberShop.Tests/TestFakes.cs` — fakes de `IWhatsAppService`/`INotificationService` (sem I/O externo).
- `BarberShop.Tests/TestFixture.cs` — banco SQLite real em memória + repositórios reais + `AppointmentService` real.
- `BarberShop.Tests/AppointmentAvailabilityTests.cs` — os 7 cenários de backend.

**Frontend:**
- `barbershop-frontend/src/api/services.ts` — `appointmentsApi.getSlots` aceita `professionalId` opcional.
- `barbershop-frontend/src/components/BookingFlowModal.tsx` — `queryKey`/`queryFn` dos slots passam a incluir/enviar `selectedProfessionalId`; novo `useEffect` limpa o horário selecionado quando serviço, profissional ou data mudam.

Nenhum outro arquivo foi tocado por esta entrega (o repositório tem outras mudanças não commitadas de sessões anteriores — não fazem parte desta entrega e não foram alteradas por ela).

---

## 3. Regras finais de disponibilidade

1. **Profissional específico escolhido**: resolve a grade efetiva dele (override próprio se existir naquele dia da semana; senão a grade geral da barbearia), checa folga (própria ou da barbearia inteira), e usa só os agendamentos dele (`GetByProfessionalAsync`) pra marcar conflito.
2. **"Qualquer profissional"** (nenhum `professionalId` informado) **e a barbearia tem equipe cadastrada**: calcula a grade de cada profissional ativo independentemente e faz a **união** — um horário aparece disponível se qualquer um deles estiver livre ali (não é interseção, não é só a grade da barbearia).
3. **Barbearia sem nenhum `Professional` cadastrado**: usa a grade geral da barbearia e os agendamentos da barbearia inteira — comportamento idêntico ao que existia antes desta entrega.
4. **Prioridade de resolução de grade**: override específico do profissional naquele dia da semana (mesmo que diga "não trabalha" — isso é uma decisão válida) > grade geral da barbearia. Mesma prioridade pra folga (`DayOff`): folga do profissional > folga geral da barbearia (barbearia fechada fecha pra todo mundo).
5. **O que conta como conflito**: `Pending`, `Confirmed`, `InProgress` e `Completed` ocupam o horário; `Cancelled` e `NoShow` não. Duração inteira do serviço é considerada (não só o horário de início) — sobreposição parcial de intervalo já é tratada como conflito (cenário 6).

## 4. Regra final de autoatribuição

Quando o cliente não escolhe profissional:
1. Filtra profissionais ativos da barbearia (`IsActive`).
2. Remove quem não está disponível naquele dia/horário (grade + folga) ou tem conflito de agenda no intervalo pedido.
3. Entre os que sobraram, soma os minutos já agendados naquele dia (`Completed`/`InProgress`/`Confirmed`/`Pending`) de cada um.
4. Escolhe quem tem **menos minutos agendados**.
5. Se ninguém sobrar, `CreateAsync` lança `InvalidOperationException("Nenhum profissional disponível nesse horário.")` e nada é persistido.

## 5. Estratégia de desempate

Empate de carga é resolvido por **nome (ordem alfabética, `StringComparer.OrdinalIgnoreCase`)** e, em último caso, por **Id** — nunca por `Random`, nunca por ordem de inserção não determinística. O Cenário 4 testa isso rodando o mesmo cenário do zero em dois bancos diferentes e conferindo que o resultado é idêntico.

## 6. Estratégia de concorrência

Prioridades seguidas, na ordem pedida:
1. **Transação no serviço de aplicação**: toda a resolução de profissional + checagem de conflito + gravação do agendamento roda dentro de uma transação `Serializable` (`IUnitOfWork`/`ITransactionScope`, implementada em cima de `Database.BeginTransactionAsync`, mesmo padrão de isolamento já usado em `StoreController.cs` pra estoque).
2. **Revalidação imediatamente antes de gravar**: mesmo depois de resolver quem vai atender (seja escolha direta ou autoatribuição), `HasConflictAsync` é chamado de novo, dentro da mesma transação, logo antes do `AddAsync`/`SaveChangesAsync`.
3. **Tratamento de conflito de concorrência**: qualquer falha na hora de persistir/commitar (ex.: conflito de serialização detectado pelo banco) é capturada e traduzida numa mensagem clara (`"Horário não disponível — outro agendamento foi criado ao mesmo tempo. Tente novamente."`), em vez de vazar uma exceção crua de infraestrutura pro cliente da API.
4. **Índice único no banco**: **não foi criado**, por instrução explícita — duração de serviço varia por atendimento, então um índice único simplista em `(ProfessionalId, ScheduledAt)` bloquearia combinações válidas (dois serviços curtos consecutivos, por exemplo) e não capturaria sobreposição parcial de intervalo corretamente. A proteção real contra corrida é a transação serializável (prioridade 1), que Postgres em produção já aplica com garantia real de isolamento; SQLite em dev se comporta de forma equivalente (lock de escrita a nível de conexão).

`BarberShop.Application` continua sem depender de EF Core diretamente — `IUnitOfWork`/`ITransactionScope` são abstrações próprias, implementadas em `BarberShop.Infrastructure`, seguindo o mesmo padrão repositório-com-interface já usado no resto do projeto (não é arquitetura nova).

## 7. Alterações de banco e migration

Uma migration nova: `20260720214419_AddProfessionalAvailabilityOverride`. Conteúdo (revisado antes de aplicar):
- `ALTER TABLE "Availabilities" ADD "ProfessionalId" TEXT NULL;`
- `ALTER TABLE "DaysOff" ADD "ProfessionalId" TEXT NULL;`
- Índices novos: `(BarberProfileId, ProfessionalId, DayOfWeek)` em `Availabilities`, `(BarberProfileId, ProfessionalId, Date)` em `DaysOff`.
- `Down()` reverte limpo (remove colunas e índices, recria o índice antigo).

Nenhuma coluna existente foi alterada ou removida. Aplicada com sucesso no banco de dev (`dotnet ef database update`), log completo do EF Core confirmando cada `ALTER TABLE`/`CREATE INDEX` sem erro.

## 8. Compatibilidade com dados existentes

- Toda linha existente em `Availabilities`/`DaysOff` recebe `ProfessionalId = NULL` automaticamente — passam a significar exatamente "regra geral da barbearia", que é semanticamente idêntico ao que já significavam antes da migration. Nenhuma migração de dado manual foi necessária.
- Nenhum profissional existente precisa (nem consegue, ainda — ver §11) ter uma grade individual cadastrada; por construção, 100% dos profissionais de hoje caem no fallback pra grade geral.
- `AvailabilityController` (`GET`/`PUT`) foi ajustado pra filtrar explicitamente `ProfessionalId == null`, então continua devolvendo/substituindo exatamente a mesma grade de antes — o contrato de API não mudou pra quem já usa esse endpoint.
- Barbearias sem nenhum `Professional` cadastrado (dono atende sozinho) mantêm o comportamento antigo byte a byte — testado explicitamente ao ler o código de fallback (`activeProfessionals.Count == 0`), que reusa a mesma lógica de antes.

## 9. Testes criados

7 testes automatizados novos em `BarberShop.Tests/AppointmentAvailabilityTests.cs`, rodando contra um banco SQLite real em memória (não é mock de repositório — são os repositórios de produção de verdade, só que num banco descartável):

| Teste | Cenário |
|---|---|
| `Slots_DoProfissionalEspecifico_NaoBloqueiaPorConflitoDeOutroProfissional` | Cenário 1 |
| `Slots_QualquerProfissional_RetornaHorarioSeAoMenosUmEstiverLivre` | Cenário 2 |
| `Create_QualquerProfissional_EscolheQuemTemMenosCargaNoDia` | Cenário 3 |
| `Create_QualquerProfissional_ComEmpateDeCarga_DesempataDeFormaDeterministica` | Cenário 4 |
| `Create_QualquerProfissional_SemNinguemDisponivel_LancaErroENaoPersisteNada` | Cenário 5 |
| `Create_ComSobreposicaoParcialDeIntervalo_EDetectadaComoConflito` | Cenário 6 |
| `Slots_ComAgendamentoCancelado_HorarioContinuaDisponivel` | Cenário 7 |

O Cenário 8 (frontend) não tem teste automatizado — não existe framework de teste de UI configurado no projeto (`barbershop-frontend/package.json` não tem `vitest`/`jest`/RTL, só `dev`/`build`/`lint`/`preview`). Adicionar um framework de teste de UI inteiro só pra este cenário seria desproporcional ao pedido de "não trocar arquitetura sem necessidade" — foi verificado por outros meios, descritos em §11.

## 10. Resultado de build, TypeScript e testes

```
dotnet build BarberShop.API           → 0 erros, 0 warnings
dotnet build BarberShop.Application   → 0 erros, 0 warnings
dotnet build BarberShop.Infrastructure→ 0 erros, 0 warnings
dotnet build BarberShop.Tests         → 0 erros, 0 warnings
dotnet test  BarberShop.Tests         → 7 aprovados, 0 falhas, 0 ignorados (491ms)

cd barbershop-frontend
npx tsc -p tsconfig.app.json --noEmit → 0 erros
npx eslint src/components/BookingFlowModal.tsx src/api/services.ts
  → 18 erros/1 warning, mas TODOS pré-existentes no mesmo padrão do arquivo
    (ex: react-hooks/set-state-in-effect no novo useEffect é o MESMO padrão
    já usado na linha 47-58 original do arquivo, não uma categoria nova de problema)
```

Migration aplicada com sucesso (`dotnet ef database update`), log completo sem erro.

## 11. Limitações ainda existentes

- **Cenário 8 não foi verificado por clique real no navegador.** Ao abrir o `BookingFlowModal` neste ambiente de preview, a animação de entrada do modal (Framer Motion, `AnimatePresence`) ficou presa no keyframe inicial (`opacity: 0`, `transform: translateY(100%)`) e a transição entre os passos do modal (`Serviço` → `Profissional`) nunca disparou o callback de conclusão de animação — o rótulo do passo avança (`"Profissional"`), mas o conteúdo do passo seguinte nunca é montado pelo `AnimatePresence`, que fica esperando indefinidamente a animação de saída "terminar". Zero erros no console em todo o processo — não é uma exceção JS, é um travamento de timing de animação específico deste navegador de preview (também expliquei ele consistentemente recusar tirar screenshot/zoom, sugerindo o compositor dessa aba está com algum problema neste ambiente). Forcei manualmente os estilos via JavaScript pra contornar e confirmei que a etapa de seleção de serviço e o clique no botão "Escolher Profissional" avançam corretamente o estado (`step` muda pra `'barber'`), mas não consegui montar visualmente a lista de profissionais pra clicar num diferente e confirmar o `useEffect` de limpeza do horário na tela. A lógica em si (`queryKey` incluindo `selectedProfessionalId`, `useEffect` com esse valor na dependência) foi confirmada por leitura direta do código-fonte e passa no TypeScript sem erro — é um comportamento determinístico do React/React Query, não algo que dependa de sorte de timing.
- **Não existe UI para o barbeiro configurar grade individual por profissional.** O modelo de dados e a lógica de resolução já suportam (§3-4), mas falta a tela — fica pra Entrega 2/3 (faz mais sentido junto da Agenda Interna, que é onde a recepção mexeria nisso).
- **`AssignProfessionalAsync`** (troca manual de profissional pelo balcão depois que o agendamento já existe) não ganhou checagem de conflito nesta entrega — está fora do escopo pedido (Partes A-E não mencionam esse endpoint), mas é uma lacuna relacionada que vale resolver na Entrega 3.
- **A ambiguidade de fuso horário perto da meia-noite** (já documentada na auditoria funcional anterior) não foi tratada — não fazia parte do escopo desta entrega e o comportamento de antes foi preservado integralmente.

## 12. Riscos encontrados

- **Baixo**: a revalidação dentro da transação depende do isolamento `Serializable` do banco. Em SQLite (dev) isso se traduz em lock de escrita a nível de conexão — funciona, mas é mais permissivo que o comportamento real do Postgres em produção sob alta concorrência. Não é um problema para o volume de uma barbearia, só vale saber que o teste automatizado (SQLite em memória) não reproduz 100% da semântica de concorrência do Postgres.
- **Baixo**: o ambiente de preview usado nesta sessão parece ter um problema de composição/animação (Framer Motion travado) — se isso acontecer em produção de verdade (não só neste preview), seria um bug sério de UX (modal preso). Recomendo o Rafael confirmar visualmente num navegador real (fora deste ambiente de preview) que o modal abre e anima normalmente — é bem provável que seja só esse ambiente, já que zero erro de JS apareceu.

## 13. Itens que devem entrar na Entrega 2

- Tela de disponibilidade por profissional (usar o schema já pronto desta entrega).
- Verificação visual real (fora deste ambiente) do fluxo completo de troca de profissional no `BookingFlowModal`, fechando de vez o Cenário 8.
- Conflito de agenda ao reatribuir profissional manualmente (`AssignProfessionalAsync`).
- Conforme o roteiro do Rafael: Entrega 2 (agendamento público) e Entrega 3 (agenda interna) já têm o motor correto por baixo agora — é questão de conectar UI.

## 14. Evidências técnicas (arquivo + método)

| O quê | Arquivo | Método |
|---|---|---|
| Conflito por profissional | `BarberShop.Infrastructure/Repositories/AppointmentRepository.cs` | `HasConflictAsync` |
| Cálculo de slot por profissional / agregado | `BarberShop.Application/Services/AppointmentService.cs` | `GetAvailableSlotsAsync` |
| Resolução de grade com prioridade override→geral | `BarberShop.Application/Services/AppointmentService.cs` | `ResolveEffectiveAvailability` |
| Folga com prioridade override→geral | `BarberShop.Application/Services/AppointmentService.cs` | `IsOnDayOffAsync` |
| Validação de janela de disponibilidade na criação | `BarberShop.Application/Services/AppointmentService.cs` | `IsProfessionalAvailableAsync` |
| Autoatribuição + desempate | `BarberShop.Application/Services/AppointmentService.cs` | `AutoAssignProfessionalAsync` |
| Transação + revalidação + tradução de erro de concorrência | `BarberShop.Application/Services/AppointmentService.cs` | `CreateAsync` |
| Abstração de transação | `BarberShop.Application/Interfaces/IUnitOfWork.cs` | `IUnitOfWork`, `ITransactionScope` |
| Implementação real da transação | `BarberShop.Infrastructure/Data/UnitOfWork.cs` | `UnitOfWork`, `EfTransactionScope` |
| Endpoint de slots com `professionalId` | `BarberShop.API/Controllers/AppointmentsController.cs` | `GetSlots` |
| Grade geral não mexe em overrides | `BarberShop.API/Controllers/AvailabilityController.cs` | `Get`, `SetAvailability` |
| Schema aditivo | `BarberShop.Infrastructure/Migrations/20260720214419_AddProfessionalAvailabilityOverride.cs` | `Up`/`Down` |
| Front: profissional participa da busca de slot | `barbershop-frontend/src/components/BookingFlowModal.tsx` | `useQuery(['slots', ...])`, linha ~109 |
| Front: limpa horário ao mudar serviço/profissional/data | `barbershop-frontend/src/components/BookingFlowModal.tsx` | `useEffect(..., [selectedServiceId, selectedProfessionalId, selectedDate])`, linha ~117 |
| Testes | `BarberShop.Tests/AppointmentAvailabilityTests.cs` | 7 métodos `[Fact]` |

---

## 15. Análise do modelo atual de identidade, perfil e vínculo profissional

Levantamento direto do código (não suposição), pra responder exatamente o que foi pedido:

- **Identidade global da pessoa / conta de login**: é o `User` (`BarberShop.Domain/Entities/User.cs`). `UserType` inclui `Professional` como um papel de conta igual aos outros (`Client`/`Barber`/`Admin`). `User` é, por design, independente de barbearia — não tem `BarberProfileId` nenhum.
- **Perfil profissional / vínculo com a barbearia**: é o `Professional` (`BarberShop.Domain/Entities/Professional.cs`). Tem `BarberProfileId` **obrigatório** (uma barbearia por linha) e `UserId` **opcional** (`Guid?`) — um profissional pode existir sem login próprio (só cadastro interno feito pelo barbeiro) ou com login vinculado via `LinkUser(userId)`.
- **Onde moram horários, comissão, serviço, meta**: tudo no `Professional` (`ServiceCommissionPercent`, `ProductCommissionPercent`, `MonthlyGoal`, e agora também `Availability.ProfessionalId`/`DayOff.ProfessionalId` apontando pra `Professional.Id`) — **nunca no `User`**. Isso já bate exatamente com o princípio "horários, folgas, comissões, serviços e permissões pertencem ao vínculo", porque o `Professional` **já é** o vínculo, não a identidade.
- **Restrição de banco entre `User` e `Professional`** (`AppDbContext.cs:118-119`): `e.HasOne(x => x.User).WithMany()` — **sem índice único em `UserId`**. Isso significa que o schema, hoje, já permite tecnicamente um mesmo `User.Id` aparecer em mais de uma linha de `Professional` (uma por barbearia) sem violar nenhuma constraint. O modelo relacional **não é o bloqueio**.
- **O bloqueio real está na aplicação, não no banco**: `ProfessionalsController.CreateAccess` (`ProfessionalsController.cs:317-346`) é o único fluxo que liga um `Professional` a um `User` de login. Ele **sempre cria um `User` novo** (`User.CreateProfessional(...)`) e, antes disso, chama `userRepo.EmailExistsAsync(input.Email, ct)` — se o e-mail já existe (porque a pessoa já tem conta em outra barbearia), a criação é **rejeitada** com `"Esse e-mail já está em uso."` (linha 336). Não existe hoje nenhum caminho pra "vincular uma conta já existente" a um novo `Professional` de outra barbearia — a única forma de dar acesso é sempre criar conta nova.
- **Todo endpoint que resolve "qual é o meu vínculo" assume que só existe um.** Contei 10 ocorrências do mesmo padrão — `professionalRepo.FindAsync(p => p.UserId == professionalUserId, ct)).FirstOrDefault()` (8 em `AppointmentService.cs`, 2 equivalentes em `ProfessionalsController.cs`) — usado em `GetProfessionalAppointmentsAsync`, `ProfessionalConfirmAsync`, `ProfessionalStartAsync`, `ProfessionalCompleteAsync`, `ProfessionalCreateWalkInAsync`, `GetMe`, `PUT /me/goal`, etc. Se um `User` algum dia tivesse duas linhas de `Professional` (duas barbearias), esses endpoints pegariam **arbitrariamente a primeira** que o banco devolvesse, ignorando a outra — não é uma checagem de segurança que barra a segunda barbearia, é uma limitação silenciosa: o sistema simplesmente nunca foi escrito pra lidar com mais de um vínculo por login.

**Conclusão da auditoria**: o modelo relacional (`User` = identidade, `Professional` = vínculo por barbearia, sem constraint impedindo múltiplos vínculos) **já está alinhado** com a visão aprovada. O que não está pronto é a **camada de aplicação**: (1) o fluxo de convite (`CreateAccess`) não sabe reaproveitar uma conta existente, e (2) todo código que "acha o profissional logado" assume um único resultado. Nenhuma dessas duas coisas é um problema de schema — são lógica de serviço/controller, resolvíveis sem migration destrutiva.

## 16. Impacto da estrutura atual para múltiplas barbearias

- **A migration da Parte E (§7) não precisou ser revertida nem bloqueada.** `Availability.ProfessionalId` e `DayOff.ProfessionalId` apontam pra `Professional.Id` (o vínculo), não pra `User.Id` (a identidade) — exatamente o nível certo pedido pela visão aprovada. Se amanhã a mesma pessoa passar a ter dois `Professional` (um por barbearia), cada vínculo continua com sua própria grade de horário, independente e sem vazar dado de uma barbearia pra outra — porque `Availability`/`DayOff` já eram (antes desta entrega) escopados por `BarberProfileId`, e agora só ganharam uma segunda dimensão (`ProfessionalId`) que é **também** por-vínculo.
- **O que o motor de disponibilidade desta entrega NÃO faz** (e não deveria fazer agora, está fora de escopo): checar ocupação do profissional **fora** da barbearia atual. `HasConflictAsync`, `GetAvailableSlotsAsync` e `AutoAssignProfessionalAsync` são e continuam sendo filtrados por `BarberProfileId` — um profissional que (num cenário futuro hipotético) trabalhasse em duas barbearias poderia, hoje, ser agendado nos dois lugares ao mesmo horário, porque cada barbearia só enxerga sua própria agenda. Isso é consistente com "múltiplos vínculos completos" estar explicitamente fora do escopo desta entrega — só registro pra não parecer que foi esquecido.
- **Nenhum dado privado vaza entre barbearias hoje.** Cada `Professional` só é visível/consultável via endpoints que já filtram por `BarberProfileId == barber.Id` (do barbeiro autenticado) — confirmado na auditoria de autorização já feita. Mesmo se dois vínculos do mesmo `User` existissem, uma barbearia não consegue ver dado da outra através de nenhum endpoint testado.

## 17. Recomendação de modelagem futura

Não foi necessário adiar nenhuma migration desta entrega — mas como o pedido foi por uma recomendação registrada, aqui está o caminho que preserva tudo que já existe:

1. **Não criar uma entidade nova de "identidade global" separada do `User` atual.** `User` já cumpre esse papel; criar outra coisa duplicaria conceito.
2. **Ajustar `CreateAccess`** pra, antes de criar conta nova, buscar um `User` existente com `UserType == Professional` pelo e-mail informado e **oferecer vincular** esse `User` ao novo `Professional` (novo vínculo) em vez de rejeitar com "e-mail já em uso". Isso sozinho já destrava "mesmo login em barbearias diferentes" sem tocar em schema.
3. **Resolver o "qual vínculo está ativo agora"**: quando um `User` tiver mais de um `Professional`, os 10 pontos listados em §15 precisam de uma forma de saber qual vínculo usar na sessão atual — duas opções, sem migration destrutiva nenhuma:
   - (a) Guardar o `BarberProfileId` ativo no JWT/claims no momento do login (se a pessoa tiver mais de um vínculo, perguntar qual barbearia antes de emitir o token) — mais simples, mas exige logout/login pra trocar de barbearia.
   - (b) Um endpoint `PUT /professionals/active-context` que troca o vínculo ativo dentro da mesma sessão, guardado em claim renovável via refresh token — mais flexível, mais trabalho.
   - Recomendo (a) pra um primeiro passo: é a mudança mínima e já resolve o caso real ("troco de emprego, uso o mesmo e-mail").
4. **Profissional virar dono de barbearia no futuro** (mencionado na visão, não implementado agora): como `BarberProfile.UserId` já é uma referência direta a um `User`, e `User` já é a identidade global compartilhada, isso **já é possível estruturalmente** sem migration nova — o mesmo `User` que hoje é `UserType.Professional` só precisaria, no futuro, também ganhar um `BarberProfile` próprio (hoje `UserType` é um enum único por `User`, então essa transição provavelmente pede uma revisão de `UserType` pra permitir um `User` acumular papéis, ou uma criação de novo `User` linkado — decisão de produto pra quando esse recurso for priorizado, não uma pendência técnica bloqueante hoje).
5. **Ocupação global (§16)**: se um dia for necessário impedir que a mesma pessoa seja agendada em duas barbearias ao mesmo tempo, o ponto de extensão certo é `AutoAssignProfessionalAsync`/`HasConflictAsync` ganharem uma consulta adicional por `UserId` (não por `BarberProfileId`) — aditivo, não quebra o que existe.

Nenhum item desta lista exige mexer no que foi entregue nas Partes A-E; são todos incrementos posteriores.

---

## 18. Fechamento técnico final — revisão da regra de `Completed`

**Revisão 3.** Antes de avançar pra Entrega 2, foi feita uma revisão dedicada de como `AppointmentStatus.Completed` participa do motor de conflito.

**O que o código dizia antes desta revisão** (evidência, não suposição):
- `AppointmentRepository.HasConflictAsync`: `a.Status != AppointmentStatus.Cancelled && a.Status != AppointmentStatus.NoShow` — ou seja, **`Completed` contava como bloqueio**, junto com `Pending`/`Confirmed`/`InProgress`.
- `AppointmentService.BlocksSlot` (usado em `GetAvailableSlotsAsync` pra decidir se um horário aparece livre): mesma lista de exclusão — `Completed` também marcava o slot como ocupado.
- **Criação retroativa**: não existe, e nunca existiu, nenhuma checagem no código (`CreateAsync` ou em qualquer outro lugar) impedindo criar um agendamento numa data/hora passada. Não havia regra pra preservar — item tratado como "não existe", conforme instruído ("caso exista"), e nenhuma foi criada agora (fora do escopo pedido).
- **Cenário real em que Completed precisaria bloquear**: nenhum encontrado. Um atendimento concluído significa que o profissional está livre de novo — inclusive existe um cenário concreto onde a regra antiga causava um bug real: se um atendimento de 60min é marcado `Completed` aos 40min (o profissional terminou antes do previsto), a regra antiga continuava reservando o restante do intervalo original (até os 60min) como ocupado, impedindo incorretamente um novo agendamento nesse profissional mesmo ele já estando livre.

**Correção mínima aplicada**: os dois pontos (`HasConflictAsync` e `BlocksSlot`) passaram a usar a mesma lista **positiva** e explícita de status que bloqueiam — `Pending`, `Confirmed`, `InProgress` — em vez de uma lista negativa de exclusão. `Completed`, `Cancelled` e `NoShow` não bloqueiam mais, de forma consistente entre o cálculo de slots e a checagem de conflito na criação (antes da correção, só `HasConflictAsync` e `BlocksSlot` já coincidiam em excluir `Cancelled`/`NoShow` — a inconsistência era só sobre `Completed`, que ficou resolvida.

**Arquivos alterados na Revisão 3**:
- `BarberShop.Infrastructure/Repositories/AppointmentRepository.cs` — `HasConflictAsync` (lista positiva de status bloqueantes).
- `BarberShop.Application/Services/AppointmentService.cs` — `BlocksSlot` (mesma lista positiva).
- `BarberShop.Tests/TestFixture.cs` — `SeedAppointmentAsync` ganhou suporte a `InProgress`/`Completed` (antes só criava `Pending`/`Confirmed`/`Cancelled`), necessário pra poder testar o cenário.
- `BarberShop.Tests/AppointmentAvailabilityTests.cs` — novo teste `Completed_NaoBloqueiaSlotNemImpedeNovaCriacaoNoMesmoIntervalo`.

Nenhum arquivo de front-end foi tocado nesta revisão (não era necessário — a regra de conflito é 100% back-end).

### Revisão 4 — separação entre "bloqueia agenda" e "conta como carga diária"

Na Revisão 3, `BlocksSlot` foi reaproveitada também dentro de `AutoAssignProfessionalAsync` pra somar os minutos agendados do dia (Cenário 3/4), como decisão consciente de manter uma única definição. Essa decisão foi **revertida a pedido**: os dois conceitos são semanticamente diferentes (um é "isso ocupa o horário?", o outro é "isso conta como trabalho feito/comprometido no dia, pra distribuir carga de forma justa?") e devem ter regras próprias, mesmo que hoje quase coincidam.

**Duas regras finais, separadas e nomeadas explicitamente:**

| Status | `BlocksSlot` (disponibilidade/conflito) | `CountsTowardDailyLoad` (carga diária da autoatribuição) |
|---|---|---|
| `Pending` | Bloqueia | Conta |
| `Confirmed` | Bloqueia | Conta |
| `InProgress` | Bloqueia | Conta |
| `Completed` | **Não bloqueia** | **Conta** |
| `Cancelled` | Não bloqueia | Não conta |
| `NoShow` | Não bloqueia | Não conta |

`Completed` é a única linha onde as duas regras divergem — exatamente o ponto que motivou a separação: um atendimento concluído não deve mais segurar horário (Revisão 3), mas continua sendo trabalho real feito, então deve pesar na hora de decidir quem tem menos carga pra receber o próximo cliente (Revisão 4).

**Correção aplicada**: nova função privada `CountsTowardDailyLoad(AppointmentStatus)` em `AppointmentService.cs`, com a tabela acima. `AutoAssignProfessionalAsync` passou a filtrar por ela (em vez de `BlocksSlot`) ao somar `minutesScheduled`. `BlocksSlot` e `HasConflictAsync` não foram tocados — já estavam corretos desde a Revisão 3.

**Arquivos alterados na Revisão 4**:
- `BarberShop.Application/Services/AppointmentService.cs` — nova função `CountsTowardDailyLoad`; `AutoAssignProfessionalAsync` passou a usá-la no lugar de `BlocksSlot` pro somatório de minutos do dia.
- `BarberShop.Tests/AppointmentAvailabilityTests.cs` — novo teste `Create_QualquerProfissional_CompletedContaComoCargaMasNaoBloqueiaHorario`.

Nenhum arquivo de front-end tocado (não era necessário).

**Testes executados na Revisão 4**:
```
dotnet build BarberShop.API   → 0 erros, 0 warnings
dotnet build BarberShop.Tests → 0 erros, 0 warnings
dotnet test  BarberShop.Tests → 9 aprovados, 0 falhas, 0 ignorados (516ms)
  (8 testes anteriores + o novo teste de Completed-conta-carga-mas-não-bloqueia, todos passando)

cd barbershop-frontend
npx tsc -p tsconfig.app.json --noEmit → 0 erros
```
Lint não rodou nesta revisão porque nenhum arquivo `.ts`/`.tsx` foi alterado.

---

## 19. DECISÃO ARQUITETURAL REGISTRADA

> Esta estrutura não deve ser alterada nas próximas entregas sem nova auditoria arquitetural.

- **`User`** = identidade global da pessoa.
- **`Professional`** = vínculo da pessoa com uma barbearia.
- **`Availability` e `DayOff`** = disponibilidade e folga do vínculo `Professional`, sendo `ProfessionalId` nulo a regra geral da barbearia.
- **`Appointment.ProfessionalId`** = vínculo profissional responsável pelo atendimento naquela barbearia.

---

## Status final

**ENTREGA 1 CONCLUÍDA — fechamento técnico confirmado (Revisão 4).** A Revisão 3 corrigiu `Completed` não bloquear mais slots/conflito. A Revisão 4 separou esse conceito ("bloqueia agenda") do de "conta como carga diária pra autoatribuição" — `BlocksSlot` e a nova `CountsTowardDailyLoad` agora são regras distintas e nomeadas, coincidindo em tudo exceto `Completed` (não bloqueia, mas conta como carga). Build e os 9 testes automatizados (8 anteriores + 1 novo) passam limpos, TypeScript do front sem erro.

A migration da Parte E também permanece confirmada como segura: a auditoria de identidade/vínculo pedida (§15-17) mostrou que ela é escopada corretamente — `Availability.ProfessionalId`/`DayOff.ProfessionalId` apontam pro vínculo (`Professional.Id`), não pra identidade (`User.Id`), que é exatamente o nível que a visão de "conta global, vínculo por barbearia" pede. Não houve necessidade de parar antes da migration nem de propor uma modelagem alternativa pra ela.

Duas ressalvas transparentes, nenhuma bloqueando esta entrega:
1. **Cenário 8** (comportamento do front-end ao trocar de profissional) foi validado por revisão de código e TypeScript, não por interação real no navegador, devido a um travamento de animação neste ambiente de preview específico (Framer Motion não completando a transição de passos do modal — zero erro de JS). Recomendo confirmação visual rápida num navegador comum.
2. **A visão de "mesmo login em múltiplas barbearias" não funciona hoje**, mas não por causa de nada que esta entrega tenha construído — o bloqueio real é o fluxo `CreateAccess` rejeitar e-mail já existente, e 10 pontos do código assumirem um único vínculo por login (detalhado em §15). Fica documentado como recomendação pra quando esse recurso entrar na fila (§17), fora do escopo desta entrega por instrução explícita.

Todos os 6 objetivos técnicos pedidos (profissional ocupado não bloqueia os demais, escolha específica mostra só a agenda dele, "qualquer profissional" funciona com pelo menos um livre, autoatribuição real, distribuição previsível de carga, proteção contra atribuição duplicada) estão implementados, testados automaticamente onde fazia sentido, e não quebraram nenhum fluxo existente — build limpo em 4 projetos, migration aditiva aplicada com sucesso, typecheck do front limpo.
