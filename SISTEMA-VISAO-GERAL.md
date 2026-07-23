# Flow — Documento Oficial de Visão Geral do Sistema

> Documento institucional principal do Flow. Porta de entrada para toda a documentação oficial do sistema — todos os demais documentos (auditorias de entrega, arquitetura do Calendário, proposta de Central Operacional, etc.) são referenciados a partir daqui. Versão institucional, preparada para Markdown, PDF e ingestão no NEW OS.
>
> Consolidado em 2026-07-22 a partir de inspeção direta do código-fonte e dos documentos técnicos já produzidos nas Entregas 1, 2 e 3.

---

## 1. Apresentação

Flow é o sistema de agendamento e gestão operacional construído pela NEW para negócios de serviço agendado — hoje operando 100% no vertical de barbearias, com arquitetura desenhada desde a origem para ser reaproveitada por outros verticais no futuro.

O nome interno do backend ainda carrega `BarberShop.*` em seus namespaces — resquício histórico do projeto, que nasceu como "Barbearia Rafa" antes de evoluir para um motor genérico de agendamento. Essa marca no código é deliberadamente preservada por enquanto: é um lembrete de onde o produto começou e por que suas regras de negócio foram validadas primeiro num caso real e específico, não numa abstração.

O Flow cobre, hoje, o ciclo completo de uma barbearia:

- **Agendamento online** do cliente final, via marketplace de barbearias e página pública individual (`/b/:id`, compartilhável).
- **Operação do dia a dia**: recepção, fila de espera, chamada de cliente, atendimento (com PDV embutido para venda de produto/serviço extra), walk-in, reagendamento e troca de profissional — tudo com estado consistente entre os três papéis envolvidos (dono, recepção, profissional).
- **Gestão de equipe**: profissionais com login próprio, comissão configurável por serviço, metas individuais e da barbearia, fechamento de repasse.
- **Financeiro**: split automático entre barbearia e profissional a cada atendimento concluído, relatórios, metas mensais.
- **Marketing e retenção**: cupons, promoções, upsells no checkout, avaliações, feed social.
- **Loja**: loja central da plataforma e mini-loja própria de cada barbearia, com comissão de indicação.
- **Administração**: aprovação de acesso admin, moderação de loja/produtos, notificações broadcast.

---

## 2. Missão

Dar a negócios de serviço agendado — começando pelas barbearias — uma operação profissional completa dentro de um único sistema, eliminando a dependência de planilhas soltas, agendas de papel, grupos de WhatsApp desorganizados e ferramentas fragmentadas para agenda, financeiro e equipe.

O Flow existe para que o dono de uma operação pequena ou média tenha, no mesmo lugar, a mesma capacidade operacional de uma rede grande: agenda multiprofissional, controle de fila em tempo real, split financeiro automático e visibilidade completa do dia — sem precisar contratar uma equipe de tecnologia própria para ter isso.

---

## 3. Visão

Ser o motor de agendamento e operação que qualquer negócio baseado em horário marcado — barbearia, salão, clínica, estúdio, consultório — possa adotar sem reescrever sua lógica central, porque essa lógica (fila, estados operacionais, split financeiro, papéis de acesso) já nasceu desenhada como um motor genérico, não como uma solução amarrada a um único nicho.

A validação desse motor está sendo feita, de propósito, dentro de um vertical concreto e real — barbearia — antes de qualquer tentativa de generalização. É a aplicação direta da metodologia da NEW: provar a operação num nicho específico primeiro, e só então escalar em camadas para outros nichos parecidos.

---

## 4. Filosofia do Produto

Quatro princípios não-negociáveis guiam toda decisão de arquitetura e produto do Flow, todos validados na prática ao longo das últimas entregas:

