export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  profilePhotoUrl?: string;
  userType: 'Client' | 'Barber' | 'Admin';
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
  profilePhotoUrl?: string;
  averageRating: number;
  totalReviews: number;
  isVerified: boolean;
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
  barberProfileId: string;
  barberName: string;
  shopName: string;
  serviceId: string;
  serviceName: string;
  servicePrice: number;
  serviceDuration: number;
  scheduledAt: string;
  endsAt: string;
  status: 'Pending' | 'Confirmed' | 'InProgress' | 'Completed' | 'Cancelled' | 'NoShow';
  notes?: string;
  cancellationReason?: string;
  hasReview: boolean;
  isPaid: boolean;
  paidAt?: string;
}

export interface TimeSlot {
  dateTime: string;
  isAvailable: boolean;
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
