import type {
    OperationalCustomer,
    OperationalProfessional,
    OperationalService,
    OperationalAppointment,
    OperationalQueueItem,
    OperationalAttendance,
    OperationalAlert,
    OperationalDaySummary
} from '@/types/operational-domain';

// --- MOCK ENTITIES ---

const customers: Record<string, OperationalCustomer> = {
    'c1': { id: 'c1', name: 'João Silva', phone: '11999999999', isVip: true, totalVisits: 15 },
    'c2': { id: 'c2', name: 'Pedro Santos', phone: '11988888888', isVip: false, totalVisits: 2 },
    'c3': { id: 'c3', name: 'Lucas Oliveira', phone: '11977777777', isVip: false, totalVisits: 5 },
    'c4': { id: 'c4', name: 'Marcos Costa', phone: '11966666666', isVip: true, totalVisits: 22 },
    'c5': { id: 'c5', name: 'Felipe Almeida', phone: '11955555555', isVip: false, totalVisits: 1 },
    'c6': { id: 'c6', name: 'Rafael Souza', phone: '11944444444', isVip: false, totalVisits: 8 },
    'c7': { id: 'c7', name: 'Bruno Lima', phone: '11933333333', isVip: true, totalVisits: 12 },
};

const services: Record<string, OperationalService> = {
    's1': { id: 's1', name: 'Corte Social', durationMinutes: 30, price: 50 },
    's2': { id: 's2', name: 'Barba Terapia', durationMinutes: 45, price: 40 },
    's3': { id: 's3', name: 'Corte + Barba', durationMinutes: 60, price: 80 },
    's4': { id: 's4', name: 'Degradê Navalhado', durationMinutes: 40, price: 60 },
};

const professionals: OperationalProfessional[] = [
    {
        id: 'p1',
        name: 'Carlos M.',
        status: 'OCUPADO',
        currentCustomerId: 'c1',
        nextCustomerId: 'c2',
        estimatedFreeTime: '15:30',
        dayOccupationPercentage: 80,
        accumulatedDelayMinutes: 5,
    },
    {
        id: 'p2',
        name: 'Roberto F.',
        status: 'LIVRE',
        currentCustomerId: undefined,
        nextCustomerId: undefined,
        estimatedFreeTime: undefined,
        dayOccupationPercentage: 40,
        accumulatedDelayMinutes: 0,
    },
    {
        id: 'p3',
        name: 'Thiago N.',
        status: 'PAUSA',
        currentCustomerId: undefined,
        nextCustomerId: 'c4',
        estimatedFreeTime: '16:00',
        dayOccupationPercentage: 60,
        accumulatedDelayMinutes: 0,
    },
    {
        id: 'p4',
        name: 'André S.',
        status: 'OCUPADO',
        currentCustomerId: 'c5',
        nextCustomerId: undefined,
        estimatedFreeTime: '15:15',
        dayOccupationPercentage: 95,
        accumulatedDelayMinutes: 20, // Atrasado
    }
];

export const mockProfessionals = professionals;

// --- MOCK DATA ---

export const mockDaySummary: OperationalDaySummary = {
    completed: 12,
    waiting: 3,
    inProgress: 2,
    upcoming: 8,
    avgWaitingTimeMinutes: 14,
    dailyRevenue: 980.00,
};

export const mockLiveOperations: OperationalAttendance[] = [
    {
        id: 'att1',
        professionalId: 'p1',
        professional: professionals.find(p => p.id === 'p1')!,
        customerId: 'c1',
        customer: customers['c1'],
        serviceId: 's3',
        service: services['s3'],
        startTime: '14:30',
        elapsedMinutes: 45,
        estimatedTotalMinutes: 60,
        status: 'EM_ANDAMENTO',
        delayIndicator: 'ON_TIME',
        nextAction: 'Finalizar',
    },
    {
        id: 'att2',
        professionalId: 'p4',
        professional: professionals.find(p => p.id === 'p4')!,
        customerId: 'c5',
        customer: customers['c5'],
        serviceId: 's1',
        service: services['s1'],
        startTime: '14:15', // Should have ended at 14:45, it's delayed
        elapsedMinutes: 50,
        estimatedTotalMinutes: 30,
        status: 'EM_ANDAMENTO',
        delayIndicator: 'CRITICAL',
        nextAction: 'Finalizar',
    }
];