1. **Reutilizar antes de criar.** Nenhuma tela, componente ou regra de negócio nasce duplicada quando já existe algo equivalente. Ficou explícito na consolidação da Operação do Dia (Entrega 3): componentes de card de agendamento, badges de status e helpers de tempo/prioridade foram extraídos para uso compartilhado entre Recepção e Minha Agenda do profissional, evitando que a mesma regra de "quando um card pode ser marcado como não compareceu" existisse em dois lugares com risco de divergir.
2. **Fonte única de verdade para cada regra de negócio.** Toda a lógica de transição de estado de um agendamento (confirmar, check-in, chamar, iniciar, concluir, cancelar, reagendar, trocar profissional) vive em um único lugar no backend. Nenhuma tela decide sozinha se uma ação é válida — todas chamam o mesmo serviço e reagem ao resultado, inclusive aos erros, que sempre chegam de forma limpa e legível na interface.
3. **Entrega modular, validada antes de avançar.** O sistema é construído em blocos pequenos, cada um aprovado antes do próximo começar. Módulos operacionais inteiros (Recepção, Minha Agenda, fila, walk-in, reagendamento, troca de profissional) foram, além de implementados, **validados cruzadamente**: o mesmo agendamento percorrendo dono, recepção e profissional em sequência, confirmando que os três papéis enxergam exatamente o mesmo estado, sem divergência.
4. **Operação real, não painel decorativo.** Toda tela que a equipe usa o dia inteiro (Recepção, Minha Agenda) foi desenhada para parecer e funcionar como uma ferramenta de trabalho contínuo — com destaque para o próximo cliente, ações disponíveis apenas quando fazem sentido no estado atual, e nenhuma ação fora de hora. Dado sem ação conectada não vira funcionalidade: uma lista de clientes recorrentes, por exemplo, sempre é acompanhada de uma ação real (conceder cupom), reaproveitando um sistema que já existe, em vez de virar mais um número solto num dashboard.

---

## 5. Público-Alvo

**Hoje, de forma concreta:** donos de barbearia que operam com equipe — um ou mais profissionais, com ou sem recepção dedicada — e que precisam de controle de agenda, fila de atendimento e financeiro num único sistema. Dentro dessa operação, o Flow atende três perfis de usuário interno (dono, recepcionista, profissional) e o cliente final que agenda.

**Na visão de expansão:** qualquer negócio cujo modelo operacional dependa de horário marcado, profissional atribuído e fila de atendimento físico — salões de beleza, clínicas de estética, consultórios, estúdios. A arquitetura já foi desenhada com essa expansão em mente (multi-tenant desde a origem, papéis de acesso genéricos, motor de disponibilidade multiprofissional), mas essa generalização ainda não foi implementada nem validada fora do vertical de barbearia — é visão de produto, não funcionalidade existente.

---

## 6. Arquitetura Geral

O Flow é dividido em dois grandes blocos técnicos, comunicando-se por API REST autenticada:

**Backend** — .NET 8, organizado em quatro projetos com responsabilidades separadas:
- `BarberShop.Domain` — entidades e regras de negócio que pertencem ao próprio domínio (métodos como concluir um atendimento, registrar o split financeiro, definir uma meta mensal).
- `BarberShop.Application` — serviços de orquestração (o `AppointmentService` é o mais central de todos, concentrando o ciclo de vida inteiro de um agendamento) e as interfaces que os controllers consomem.
- `BarberShop.Infrastructure` — acesso a dados via Entity Framework Core, repositórios, migrations, e serviços técnicos externos (geocodificação, envio de WhatsApp, notificações).
- `BarberShop.API` — controllers REST, autenticação JWT, e jobs em segundo plano (lembretes de agendamento, expiração de pedidos pendentes).

Banco de dados: SQLite em desenvolvimento, PostgreSQL em produção, alternado por variável de ambiente.

**Frontend** — aplicação React 19 com TypeScript e Vite, roteamento via React Router, Tailwind CSS para estilo, TanStack React Query como camada de cache/sincronização com o servidor, Context API para autenticação (sem Redux/Zustand), Framer Motion e GSAP para animação, Axios com renovação automática de sessão.

**Multi-tenancy**: cada barbearia é um `BarberProfile` isolado. Todo endpoint que age sobre dados de uma barbearia resolve o `barberProfileId` a partir do usuário autenticado — nunca a partir de um parâmetro que o cliente da API poderia manipular — e valida posse do recurso antes de qualquer mutação.

**Autenticação e papéis**: JWT com refresh token automático. Cinco tipos de usuário (`UserType`): **Client** (cliente final), **Barber** (dono da barbearia), **Professional** (profissional com login próprio), **Receptionist** (recepcionista com vínculo ativo a uma barbearia específica) e **Admin**. Cada papel tem seu próprio conjunto de rotas protegidas e sua própria tela inicial.

---

## 7. Conceitos Fundamentais

Estes são os conceitos que qualquer pessoa (ou IA) precisa entender antes de tocar em qualquer parte do sistema — sem eles, é fácil recriar uma regra que já existe em outro formato.

### 7.1 `Appointment` é a entidade central
Todo o sistema gira em torno do agendamento como uma máquina de estados: `Pending → Confirmed → InProgress → Completed`, com desvios possíveis para `Cancelled` ou `NoShow`. O agendamento carrega, no momento da conclusão, um retrato congelado (*snapshot*) do split financeiro daquele instante — mudanças futuras na comissão do profissional não alteram atendimentos já concluídos.

