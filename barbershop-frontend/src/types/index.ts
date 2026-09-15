export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  profilePhotoUrl?: string;
  userType: 'Client' | 'Barber' | 'Admin' | 'Professional' | 'Receptionist';
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface BarberSummary {
  id: string;
  shopName: string;
  barberName: string;
  city?: string;
  neighborhood?: string;
  bannerUrl?: string;
  profilePhotoUrl?: string;
  averageRating: number;
  totalReviews: number;
  minPrice?: number;
  specialties?: string;
  distance?: number;
  isVerified?: boolean;
  latitude?: number;
  longitude?: number;
}

export interface BarberProfile {
  id: string;
  userId: string;
  shopName: string;
  barberName: string;
  whatsApp: string;
  description?: string;
  specialties?: string;
  address?: string;
  city?: string;
  neighborhood?: string;
  state?: string;
  latitude?: number;
  longitude?: number;
  bannerUrl?: string;
  logoUrl?: string;
  profilePhotoUrl?: string;
  averageRating: number;
  totalReviews: number;
  isVerified: boolean;
  accentColor?: string;
  catalogStyle?: string;
  fidelixUrl?: string;
  monthlyGoal?: number;
  services: Service[];
  photos: BarberPhoto[];
}

export interface Service {
  id: string;
  name: string;
  description?: string;
  price: number;
  durationMinutes: number;
  imageUrl?: string;
  category?: string;
}

export interface BarberPhoto {
  id: string;
  url: string;
  description?: string;
  isPortfolio: boolean;
}

export interface Appointment {
  id: string;
  clientProfileId: string;
  clientName: string;
  clientPhone?: string;
  clientPhotoUrl?: string;
  barberProfileId: string;
  barberName: string;
  shopName: string;
  serviceId: string;
  serviceName: string;
  servicePrice: number;
  serviceDuration: number;
  serviceImageUrl?: string;
  scheduledAt: string;
  endsAt: string;
  status: 'Pending' | 'Confirmed' | 'InProgress' | 'Completed' | 'Cancelled' | 'NoShow';
  notes?: string;
  cancellationReason?: string;
  hasReview: boolean;
  isPaid: boolean;
  paidAt?: string;
  upsellsTotal?: number;
  upsellItems?: { id: string; itemType: string; name: string; originalPrice: number; discountPercent: number; finalPrice: number; productId?: string; serviceId?: string; quantity: number; isPdvSale: boolean }[];
  startedAt?: string;
  completedAt?: string;
  professionalId?: string;
  professionalName?: string;
  professionalCommissionPercentSnapshot?: number;
  shopAmount?: number;
  professionalAmount?: number;
  paymentReceivedBy?: 'Shop' | 'Professional' | 'App';
  // Entrega 3, Bloco 2.8 — derivado no backend a partir de arrivedAt/calledAt, nunca um Status
  // próprio. null quando não se aplica (ex.: Pending, InProgress, Completed).
  arrivedAt?: string;
  calledAt?: string;
  operationalStage?: 'AwaitingArrival' | 'Waiting' | 'Called' | null;
}

export interface TimeSlot {
  dateTime: string;
  isAvailable: boolean;
}

// Bloco "seletor de cliente existente" no walk-in/agendamento pelo balcão.
export interface BookingClient {
  clientProfileId: string;
  name: string;
  phone: string | null;
  lastVisit: string;
}

export interface Post {
  id: string;
  barberProfileId: string;
  barberName: string;
  shopName: string;
  profilePhotoUrl?: string;
  caption?: string;
  photoUrls: string[];
  likesCount: number;
  commentsCount: number;
  isLikedByCurrentUser: boolean;
  createdAt: string;
}

export interface Review {
  id: string;
  appointmentId: string;
  clientName: string;
  clientPhotoUrl?: string;
  rating: number;
  comment?: string;
  createdAt: string;
}

export interface Availability {
  id: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  slotIntervalMinutes: number;
  isWorking: boolean;
}

// Entrega 3, Bloco 1 — formato novo (múltiplos períodos por dia), usado pela grade geral da
// barbearia, pela grade individual do profissional e pelo onboarding.
export interface AvailabilityPeriod {
  startTime: string; // "HH:mm"
  endTime: string;   // "HH:mm"
}

export type AvailabilitySource = 'General' | 'Inherited' | 'Custom';

export interface AvailabilityDay {
  dayOfWeek: string;
  source: AvailabilitySource;
  isWorking: boolean;
  slotIntervalMinutes: number;
  periods: AvailabilityPeriod[];
}

export interface SetAvailabilityDay {
  dayOfWeek: string;
  isWorking: boolean;
  slotIntervalMinutes: number;
  periods: AvailabilityPeriod[];
}

// Entrega 3, Bloco 1.5/1.6 — folga de um dia (dateFrom === dateTo) e férias por intervalo
// (dateTo > dateFrom) usam o mesmo formato. professionalId nulo = fechamento da barbearia inteira.
export interface DayOff {
  id: string;
  professionalId: string | null;
  dateFrom: string;
  dateTo: string;
  reason: string | null;
}

export interface CreateDayOff {
  dateFrom: string;
  dateTo?: string | null;
  reason?: string | null;
}

// Entrega 3, Bloco 1.7 — bloqueio de um intervalo específico do dia (reunião, manutenção etc.),
// não um agendamento fake.
export interface ScheduleBlock {
  id: string;
  professionalId: string | null;
  startAt: string;
  endAt: string;
  reason: string | null;
}

export interface CreateScheduleBlock {
  startAt: string;
  endAt: string;
  reason?: string | null;
}

export interface Dashboard {
  todayAppointments: number;
  pendingAppointments: number;
  totalClientsThisMonth: number;
  revenueThisMonth: number;
  averageRating: number;
  todaySchedule: Appointment[];
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  actionUrl?: string;
  createdAt: string;
}