export const mockWaitingQueue: OperationalQueueItem[] = [
    {
        id: 'q1',
        position: 1,
        customerId: 'c2',
        customer: customers['c2'],
        origin: 'AGENDADO',
        serviceId: 's1',
        service: services['s1'],
        arrivalTime: '14:50',
        waitingTimeMinutes: 10,
        preferredProfessionalId: 'p1',
        isPriority: false,
        status: 'AGUARDANDO',
    },
    {
        id: 'q2',
        position: 2,
        customerId: 'c6',
        customer: customers['c6'],
        origin: 'BALCAO',
        serviceId: 's2',
        service: services['s2'],
        arrivalTime: '14:55',
        waitingTimeMinutes: 5,
        isPriority: false,
        status: 'AGUARDANDO',
    },
    {
        id: 'q3',
        position: 3,
        customerId: 'c7',
        customer: customers['c7'],
        origin: 'AGENDADO',
        serviceId: 's4',
        service: services['s4'],
        arrivalTime: '14:20', // Long wait time
        waitingTimeMinutes: 40,
        preferredProfessionalId: 'p3',
        isPriority: true,
        status: 'AGUARDANDO',
    }
];

export const mockDailyAgenda: OperationalAppointment[] = [
    {
        id: 'a1',
        time: '14:30',
        customerId: 'c1',
        customer: customers['c1'],
        serviceId: 's3',
        service: services['s3'],
        professionalId: 'p1',
        professionalName: 'Carlos M.',
        status: 'EM_ATENDIMENTO',
        delayMinutes: 0,
        hasConflict: false,
    },
    {
        id: 'a2',
        time: '15:00',
        customerId: 'c2',
        customer: customers['c2'],
        serviceId: 's1',
        service: services['s1'],
        professionalId: 'p1',
        professionalName: 'Carlos M.',
        status: 'CHEGOU',
        delayMinutes: 0,
        hasConflict: false,
    },
    {
        id: 'a3',
        time: '15:30',
        customerId: 'c4',
        customer: customers['c4'],
        serviceId: 's3',
        service: services['s3'],
        professionalId: 'p3',
        professionalName: 'Thiago N.',
        status: 'CONFIRMADO',
        delayMinutes: 0,
        hasConflict: false,
    },
    {
        id: 'a4',
        time: '14:30',
        customerId: 'c7',
        customer: customers['c7'],
        serviceId: 's4',
        service: services['s4'],
        professionalId: 'p3',
        professionalName: 'Thiago N.',
        status: 'CHEGOU',
        delayMinutes: 30, // Thiago está em pausa e o cliente aguardando 40 min
        hasConflict: true,
    },
    {
        id: 'a5',
        time: '14:15',
        customerId: 'c5',
        customer: customers['c5'],
        serviceId: 's1',
        service: services['s1'],
        professionalId: 'p4',
        professionalName: 'André S.',
        status: 'EM_ATENDIMENTO',
        delayMinutes: 20,
        hasConflict: true,
    }
];

export const mockAlerts: OperationalAlert[] = [
    {
        id: 'al1',
        severity: 'CRITICAL',
        title: 'Espera acima do limite',
        description: 'Bruno Lima aguardando há 40 minutos para Thiago N.',
        time: '15:00',
        suggestedAction: 'Atribuir a Roberto F. (Livre)'
    },
    {
        id: 'al2',
        severity: 'WARNING',
        title: 'Atendimento estourou tempo',
        description: 'André S. excedeu 20 min no Corte Social de Felipe.',
        time: '14:45',
        suggestedAction: 'Notificar profissional'
    }
];

// --- API METHODS ---

export const getOperationalSummary = async () => mockDaySummary;
export const getLiveOperations = async () => mockLiveOperations;
export const getWaitingQueue = async () => mockWaitingQueue;
export const getDailyAgenda = async () => mockDailyAgenda;
export const getProfessionals = async () => mockProfessionals;
export const getAlerts = async () => mockAlerts;