### 7.2 Estados operacionais são derivados, não armazenados
Dentro do estado `Confirmed`, existe um refinamento operacional — **aguardando chegada**, **na fila (aguardando)**, **chamado** — usado pela Recepção e pela Minha Agenda do profissional para saber exatamente o que fazer a seguir. Esse refinamento **não é um campo próprio no banco**: é calculado a partir de `ArrivedAt` (chegada registrada) e `CalledAt` (chamada registrada) sempre que o agendamento é lido. Essa decisão evita que o estado operacional e os campos de origem divirjam entre si — só existe uma fonte de verdade.

### 7.3 Split financeiro automático
Quando um atendimento é concluído com um profissional atribuído, o sistema calcula automaticamente a parte da barbearia e a parte do profissional, usando o percentual específico daquele serviço para aquele profissional se existir, ou o percentual padrão dele caso contrário. Desconto de cupom é descontado proporcionalmente da parte do profissional, nunca da barbearia. A receita "de verdade" usada em qualquer relatório é sempre preço do serviço mais upsells menos desconto — nunca o preço bruto isolado.

### 7.4 Fuso horário — BRT fixo, sem horário de verão
O backend opera inteiramente em UTC; a conversão para horário de Brasília é feita de forma centralizada e explícita (BRT = UTC-3, fixo, já que o horário de verão foi abolido no Brasil). Um bug real de fronteira de dia foi identificado e corrigido durante a Entrega 3: qualquer agendamento entre 21h e 23h59 no horário de Brasília cai, em UTC puro, no dia seguinte — cálculos de "agenda do dia" que não levavam esse deslocamento em conta perdiam esses agendamentos silenciosamente. A correção foi centralizada num único ponto do código, evitando que cada tela precisasse reimplementar essa conversão à sua maneira.

### 7.5 Contexto de atuação — dono ou recepção agindo pela mesma barbearia
Uma recepcionista age dentro do sistema com o mesmo conjunto de permissões operacionais que o dono, mas escopada a uma barbearia específica através de um vínculo ativo — nunca confiando apenas no papel declarado no token de autenticação, sempre confirmando esse vínculo a cada ação. Esse padrão de "resolver quem está agindo, e por qual barbearia" é o mesmo usado em todo o sistema, e deve ser reaproveitado — não recriado — sempre que um novo papel de acesso for introduzido.

### 7.6 Registro de eventos (`AppointmentEvent`)
Cada transição relevante de um agendamento pode gerar um registro de auditoria (quem fez, o quê, quando). Hoje esse registro cobre as ações realizadas pelo dono e pela recepção, mas ainda não cobre de forma simétrica as ações equivalentes realizadas pelo próprio profissional em sua agenda pessoal — uma lacuna já identificada e documentada, a ser corrigida antes de qualquer uso mais avançado desse histórico (ver Seção 11).

---

## 8. Fluxo Geral da Operação

O ciclo completo de um atendimento, do agendamento à conclusão, atravessa três papéis em sequência — e o sistema garante que cada um enxergue exatamente o mesmo estado, sem versões divergentes da mesma informação:

1. **Origem do agendamento**: o cliente agenda pelo próprio perfil público da barbearia (ou pelo marketplace), escolhendo serviço, horário e, opcionalmente, profissional — ou o agendamento nasce diretamente na operação, como um walk-in criado pela recepção ou pelo próprio profissional para um cliente que chega sem hora marcada.
2. **Confirmação**: o dono ou a recepção confirma o agendamento pendente.
3. **Chegada e fila**: a recepção registra a chegada do cliente, que entra na fila de espera; quando chega a vez, a recepção chama o cliente para a cadeira.
4. **Atendimento**: o profissional inicia o atendimento (entrando na tela dedicada de execução, com cronômetro e possibilidade de adicionar produtos ou serviços extras) e o conclui, registrando quem recebeu o pagamento.
5. **Consequência financeira e de agenda**: a conclusão dispara o cálculo automático do split financeiro e libera o horário/profissional para um novo agendamento; o dono enxerga o atendimento como concluído e as métricas do dia atualizadas, sem precisar de nenhuma ação manual adicional.

Variações já cobertas e validadas dentro desse mesmo fluxo: cliente que não comparece (a ação só fica disponível quando o horário já passou, o cliente não chegou e o atendimento não começou — nunca solta em qualquer estado), reagendamento para um novo horário (com verificação de conflito e mensagem de erro clara quando o horário escolhido já está ocupado), e troca de profissional no meio do processo (o profissional anterior deixa de enxergar o agendamento, o novo passa a enxergar imediatamente).

