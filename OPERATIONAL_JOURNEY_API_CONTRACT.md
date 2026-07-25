# Jornada Operacional — contrato de API congelado (MVP)

Base: `/api/operational-journeys`. Todos os endpoints exigem autenticação e aceitam somente `Barber` ou `Receptionist` com vínculo ativo na mesma barbearia. `Professional` e `Client` recebem `403 OPERATIONAL_JOURNEY_FORBIDDEN`.

Valores monetários são números JSON decimais em reais, com precisão de até duas casas. O cliente deve exibir duas casas; não envie valores como texto.

## Jornada atual

### `GET /current`

Retorna `200` com `id`, `barberProfileId`, `status` (`Active`), `openedAt`, `openedByUserId`, `openingCashAmount` e `openingNotes` (opcional). Sem payload. Quando não existe jornada ativa, retorna `404 OPERATIONAL_JOURNEY_NOT_FOUND`; o cliente deriva o estado fechado dessa ausência.

### `POST /open`

Payload:

```json
{ "openingCashAmount": 100.00, "openingNotes": "Caixa conferido" }
```

`openingCashAmount` deve ser maior ou igual a zero; `openingNotes` é opcional e tem até 1000 caracteres. Retorna a mesma resposta de `GET /current` com `200`. Erros: `400 INVALID_OPENING_CASH_AMOUNT`, `403 OPERATIONAL_JOURNEY_FORBIDDEN`, `409 OPERATIONAL_JOURNEY_ALREADY_ACTIVE`.

## Resumo e movimentos

### `GET /current/summary`

Retorna `200` com os contadores `totalAppointments`, `completedAppointments`, `cancelledAppointments`, `noShowAppointments`, `walkInAppointments`, `professionalsActive`, `customersServed` e os valores `totalRevenue`, `openingCashAmount`, `totalEntries`, `totalWithdrawals`, `expectedCashAmount`.

`expectedCashAmount = openingCashAmount + totalEntries - totalWithdrawals`. Pagamentos de appointments não fazem parte desse cálculo. Erros: `404 OPERATIONAL_JOURNEY_NOT_FOUND`, `403 OPERATIONAL_JOURNEY_FORBIDDEN`.

### `GET /current/cash-movements`

Retorna `200` com uma lista ordenada por criação, contendo `id`, `operationalJourneyId`, `type` (`ENTRY` ou `WITHDRAWAL`), `amount`, `description`, `createdAt` e `createdByUserId`. Erros: `404 OPERATIONAL_JOURNEY_NOT_FOUND`, `403 OPERATIONAL_JOURNEY_FORBIDDEN`.

### `POST /current/cash-movements`

Payload:

```json
{ "type": "ENTRY", "amount": 50.00, "description": "Reforço de caixa" }
```

`type` aceita somente `ENTRY` e `WITHDRAWAL`; `amount` deve ser maior que zero; `description` é obrigatória e tem até 500 caracteres. Retorna o movimento em `200`. Erros: `400 INVALID_CASH_MOVEMENT`, `403 OPERATIONAL_JOURNEY_FORBIDDEN`, `404 OPERATIONAL_JOURNEY_NOT_FOUND`, `409 OPERATIONAL_JOURNEY_CONCURRENCY_CONFLICT`.

## Fechamento

### `POST /current/close`

Payload:

```json
{
  "countedCashAmount": 130.00,
  "closingNotes": "Conferido no fim do dia",
  "closingJustification": null
}
```

`countedCashAmount` deve ser maior ou igual a zero. `closingNotes` e `closingJustification` são opcionais, até 1000 caracteres. Se `countedCashAmount - expectedCashAmount` for diferente de zero, `closingJustification` se torna obrigatória.

Retorna `200` com `id`, `barberProfileId`, `status` (`Ended`), dados de abertura, `closedAt`, `closedByUserId`, `expectedCashAmount`, `countedCashAmount`, `cashDifference`, `closingNotes` e `closingJustification`.

Erros: `400 INVALID_COUNTED_CASH_AMOUNT`, `400 CASH_DIFFERENCE_JUSTIFICATION_REQUIRED`, `400 INVALID_OPERATIONAL_JOURNEY_CLOSING`, `403 OPERATIONAL_JOURNEY_FORBIDDEN`, `404 OPERATIONAL_JOURNEY_NOT_FOUND`, `409 OPERATIONAL_JOURNEY_ALREADY_ENDED`, `409 OPERATIONAL_JOURNEY_CONCURRENCY_CONFLICT`.

O fechamento é definitivo: não há reabertura e não são aceitos novos movimentos. Não há endpoints de ADJUSTMENT, múltiplos caixas, turnos, relatórios, exportação, métodos de pagamento ou eventos em tempo real no contrato MVP.
