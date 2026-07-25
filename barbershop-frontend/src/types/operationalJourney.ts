export type OperationalJourneyUiStatus = 'CLOSED' | 'ACTIVE' | 'ENDED';
export type OperationalCashMovementType = 'ENTRY' | 'WITHDRAWAL';

export interface OperationalJourney {
    id: string;
    barberProfileId: string;
    status: 'Active';
    openedAt: string;
    openedByUserId: string;
    openingCashAmount: number;
    openingNotes: string | null;
}

export interface ClosedOperationalJourney {
    id: string;
    barberProfileId: string;
    status: 'Ended';
    openedAt: string;
    openedByUserId: string;
    openingCashAmount: number;
    closedAt: string;
    closedByUserId: string;
    expectedCashAmount: number;
    countedCashAmount: number;
    cashDifference: number;
    closingNotes: string | null;
    closingJustification: string | null;
}

export interface OperationalJourneySummary {
    totalAppointments: number;
    completedAppointments: number;
    cancelledAppointments: number;
    noShowAppointments: number;
    walkInAppointments: number;
    totalRevenue: number;
    professionalsActive: number;
    customersServed: number;
    openingCashAmount: number;
    totalEntries: number;
    totalWithdrawals: number;
    expectedCashAmount: number;
}

export interface OperationalCashMovement {
    id: string;
    operationalJourneyId: string;
    type: OperationalCashMovementType;
    amount: number;
    description: string;
    createdAt: string;
    createdByUserId: string;
}

export interface OpenOperationalJourneyInput {
    openingCashAmount: number;
    openingNotes?: string;
}

export interface CloseOperationalJourneyInput {
    countedCashAmount: number;
    closingNotes?: string;
    closingJustification?: string;
}

export interface CreateOperationalCashMovementInput {
    type: OperationalCashMovementType;
    amount: number;
    description: string;
}