---

## 9. Módulos do Sistema

### 9.1 Agendamento Público
Marketplace de barbearias, página pública individual por barbearia (link compartilhável), motor de disponibilidade multiprofissional (grade semanal com múltiplos períodos por dia, folgas, bloqueios pontuais), escolha de profissional, cupons e upsells no checkout, avaliação pós-atendimento.

### 9.2 Operação do Dia
O núcleo operacional diário, dividido em três frentes que compartilham a mesma base de dados e o mesmo vocabulário visual:
- **Recepção** — visão consolidada de próximos agendamentos, fila de espera, chamados e finalizados do dia, com ações restritas ao que é operacionalmente válido em cada momento; sem acesso a conclusão financeira.
- **Minha Agenda** (profissional) — visão pessoal do profissional, com destaque automático para o próximo cliente por prioridade operacional (quem já está em atendimento importa mais que quem só foi chamado, que importa mais que quem só está esperando, que importa mais que o próximo horário confirmado), seguida das demais seções do dia.
- **Atendimento** — tela dedicada de execução do serviço em si, com cronômetro, venda de produtos e serviços extras, e conclusão com registro de quem recebeu o pagamento.

### 9.3 Dashboard e Agenda (dono)
Visão geral do dia para o dono, com métricas rápidas, navegação por dia dentro de uma janela de dias, e abas de status. Hoje é uma visão em lista, sem grade visual de calendário — a evolução dessa camada de visualização é o objeto do Bloco 3, atualmente em fase de auditoria técnica (ver Seção 11).

### 9.4 Equipe
Cadastro de profissionais, criação de acesso/login próprio, comissão configurável por serviço, meta individual e fechamento de repasse.

### 9.5 Financeiro e Relatórios
Split automático entre barbearia e profissional, relatórios de receita por mês/serviço/dia/categoria/hora, metas mensais tanto da barbearia quanto de cada profissional.

### 9.6 Marketing e Retenção
Cupons (globais ou exclusivos de uma barbearia, resgatáveis ou concedidos diretamente pelo dono), promoções, ofertas de upsell configuráveis, feed social com curtidas e comentários.

### 9.7 Loja
Loja central da plataforma e mini-loja própria de cada barbearia, com comissão de indicação quando a venda se origina de um link de barbeiro.

### 9.8 Administração
Aprovação de acesso administrativo, moderação de produtos e loja, notificações em massa.

### 9.9 Estado atual de integrações externas
Por transparência institucional: nenhum gateway de pagamento real está integrado hoje — os fluxos de pagamento operam em modo demonstração, já sinalizado como tal na interface onde essa comunicação já foi feita. Integrações declaradas como "conectadas" (WhatsApp, Pix, Google Agenda) hoje registram apenas um estado local de intenção, com exceção da integração com a Fidelix, que já consulta uma API externa real. Login social via Google ainda não está configurado com uma credencial de produção. Esses pontos são tratados como pendências conhecidas, não como funcionalidades entregues — nenhuma comunicação institucional deve apresentá-los como prontos.

---

## 10. Arquitetura Tecnológica

Convenções estabelecidas ao longo das entregas, mantidas deliberadamente para que qualquer feature nova continue consistente com o que já existe:

- Toda mutação sobre um recurso pertencente a uma barbearia valida posse do recurso antes de agir.
- Receita usada em qualquer relatório segue sempre a mesma fórmula (preço do serviço mais upsells menos desconto).
- Split financeiro só é calculado quando há profissional atribuído ao agendamento.
- Erros de regra de negócio chegam à interface de forma limpa e legível — nunca como stack trace bruto — através de um middleware central de tratamento de exceções que cobre toda a superfície de API, dispensando que cada controlador implemente seu próprio tratamento.
- Conversão de fuso horário é centralizada num único ponto do código, nunca recalculada localmente em cada tela ou serviço.
- Componentes de interface relacionados a agendamento (linha de card, seção, badge de status, botão de ação) são compartilhados entre todas as telas operacionais — nenhuma tela nova deveria criar sua própria variação isolada desses elementos.
- Toda tela operacional segue o mesmo padrão de responsividade: em telas estreitas, os elementos de um card se reorganizam em camadas empilhadas em vez de forçar rolagem horizontal da página.

---

## 11. Roadmap

