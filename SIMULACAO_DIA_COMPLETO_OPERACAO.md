# Flow — Simulação de Dia Completo de Operação

**Data da simulação:** 2026-07-23
**Ambiente:** local (SQLite dev), backend e frontend rodando, sem dados de produção envolvidos.
**Objetivo:** ir além da validação cruzada por cenário isolado (já feita na Entrega 3) e testar a Operação do Dia sob **concorrência real** — vários agendamentos, vários profissionais e uma fila de verdade disputando atenção ao mesmo tempo, como aconteceria num dia cheio de barbearia.

---

## 1. Por que esta simulação era diferente da validação anterior

A validação cruzada da Entrega 3 (5 cenários) provou que dono, recepção e profissional enxergam o mesmo estado — mas cada cenário usava **um agendamento por vez**, isolado. Isso não é suficiente pra provar duas coisas que só aparecem sob carga real:

1. Se a fila da Recepção realmente ordena por chegada quando há **várias pessoas de profissionais diferentes chegando ao mesmo tempo**, misturadas.
2. Se a checagem de conflito (usada em walk-in, reagendamento, atribuição de profissional e agendamento público) continua correta quando um atendimento **atrasa de verdade** — o que só acontece quando existe fila acumulando, não em testes isolados.

O achado principal desta simulação confirma que o segundo ponto tinha uma lacuna real (Seção 4).

---

## 2. Montagem do dia simulado

17 agendamentos no total, cobrindo 5 profissionais (Ana Paula, Bruno Alves, Rodrigo Silva, Carlos Souza, Marcos Lima), horários de 09h00 às 17h00 (BRT), todos criados via a mesma API pública que um cliente real usaria — não inseridos direto no banco.

| Horário (BRT) | Profissional | Cliente | Papel na simulação |
|---|---|---|---|
| 09:00 | Bruno Alves | Cliente Dia 1 | fila — check-in 5º (último) |
| 09:30 | Rodrigo Silva | Cliente Dia 2 | fila — check-in 4º |
| 10:30 | Ana Paula | Cliente Dia 3 | chamado e concluído |
| 10:30 | Carlos Souza | Cliente Validação Cruzada | confirmado |
| 11:00 | Marcos Lima | Cliente Dia 1 | **NoShow proposital** (nunca chegou) |
| 11:30 | Bruno Alves | Cliente Dia 2 | fila — check-in 3º |
| 12:30 | Rodrigo Silva | Cliente Dia 3 | chamado e concluído |
| 13:00 | Ana Paula | Teste Popup Login | confirmado |
| 14:00 | Carlos Souza | Cliente Validação Cruzada | confirmado |
| 14:30 | Bruno Alves | Cliente Dia 1 | fila — **check-in 1º**, chamado, iniciado, concluído |
| 15:30 | Marcos Lima | Cliente Dia 2 | confirmado |
| 16:00 | Ana Paula | Cliente Dia 3 | confirmado |
| 16:30 | Rodrigo Silva | Cliente Validação Cruzada | confirmado |
| 17:00 | Bruno Alves | Cliente Dia 1 | confirmado (ficou pra trás, atrasado) |
| — | Carlos Souza | Maria Avulsa (walk-in) | injetado no meio do dia |
| — | Bruno Alves | Cliente Demo Três (walk-in) | injetado propositalmente enquanto Bruno estava ocupado |

---

## 3. Teste de fila sob concorrência real — resultado: correto

Fiz check-in de 5 clientes, de 3 profissionais diferentes, **fora da ordem dos horários agendados**, de propósito:

Ordem real de chegada (a que importa): **14:30 (Bruno) → 10:30 (Ana) → 11:30 (Bruno) → 09:30 (Rodrigo) → 09:00 (Bruno)**

A tela de Recepção mostrou a fila de "Aguardando" **exatamente nessa ordem**, misturando os três profissionais na mesma lista, sem nenhum reordenar por horário agendado.

Na Minha Agenda do Bruno Alves — que tinha 3 pessoas esperando ao mesmo tempo — o "Próximo cliente" em destaque foi corretamente o das 14:30 (quem chegou primeiro), com os outros dois (09:00 e 11:30) listados atrás, sem duplicar o destaque. Essa é exatamente a regra de prioridade definida no Bloco 2.16 ("1. Em atendimento, 2. Chamado, 3. Aguardando há mais tempo, 4. Próximo confirmado por horário"), agora comprovada sob carga real com múltiplos candidatos simultâneos — não só em teste isolado com um agendamento por vez.

---

## 4. Bug encontrado — profissional pode ficar com dois atendimentos simultâneos

