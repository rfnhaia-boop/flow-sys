export type OperationalCashMovementType = 'ENTRY' | 'WITHDRAWAL';

export interface OperationalJourney {
  id: string;
  barberProfileId: string;
  status: 'Active';
  openedAt: string;
  openingCashAmount: number;
  openingNotes: string | null;
}

export interface ClosedOperationalJourney {
  id: string;
  status: 'Ended';
  closedAt: string;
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
  type: OperationalCashMovementType;
  amount: number;
  description: string;
  createdAt: string;
}
