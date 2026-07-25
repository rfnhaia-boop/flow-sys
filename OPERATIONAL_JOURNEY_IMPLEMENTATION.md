# Jornada Operacional — implementação congelada para MVP

## Estados e acesso

Uma jornada pertence a uma barbearia e começa em `Active`. Somente o dono da barbearia (`Barber`) ou uma recepcionista com vínculo ativo podem consultar e operar a jornada daquela mesma barbearia. Profissionais e clientes não têm acesso. Não há reabertura: ao fechar, o estado passa definitivamente para `Ended`.

`GET /api/operational-journeys/current` devolve a jornada ativa; quando não há uma, retorna `404 OPERATIONAL_JOURNEY_NOT_FOUND`. O consumidor pode derivar o estado fechado pela ausência de uma jornada ativa.

## Endpoints

- `POST /api/operational-journeys/open` — recebe `openingCashAmount` e `openingNotes`.
- `GET /api/operational-journeys/current/summary` — resumo da jornada ativa.
- `GET /api/operational-journeys/current/cash-movements` — movimentos da jornada ativa.
- `POST /api/operational-journeys/current/cash-movements` — recebe `type` (`ENTRY` ou `WITHDRAWAL`), `amount` e `description`.
- `POST /api/operational-journeys/current/close` — recebe `countedCashAmount`, `closingNotes` e `closingJustification`.

O fechamento calcula o valor oficial exclusivamente como `openingCashAmount + entradas - retiradas`. Pagamentos de atendimentos não participam deste cálculo. A diferença é `countedCashAmount - expectedCashAmount`. Se ela não for zero, `closingJustification` é obrigatória; a API responde `400 CASH_DIFFERENCE_JUSTIFICATION_REQUIRED` quando ausente. Valor contado negativo retorna `400 INVALID_COUNTED_CASH_AMOUNT`.

Após o fechamento são gravados status, data e usuário de fechamento, caixa esperado, contado, diferença, observações e justificativa. A operação é transacional. Uma tentativa posterior retorna `409 OPERATIONAL_JOURNEY_ALREADY_ENDED`; conflitos transacionais retornam `409 OPERATIONAL_JOURNEY_CONCURRENCY_CONFLICT`. Não há alteração, novo movimento ou reabertura de uma jornada encerrada.

## Arquitetura e garantias

As regras ficam no domínio; handlers coordenam autorização, validação e transações; o controller apenas converte o resultado em HTTP. O índice parcial PostgreSQL garante uma única jornada `Active` por barbearia. Os movimentos são consultados ordenadamente e o fechamento persiste os valores finais como trilha de auditoria.

O lançamento de movimentos agora é transacional junto com a leitura da jornada ativa. Em concorrência com o encerramento, a operação conflituosa é desfeita e retorna `409 OPERATIONAL_JOURNEY_CONCURRENCY_CONFLICT`; não deve persistir movimento após o fechamento.

## Integração e pendências reais

A Central Operacional não está presente no frontend acessível neste repositório: a busca não encontrou `OperationLifecycleOverlay`, `EndOperationModal`, `useOperationalJourney`, `useOperationalState`, serviços/mocks de jornada ou o texto “Central Operacional”. Portanto, nenhuma tela, mock ou arquitetura paralela foi criada.

Ainda é necessário validar os cenários concorrentes contra PostgreSQL/Docker real no ambiente de integração. O contrato definitivo está em `OPERATIONAL_JOURNEY_API_CONTRACT.md`. Para o MVP, ficam congelados entidades, migration, endpoints, DTOs, enums, permissões, cálculos e códigos de erro. ADJUSTMENT, múltiplos caixas, turnos, histórico avançado, relatórios, exportações, métodos de pagamento e WebSocket permanecem backlog futuro.