### O que aconteceu
Bruno Alves tinha um atendimento das 14:30 que só começou de verdade às ~17:53 (atraso real de quase 3h30, gerado naturalmente pela fila acumulada da simulação — não forçado). Enquanto ele estava `InProgress` com esse cliente, criei um walk-in para ele mesmo. **O sistema aceitou** — Bruno Alves ficou com dois agendamentos `InProgress` ao mesmo tempo, algo fisicamente impossível numa barbearia real (um profissional não atende dois clientes simultaneamente).

Evidência direta (consulta à API logo depois):
```
Bruno Alves — agendamentos EM ANDAMENTO simultâneos: 2
 - Cliente Dia 1     scheduledAt: 17:30Z  endsAt: 18:00Z   startedAt: 20:53:40Z
 - Cliente Demo Três scheduledAt: 20:53:57Z endsAt: 21:23:57Z startedAt: 20:53:57Z
```

### Causa raiz
A checagem de conflito (`HasConflictAsync`, `AppointmentRepository.cs:66-75`) compara o horário do novo agendamento/walk-in contra o **horário originalmente agendado** (`ScheduledAt`/`EndsAt`) do atendimento em curso — nunca contra o horário real em que ele está de fato acontecendo:

```csharp
a.ScheduledAt < end && a.EndsAt > start
```

Quando um atendimento começa muito atrasado em relação ao horário marcado — o que só acontece quando existe fila de verdade, como nesta simulação —, a janela "original" (17:30–18:00) já ficou no passado em relação ao "agora" (20:53) usado pelo walk-in. A consulta não encontra sobreposição de horário e conclui, errado, que o profissional está livre — mesmo com o agendamento anterior explicitamente marcado como `InProgress`.

### Alcance do problema
`HasConflictAsync` é a mesma função usada em **todos** os pontos que precisam saber se um profissional está livre — não é exclusivo do walk-in:

| Onde | Arquivo:linha |
|---|---|
| Agendamento público (cliente) | `AppointmentService.cs:137` |
| Walk-in (dono/recepção) | `AppointmentService.cs:307` |
| Walk-in (profissional) | `AppointmentService.cs:372` |
| Troca de profissional | `AppointmentService.cs:414` |
| Reagendamento | `AppointmentService.cs:762` |
| Autoatribuição de profissional | `AppointmentService.cs:951` |

Ou seja: em qualquer um desses fluxos, se um profissional estiver com um atendimento atrasado em andamento, o sistema pode achar que ele está livre e permitir um novo agendamento/reagendamento/troca para ele no mesmo instante real.

### Por que isso não apareceu antes
Cada cenário da validação cruzada da Entrega 3 usava um agendamento por vez, sem fila acumulada de verdade — nenhum atendimento chegou a atrasar o suficiente pra sair da própria janela de horário original. Esse é exatamente o tipo de falha que só aparece sob carga real, e foi o motivo de fazer esta simulação.

### Correção recomendada (não aplicada ainda)
Tratar `Status == InProgress` como bloqueio absoluto de conflito, independente da janela de horário — um profissional com QUALQUER agendamento `InProgress` está ocupado agora, ponto, não importa se a hora marcada original já passou. Na prática, adicionar essa condição em `HasConflictAsync` (ou uma checagem equivalente antes dela) resolve os 6 pontos de uma vez, sem precisar tocar em cada chamada individualmente — mesmo princípio de correção centralizada já usado antes nesta entrega (ex.: `BrtDate`).

---

## 5. Demais pontos testados sob carga — todos corretos

- **Walk-in para profissional livre** (Carlos Souza, sem conflito) — criado normalmente, sem problema.
- **NoShow** (Marcos Lima, agendamento que nunca teve chegada registrada e já passou do horário) — marcado corretamente, sem interferir nos outros 16 agendamentos do dia.
- **Conclusão financeira** — 3 atendimentos concluídos durante a simulação (Bruno, Ana, Rodrigo) refletidos corretamente no faturamento do mês do Dashboard.
- **Escopo por fuso horário (BRT)** — os 17 agendamentos do dia, espalhados de 09h às 17h, todos corretamente reconhecidos como "hoje" pelo Dashboard e pela Recepção, incluindo os que cruzaram a correção de fronteira de dia já aplicada nesta entrega.
- **Multi-tenant/escopo por profissional** — nenhum profissional viu agendamento de outro durante toda a simulação, mesmo com 5 profissionais e 17 agendamentos simultâneos na base.

---

## 6. Conclusão

A arquitetura da fila e da prioridade operacional se provou correta sob concorrência real — esse era o principal risco não coberto pela validação anterior, e passou. O bug encontrado é real, tem causa raiz clara e localizada, afeta 6 pontos do sistema através de uma única função compartilhada, e só aparece no cenário exato que esta simulação foi desenhada para forçar: fila acumulada e atendimento atrasado. Ainda não foi corrigido — aguardando decisão sobre quando aplicar a correção.
