export type OperationalAppointmentStatus =
    | 'AGENDADO'
    | 'CONFIRMADO'
    | 'CHAMADO'
    | 'CHEGOU'
    | 'EM_ATENDIMENTO'
    | 'FINALIZADO'
    | 'CANCELADO'
    | 'AUSENTE';

export type QueueItemStatus =
    | 'AGUARDANDO'
    | 'CHAMADO'
    | 'EM_ATENDIMENTO'
    | 'FINALIZADO'
    | 'CANCELADO';

export type AttendanceStatus =
    | 'EM_ANDAMENTO'
    | 'PAUSADO'
    | 'FINALIZADO';

export type ProfessionalStatus =
    | 'LIVRE'
    | 'OCUPADO'
    | 'PAUSA'
    | 'AUSENTE';

export type PaymentStatus =
    | 'PENDENTE'
    | 'PAGO'
    | 'PARCIAL';

export type AlertSeverity =
    | 'INFO'
    | 'WARNING'
    | 'CRITICAL';

export type QueueOrigin = 'AGENDADO' | 'BALCAO';

export interface OperationalCustomer {
    id: string;
    name: string;
    phone?: string;
    isVip?: boolean;
    totalVisits?: number;
}

export interface OperationalProfessional {
    id: string;
    name: string;
    avatar?: string;
    status: ProfessionalStatus;
    currentCustomerId?: string;
    nextCustomerId?: string;
    estimatedFreeTime?: string; // HH:mm
    dayOccupationPercentage: number;
    accumulatedDelayMinutes: number;
}

export interface OperationalService {
    id: string;
    name: string;
    durationMinutes: number;
    price: number;
}

export interface OperationalAppointment {
    id: string;
    time: string; // HH:mm
    customerId: string;
    customer: OperationalCustomer;
    serviceId: string;
    service: OperationalService;
    professionalId: string;
    professionalName: string;
    status: OperationalAppointmentStatus;
    delayMinutes: number;
    hasConflict: boolean;
}

export interface OperationalQueueItem {
    id: string;
    position: number;
    customerId: string;
    customer: OperationalCustomer;
    origin: QueueOrigin;
    serviceId: string;
    service: OperationalService;
    arrivalTime: string; // ISO String or HH:mm
    waitingTimeMinutes: number;
    preferredProfessionalId?: string;
    isPriority: boolean;
    status: QueueItemStatus;
}

export interface OperationalAttendance {
    id: string;
    professionalId: string;
    professional: OperationalProfessional;
    customerId: string;
    customer: OperationalCustomer;
    serviceId: string;
    service: OperationalService;
    startTime: string; // HH:mm
    elapsedMinutes: number;
    estimatedTotalMinutes: number;
    status: AttendanceStatus;
    delayIndicator: 'ON_TIME' | 'DELAYED' | 'CRITICAL';
    nextAction: string;
}

export interface OperationalAlert {
    id: string;
    severity: AlertSeverity;
    title: string;
    description: string;
    time: string; // HH:mm
    suggestedAction: string;
}

export interface OperationalDaySummary {
    completed: number;
    waiting: number;
    inProgress: number;
    upcoming: number;
    avgWaitingTimeMinutes: number;
    dailyRevenue: number;
}