### Entregue e validado
- **Entrega 1** — Motor de disponibilidade multiprofissional (grade semanal, múltiplos períodos, folgas, bloqueios).
- **Entrega 2** — Agendamento público completo (galeria, mapa, cupons/campanhas, escolha de profissional).
- **Entrega 3** — Operação do Dia completa: Recepção, Minha Agenda do profissional, check-in, fila, chamada, walk-in, reagendamento, troca de profissional, permissões de recepção. Validada não só por implementação, mas por uma verificação cruzada explícita entre os três papéis (dono, recepção, profissional) sobre os mesmos agendamentos, incluindo cenários de não comparecimento e de conflito de horário.

### Em auditoria / planejado
- **Bloco 3 — Calendário Visual**, na ordem diário → semanal → mensal → arrastar-e-soltar, cada etapa evoluindo sobre a anterior. A auditoria técnica já foi concluída: o modelo de dados já suporta o que o calendário precisa exibir, mas falta um endpoint de consulta por intervalo de datas (hoje toda consulta é por um único dia) e índices de banco de apoio para essa consulta não degradar com o crescimento da base.
- **Bloco 4 — Consolidação técnica**: unificação de implementações duplicadas de walk-in e do formulário de criação de profissional, remoção de código morto, melhorias de performance ligadas ao mesmo achado de índices do Bloco 3.
- **Central Operacional** — proposta arquitetural já registrada: uma camada de orquestração que observa o mesmo estado já exposto pelos módulos existentes e dispara as mesmas ações já validadas, sem introduzir nenhuma regra de negócio própria. A proposta identificou uma lacuna real a corrigir antes de qualquer implementação orientada a eventos: o registro de auditoria de agendamento hoje não cobre de forma simétrica as ações realizadas pelo profissional.

### Visão de futuro (hipótese, não compromisso de escopo)
Suporte a múltiplas unidades sob um mesmo dono, expansão do motor para outros verticais de serviço agendado, automação/IA operacional observando eventos reais do sistema, integração real de gateway de pagamento. Nenhum desses itens deve ser tratado como escopo atual — são direções já identificadas, priorizáveis conforme necessidade real futura.

---

## 12. Estrutura da Documentação

Este documento é a porta de entrada. Os documentos técnicos que o sustentam, todos na raiz do repositório:

| Documento | Conteúdo |
|---|---|
| `SISTEMA-VISAO-GERAL.md` | Este documento — visão institucional completa do sistema. |
| `RELATORIO_ENTREGA_1_MOTOR_DISPONIBILIDADE.md` | Relatório da Entrega 1 — motor de disponibilidade multiprofissional. |
| `ENTREGA_2_AUDITORIA_AGENDAMENTO_PUBLICO.md` / `RELATORIO_ENTREGA_2_AGENDAMENTO_PUBLICO.md` | Auditoria e relatório da Entrega 2 — agendamento público. |
| `ENTREGA_3_AUDITORIA_AGENDA_INTERNA.md` | Auditoria técnica da Entrega 3 — Operação do Dia. |
| `ENTREGA_3_BLOCO3_AUDITORIA_CALENDARIO.md` | Auditoria técnica do Bloco 3 — Calendário Visual (diagnóstico, sem implementação). |
| `FLOW_ARQUITETURA_CENTRAL_OPERACIONAL.md` | Proposta arquitetural da Central Operacional. |
| `AUDITORIA_TECNICA_FLOW.md` | Auditoria técnica geral do sistema (multi-tenant, autenticação, permissões, pagamento, concorrência, soft delete). |
| `AUDITORIA_FUNCIONAL_AGENDAMENTO_FILA_TOTEM.md` | Auditoria funcional do fluxo de agendamento e fila. |
| `COMO_RODAR.md` | Instruções operacionais para rodar o sistema localmente. |

O relatório final consolidando a Entrega 3 como oficialmente encerrada ainda está pendente de emissão — a auditoria técnica já existe, mas o registro formal de encerramento é um documento à parte, ainda não produzido.

---

## 13. Conclusão

O Flow chega a este ponto com um núcleo operacional completo, implementado e validado não apenas tecnicamente, mas na forma como os três papéis reais de uma operação — dono, recepção, profissional — compartilham o mesmo estado sem divergência. Essa base é o que sustenta tanto a evolução imediata (a camada visual de calendário) quanto a evolução estratégica de médio prazo (uma central operacional que orquestra, sem duplicar, tudo que já existe).

A disciplina que tornou isso possível — reutilizar antes de criar, manter uma única fonte de verdade por regra de negócio, validar cada módulo antes de avançar para o próximo — é o mesmo princípio que deve reger cada decisão futura do Flow, inclusive a eventual expansão para outros verticais além de barbearia. Este documento deve ser atualizado a cada nova entrega relevante, mantendo-se, como pretendido, a porta de entrada única para entender o que o Flow é, como está construído e para onde está indo.
