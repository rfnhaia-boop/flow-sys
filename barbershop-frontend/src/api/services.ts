import { api } from './client';
import type { AuthResponse, BarberProfile, BarberPhoto, BarberSummary, Appointment, Post, Review, TimeSlot, Dashboard, AvailabilityDay, SetAvailabilityDay, DayOff, CreateDayOff, ScheduleBlock, CreateScheduleBlock } from '../types';

// Disponibilidade (Entrega 3, Bloco 1) — grade geral da barbearia e individual por profissional,
// mesmo formato pros dois (múltiplos períodos por dia).
export const availabilityApi = {
  getGeneral: () => api.get<AvailabilityDay[]>('/availability').then(r => r.data),
  setGeneral: (days: SetAvailabilityDay[]) => api.put('/availability', days),
  getProfessional: (professionalId: string) => api.get<AvailabilityDay[]>(`/professionals/${professionalId}/availability`).then(r => r.data),
  setProfessional: (professionalId: string, days: SetAvailabilityDay[]) => api.put(`/professionals/${professionalId}/availability`, days),
  deleteProfessionalOverrides: (professionalId: string) => api.delete(`/professionals/${professionalId}/availability`),
};

// Folga/férias (Entrega 3, Bloco 1.5/1.6) — mesma entidade DayOff pros dois casos.
export const dayOffApi = {
  getGeneral: () => api.get<DayOff[]>('/dayoffs').then(r => r.data),
  createGeneral: (dto: CreateDayOff) => api.post<DayOff>('/dayoffs', dto).then(r => r.data),
  getProfessional: (professionalId: string) => api.get<DayOff[]>(`/dayoffs/professional/${professionalId}`).then(r => r.data),
  createProfessional: (professionalId: string, dto: CreateDayOff) => api.post<DayOff>(`/dayoffs/professional/${professionalId}`, dto).then(r => r.data),
  delete: (id: string) => api.delete(`/dayoffs/${id}`),
};

// Bloqueio de intervalo específico (Entrega 3, Bloco 1.7) — reunião, manutenção etc.
export const scheduleBlockApi = {
  getGeneral: () => api.get<ScheduleBlock[]>('/scheduleblocks').then(r => r.data),
  createGeneral: (dto: CreateScheduleBlock) => api.post<ScheduleBlock>('/scheduleblocks', dto).then(r => r.data),
  getProfessional: (professionalId: string) => api.get<ScheduleBlock[]>(`/scheduleblocks/professional/${professionalId}`).then(r => r.data),
  createProfessional: (professionalId: string, dto: CreateScheduleBlock) => api.post<ScheduleBlock>(`/scheduleblocks/professional/${professionalId}`, dto).then(r => r.data),
  delete: (id: string) => api.delete(`/scheduleblocks/${id}`),
};

// Auth
export const authApi = {
  registerClient: (data: { name: string; email: string; password: string; phone: string }) =>
    api.post<AuthResponse>('/auth/register/client', data).then(r => r.data),
  registerBarber: (data: object) =>
    api.post<AuthResponse>('/auth/register/barber', data).then(r => r.data),
  login: (data: { email: string; password: string }) =>
    api.post<AuthResponse>('/auth/login', data).then(r => r.data),
  googleLogin: (credential: string) =>
    api.post<AuthResponse>('/auth/google', { credential }).then(r => r.data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me').then(r => r.data),
};

// Barbers
export const barbersApi = {
  search: (params?: { q?: string; minRating?: number; page?: number; pageSize?: number; lat?: number; lng?: number }) =>
    api.get<BarberSummary[]>('/barbers', { params }).then(r => r.data),
  getById: (id: string) => api.get<BarberProfile>(`/barbers/${id}`).then(r => r.data),
  updateProfile: (data: object) => api.put('/barbers/profile', data),
  setGoal: (amount: number) => api.put('/barbers/goal', { amount }).then(() => undefined),
  getAvailability: (id: string) => api.get(`/barbers/${id}/availability`).then(r => r.data),
  getServices: (id: string) => api.get(`/barbers/${id}/services`).then(r => r.data),
  getReviews: (id: string) => api.get<Review[]>(`/barbers/${id}/reviews`).then(r => r.data),
  getWhatsAppLink: (id: string, message?: string) =>
    api.get<{ link: string }>(`/barbers/${id}/whatsapp`, { params: { message } }).then(r => r.data),
  uploadBanner: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<{ url: string }>('/barbers/banner', form, { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data);
  },
  uploadLogo: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<{ url: string }>('/barbers/logo', form, { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data);
  },
  uploadPhoto: (file: File, description?: string) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<BarberPhoto>('/barbers/photos', form, {
      params: { description },
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data);
  },
  deletePhoto: (photoId: string) => api.delete(`/barbers/photos/${photoId}`),
  getOnboardingStatus: () => api.get<{ completed: boolean; isSoloOperation: boolean }>('/barbers/onboarding-status').then(r => r.data),
  completeOnboarding: (isSoloOperation: boolean) =>
    api.post<{ completed: boolean; isSoloOperation: boolean }>('/barbers/onboarding/complete', { isSoloOperation }).then(r => r.data),
};

// Services
export const servicesApi = {
  create: (data: { name: string; description?: string; price: number; durationMinutes: number; category: string }) =>
    api.post('/services', data).then(r => r.data),
  update: (id: string, data: object) => api.put(`/services/${id}`, data),
  delete: (id: string) => api.delete(`/services/${id}`),
  uploadPhoto: (id: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<{ imageUrl: string }>(`/services/${id}/photo`, form, { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data);
  },
};

// Appointments
export const appointmentsApi = {
  create: (data: { barberProfileId: string; serviceId: string; scheduledAt: string; notes?: string; upsellIds?: string[]; professionalId?: string; userCouponId?: string; loyaltySubscriptionId?: string }) =>
    api.post<Appointment>('/appointments', data).then(r => r.data),
  getMine: () => api.get<Appointment[]>('/appointments/my').then(r => r.data),
  getBarber: (date?: string) =>
    api.get<Appointment[]>('/appointments/barber', { params: { date } }).then(r => r.data),
  getPending: () => api.get<Appointment[]>('/appointments/barber/pending').then(r => r.data),
  getSlots: (barberProfileId: string, serviceId: string, date: string, professionalId?: string) =>
    api.get<TimeSlot[]>('/appointments/slots', { params: { barberProfileId, serviceId, date, professionalId } }).then(r => r.data),
  createWalkIn: (data: { clientName: string; clientPhone?: string; serviceId: string; notes?: string; professionalId?: string }) =>
    api.post<Appointment>('/appointments/walkin', data).then(r => r.data),
  createScheduledForClient: (data: { clientName: string; clientPhone?: string; serviceId: string; scheduledAt: string; notes?: string; professionalId?: string }) =>
    api.post<Appointment>('/appointments/scheduled', data).then(r => r.data),
  assignProfessional: (id: string, professionalId: string | null) =>
    api.put<Appointment>(`/appointments/${id}/professional`, { professionalId }).then(r => r.data),
  confirm: (id: string) => api.put<Appointment>(`/appointments/${id}/confirm`).then(r => r.data),
  start: (id: string) => api.put<Appointment>(`/appointments/${id}/start`).then(r => r.data),
  sellProduct: (id: string, productId: string) => api.post<Appointment>(`/appointments/${id}/sell`, { productId }).then(r => r.data),
  removeSaleItem: (id: string, itemId: string) => api.delete<Appointment>(`/appointments/${id}/sell/${itemId}`).then(r => r.data),
  complete: (id: string) => api.put<Appointment>(`/appointments/${id}/complete`).then(r => r.data),
  cancel: (id: string, reason?: string) => api.put(`/appointments/${id}/cancel`, { reason }),
  reschedule: (id: string, newScheduledAt: string) =>
    api.put<Appointment>(`/appointments/${id}/reschedule`, { newScheduledAt }).then(r => r.data),
  markPaid: (id: string) => api.put<Appointment>(`/appointments/${id}/pay`).then(r => r.data),
  getProfessionalAgenda: (date?: string) =>
    api.get<Appointment[]>('/appointments/professional/me', { params: { date } }).then(r => r.data),
  professionalConfirm: (id: string) => api.put<Appointment>(`/appointments/${id}/professional-confirm`).then(r => r.data),
  professionalStart: (id: string) => api.put<Appointment>(`/appointments/${id}/professional-start`).then(r => r.data),
  professionalComplete: (id: string, paymentReceivedBy: 'Shop' | 'Professional' | 'App') =>
    api.put<Appointment>(`/appointments/${id}/professional-complete`, { paymentReceivedBy }).then(r => r.data),
  professionalSellProduct: (id: string, productId: string) => api.post<Appointment>(`/appointments/${id}/professional-sell`, { productId }).then(r => r.data),
  professionalSellService: (id: string, serviceId: string) => api.post<Appointment>(`/appointments/${id}/professional-sell-service`, { serviceId }).then(r => r.data),
  professionalRemoveSaleItem: (id: string, itemId: string) => api.delete<Appointment>(`/appointments/${id}/professional-sell/${itemId}`).then(r => r.data),
  professionalCreateWalkIn: (data: { clientName: string; clientPhone?: string; serviceId: string; notes?: string }) =>
    api.post<Appointment>('/appointments/professional-walkin', data).then(r => r.data),
  professionalCreateScheduled: (data: { clientName: string; clientPhone?: string; serviceId: string; scheduledAt: string; notes?: string }) =>
    api.post<Appointment>('/appointments/professional-scheduled', data).then(r => r.data),
  // Entrega 3, Bloco 2.16 — endpoints já existiam no backend, faltava conectar no front.
  professionalCheckIn: (id: string) => api.put<Appointment>(`/appointments/${id}/professional-checkin`).then(r => r.data),
  professionalCall: (id: string) => api.put<Appointment>(`/appointments/${id}/professional-call`).then(r => r.data),
  professionalNoShow: (id: string) => api.put<Appointment>(`/appointments/${id}/professional-noshow`).then(r => r.data),

  // Entrega 3, Bloco 2.9-2.15 — operação do dia (dono ou recepção com vínculo ativo; o backend
  // resolve o vínculo, o front só chama o mesmo endpoint pros dois papéis).
  checkIn: (id: string) => api.put<Appointment>(`/appointments/${id}/checkin`).then(r => r.data),
  call: (id: string) => api.put<Appointment>(`/appointments/${id}/call`).then(r => r.data),
  noShow: (id: string) => api.put<Appointment>(`/appointments/${id}/noshow`).then(r => r.data),
  getQueue: (date?: string) => api.get<Appointment[]>('/appointments/queue', { params: { date } }).then(r => r.data),
};

// Users
export const usersApi = {
  uploadProfilePhoto: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<{ url: string }>('/users/profile-photo', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data);
  },
  uploadBarberPhoto: (file: File, description?: string) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<{ id: string; url: string; description?: string }>('/barbers/photos', form, {
      params: { description },
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data);
  },
  deleteBarberPhoto: (id: string) => api.delete(`/barbers/photos/${id}`),
};

// Posts
export const postsApi = {
  getFeed: (page = 1) => api.get<Post[]>('/posts/feed', { params: { page } }).then(r => r.data),
  getBarberPosts: (barberProfileId: string, page = 1) =>
    api.get<Post[]>(`/posts/barber/${barberProfileId}`, { params: { page } }).then(r => r.data),
  create: (data: { caption?: string }) => api.post<Post>('/posts', data).then(r => r.data),
  toggleLike: (id: string) => api.post(`/posts/${id}/like`).then(r => r.data),
  addComment: (id: string, content: string) =>
    api.post(`/posts/${id}/comments`, { content }).then(r => r.data),
  getComments: (id: string) => api.get(`/posts/${id}/comments`).then(r => r.data),
};

// Coupons
export const couponsApi = {
  getActive: () => api.get<CouponItem[]>('/coupons').then(r => r.data),
  getMyCoupons: () => api.get<UserCouponItem[]>('/coupons/my-coupons').then(r => r.data),
  create: (data: CreateCouponInput) => api.post('/coupons', data).then(r => r.data),
  redeem: (couponId: string) => api.post<RedeemCouponResponse>(`/coupons/${couponId}/redeem`).then(r => r.data),
  generateRandom: () => api.post<RedeemCouponResponse>('/coupons/generate').then(r => r.data),
  grant: (couponId: string, clientUserId: string) =>
    api.post<RedeemCouponResponse>(`/coupons/${couponId}/grant`, { clientUserId }).then(r => r.data),
};

export interface CreateCouponInput {
  title: string;
  description: string;
  rulesText: string;
  discountType: 0 | 1 | 2 | 3;
  discountValue: number;
  codePrefix: string;
  colorTheme: string;
  totalLimit: number | null;
  targetServiceId?: string | null;
}

export interface CouponItem {
  id: string;
  title: string;
  description: string;
  rulesText: string;
  discountType: 0 | 1 | 2 | 3; // Percentage, FixedValue, FreeService, Custom
  discountValue: number;
  codePrefix: string;
  colorTheme: string;
  targetBarberId?: string;
  targetBarberName?: string;
  targetServiceId?: string;
  targetServiceName?: string;
  isActive: boolean;
  totalLimit?: number;
}

// Programa de Fidelidade — planos de mensalidade com N cortes/mês (ou ilimitado), separado do Fidelix.
export const loyaltyApi = {
  getPublicPlans: (barberProfileId: string) => api.get<LoyaltyPlan[]>(`/loyaltyplans/barber/${barberProfileId}`).then(r => r.data),
  getMyPlans: () => api.get<LoyaltyPlan[]>('/loyaltyplans/my').then(r => r.data),
  createPlan: (data: UpsertLoyaltyPlanInput) => api.post<LoyaltyPlan>('/loyaltyplans', data).then(r => r.data),
  updatePlan: (id: string, data: UpsertLoyaltyPlanInput) => api.put<LoyaltyPlan>(`/loyaltyplans/${id}`, data).then(r => r.data),
  subscribe: (planId: string) => api.post<{ id: string; status: string }>(`/loyaltyplans/${planId}/subscribe`).then(r => r.data),
  getMySubscriptions: () => api.get<LoyaltySubscription[]>('/loyaltyplans/subscriptions/my').then(r => r.data),
  getBarberSubscriptions: () => api.get<LoyaltySubscription[]>('/loyaltyplans/subscriptions/barber').then(r => r.data),
  confirmPayment: (id: string) => api.put<{ id: string; status: string }>(`/loyaltyplans/subscriptions/${id}/confirm-payment`).then(r => r.data),
  cancelSubscription: (id: string) => api.put<{ id: string; status: string }>(`/loyaltyplans/subscriptions/${id}/cancel`).then(r => r.data),
  createRecurringBookings: (subscriptionId: string, data: { serviceId: string; professionalId?: string; scheduledAts: string[] }) =>
    api.post<RecurringBookingItemResult[]>(`/loyaltyplans/subscriptions/${subscriptionId}/recurring-bookings`, data).then(r => r.data),
};

export interface RecurringBookingItemResult {
  scheduledAt: string;
  success: boolean;
  appointmentId?: string;
  error?: string;
}

export interface LoyaltyPlan {
  id: string;
  barberProfileId: string;
  name: string;
  description?: string | null;
  monthlyPrice: number;
  cutsPerMonth: number | null;
  isActive: boolean;
  eligibleServiceIds: string[];
  eligibleServiceNames: string[];
}

export interface UpsertLoyaltyPlanInput {
  name: string;
  description?: string | null;
  monthlyPrice: number;
  cutsPerMonth: number | null;
  isActive: boolean;
  eligibleServiceIds: string[];
}

export type LoyaltySubscriptionStatus = 'PendingPayment' | 'Active' | 'Cancelled' | 'Expired';

export interface LoyaltySubscription {
  id: string;
  loyaltyPlanId: string;
  loyaltyPlanName: string;
  monthlyPrice: number;
  cutsPerMonth: number | null;
  clientProfileId: string;
  clientName: string;
  barberProfileId: string;
  status: LoyaltySubscriptionStatus;
  startedAt: string | null;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cutsUsedThisPeriod: number;
  cutsRemainingThisPeriod: number | null;
  eligibleServiceIds: string[];
  eligibleServiceNames: string[];
}

export interface UserCouponItem {
  id: string;
  userId: string;
  couponId: string;
  uniqueCode: string;
  status: 0 | 1 | 2; // Available, Used, Expired
  usedAt?: string;
  createdAt: string;
  coupon: CouponItem;
}

export interface RedeemCouponResponse {
  success: boolean;
  message: string;
  userCoupon?: UserCouponItem;
}

// Reviews
export const reviewsApi = {
  create: (appointmentId: string, data: { rating: number; comment?: string }) =>
    api.post<Review>(`/reviews/appointments/${appointmentId}`, data).then(r => r.data),
};

// Promotions
export const promotionsApi = {
  getActive: () => api.get('/promotions').then(r => r.data),
  getById: (id: string) => api.get(`/promotions/${id}`).then(r => r.data),
  getBarbers: (id: string) => api.get(`/promotions/${id}/barbers`).then(r => r.data),
};

// Dashboard
export const dashboardApi = {
  get: () => api.get<Dashboard>('/dashboard').then(r => r.data),
};

// Upsells
export const upsellsApi = {
  getByBarber: (barberProfileId: string) =>
    api.get<UpsellItem[]>(`/upsells/barber/${barberProfileId}`).then(r => r.data),
  getMine: () => api.get<UpsellItem[]>('/upsells/my').then(r => r.data),
  create: (data: { itemType: string; itemId: string; discountPercent: number; sortOrder?: number }) =>
    api.post<UpsellItem>('/upsells', data).then(r => r.data),
  update: (id: string, data: { discountPercent: number; sortOrder?: number }) =>
    api.put(`/upsells/${id}`, data),
  delete: (id: string) => api.delete(`/upsells/${id}`),
};

export interface UpsellItem {
  id: string;
  itemType: 'Product' | 'Service';
  productId?: string;
  serviceId?: string;
  name: string;
  description?: string;
  imageUrl?: string;
  originalPrice: number;
  discountPercent: number;
  finalPrice: number;
  sortOrder: number;
}

// Professionals
// Entrega 3, Bloco 2.14/2.15 — contexto do Painel de Recepção (dono ou recepção com vínculo
// ativo) e gestão de acesso de recepcionistas. "context" nunca inclui comissão/meta dos
// profissionais — só o suficiente pra montar um seletor.
export const staffApi = {
  getContext: () => api.get<{ barberProfileId: string; shopName: string; professionals: { id: string; name: string; photoUrl?: string; operationalStatus: 'Offline' | 'Available' | 'Paused' }[] }>('/staff/context').then(r => r.data),
  getReceptionists: () => api.get<{ membershipId: string; name: string; email: string; isActive: boolean }[]>('/staff/receptionists').then(r => r.data),
  createReceptionist: (data: { name: string; email: string; password: string; phone?: string }) =>
    api.post<{ membershipId: string; email: string }>('/staff/receptionists', data).then(r => r.data),
  resetReceptionistPassword: (membershipId: string, password: string) =>
    api.post(`/staff/receptionists/${membershipId}/reset-password`, { password }),
  deactivateReceptionist: (membershipId: string) => api.put(`/staff/receptionists/${membershipId}/deactivate`),
};

export const professionalsApi = {
  getMine: () => api.get<ProfessionalItem[]>('/professionals/my').then(r => r.data),
  getByBarber: (barberProfileId: string, serviceId?: string) =>
    api.get<ProfessionalItem[]>(`/professionals/barber/${barberProfileId}`, { params: { serviceId } }).then(r => r.data),
  create: (data: { name: string; phone?: string; photo?: File; productCommissionPercent?: number; serviceCommissionPercent?: number }) => {
    const form = new FormData();
    form.append('Name', data.name);
    if (data.phone) form.append('Phone', data.phone);
    if (data.photo) form.append('Photo', data.photo);
    if (data.productCommissionPercent != null) form.append('ProductCommissionPercent', String(data.productCommissionPercent));
    if (data.serviceCommissionPercent != null) form.append('ServiceCommissionPercent', String(data.serviceCommissionPercent));
    return api.post<ProfessionalItem>('/professionals', form, { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data);
  },
  update: (id: string, data: { name: string; phone?: string; photo?: File; productCommissionPercent?: number; serviceCommissionPercent?: number }) => {
    const form = new FormData();
    form.append('Name', data.name);
    if (data.phone) form.append('Phone', data.phone);
    if (data.photo) form.append('Photo', data.photo);
    if (data.productCommissionPercent != null) form.append('ProductCommissionPercent', String(data.productCommissionPercent));
    if (data.serviceCommissionPercent != null) form.append('ServiceCommissionPercent', String(data.serviceCommissionPercent));
    return api.put(`/professionals/${id}`, form, { headers: { 'Content-Type': 'multipart/form-data' } }).then(() => undefined);
  },
  delete: (id: string) => api.delete(`/professionals/${id}`),
  getStats: (id: string) => api.get<ProfessionalStats>(`/professionals/${id}/stats`).then(r => r.data),
  getPhotos: (id: string) => api.get<ProfessionalPhoto[]>(`/professionals/${id}/photos`).then(r => r.data),
  uploadPhoto: (id: string, file: File, description?: string) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<ProfessionalPhoto>(`/professionals/${id}/photos`, form, {
      params: { description },
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data);
  },
  deletePhoto: (id: string, photoId: string) => api.delete(`/professionals/${id}/photos/${photoId}`),
  getAccess: (id: string) => api.get<{ hasAccess: boolean; email?: string }>(`/professionals/${id}/access`).then(r => r.data),
  createAccess: (id: string, email: string, password: string) =>
    api.post(`/professionals/${id}/access`, { email, password }).then(r => r.data),
  resetPassword: (id: string, password: string) =>
    api.post(`/professionals/${id}/access/reset-password`, { password }),
  getMe: () => api.get<{ id: string; name: string; phone?: string; photoUrl?: string; productCommissionPercent: number; serviceCommissionPercent: number; monthlyGoal: number; operationalStatus: 'Offline' | 'Available' | 'Paused'; barberProfileId: string; shopName: string; canOpenOperation: boolean }>('/professionals/me').then(r => r.data),
  setMyOperationalStatus: (status: 'Offline' | 'Available' | 'Paused') => api.put<{ operationalStatus: 'Offline' | 'Available' | 'Paused' }>('/professionals/me/operational-status', { status }).then(r => r.data),
  setOperationalStatus: (id: string, status: 'Offline' | 'Available' | 'Paused') => api.put<{ operationalStatus: 'Offline' | 'Available' | 'Paused' }>(`/professionals/${id}/operational-status`, { status }).then(r => r.data),
  setMyGoal: (amount: number) => api.put('/professionals/me/goal', { amount }).then(() => undefined),
  setGoal: (id: string, amount: number) => api.put(`/professionals/${id}/goal`, { amount }).then(() => undefined),
  getEarnings: (id: string, from: string, to: string) =>
    api.get<ProfessionalEarnings>(`/professionals/${id}/earnings`, { params: { from, to } }).then(r => r.data),
  getFinancialSummary: (from: string, to: string) =>
    api.get<FinancialSummary>('/professionals/financial-summary', { params: { from, to } }).then(r => r.data),
  getPendingSettlements: () =>
    api.get<PendingSettlement[]>('/professionals/pending-settlements').then(r => r.data),
  settle: (id: string) =>
    api.put<{ settledCount: number }>(`/professionals/${id}/settle`).then(r => r.data),
  getServiceCommissions: (id: string) =>
    api.get<ServiceCommissionItem[]>(`/professionals/${id}/service-commissions`).then(r => r.data),
  setServiceCommission: (id: string, serviceId: string, serviceCommissionPercent: number | null) =>
    api.put(`/professionals/${id}/service-commissions/${serviceId}`, { serviceCommissionPercent }).then(() => undefined),
  getDisabledServices: (id: string) =>
    api.get<DisabledServiceItem[]>(`/professionals/${id}/disabled-services`).then(r => r.data),
  setServiceEnabled: (id: string, serviceId: string, enabled: boolean) =>
    api.put(`/professionals/${id}/disabled-services/${serviceId}`, { enabled }).then(() => undefined),
};

export interface PendingSettlement {
  professionalId: string;
  professionalName: string;
  count: number;
  netAmount: number;
}

export interface ServiceCommissionItem {
  serviceId: string;
  serviceName: string;
  servicePrice: number;
  overridePercent: number | null;
}

export interface DisabledServiceItem {
  serviceId: string;
  serviceName: string;
  servicePrice: number;
  enabled: boolean;
}

export interface FinancialSummary {
  from: string;
  to: string;
  totalServiceRevenue: number;
  totalShopAmount: number;
  totalProfessionalAmount: number;
  count: number;
  barberMonthlyGoal: number;
  byDay: { date: string; shopAmount: number; professionalAmount: number; count: number }[];
  byProfessional: {
    professionalId: string;
    professionalName: string;
    monthlyGoal: number;
    count: number;
    serviceRevenue: number;
    shopAmount: number;
    professionalAmount: number;
  }[];
}

export interface ProfessionalEarnings {
  from: string;
  to: string;
  totalServiceRevenue: number;
  totalShopAmount: number;
  totalProfessionalAmount: number;
  count: number;
  pendingSettlementCount: number;
  pendingSettlementAmount: number;
  byDay: { date: string; professionalAmount: number; shopAmount: number; count: number }[];
  topClients: { clientName: string; count: number; professionalAmount: number }[];
  items: {
    id: string;
    scheduledAt: string;
    clientName?: string;
    serviceName?: string;
    serviceRevenue: number;
    shopAmount: number;
    professionalAmount: number;
    commissionPercentSnapshot?: number;
    paymentReceivedBy?: string;
  }[];
}

export interface ProfessionalPhoto {
  id: string;
  url: string;
  description?: string;
}

export interface ProfessionalStats {
  professionalId: string;
  professionalName: string;
  productCommissionPercent: number;
  serviceCommissionPercent: number;
  pdvSalesTotal: number;
  commissionEarned: number;
  serviceEarnings: number;
  shopServiceEarnings: number;
  totalCompleted: number;
  completedThisMonth: number;
  revenueTotal: number;
  revenueThisMonth: number;
  clientsServed: number;
  upcomingCount: number;
  upcoming: { id: string; clientName?: string; serviceName?: string; scheduledAt: string; status: string }[];
  recentCompleted: { id: string; clientName?: string; serviceName?: string; scheduledAt: string; price: number }[];
}

export interface ProfessionalItem {
  id: string;
  name: string;
  phone?: string;
  photoUrl?: string;
  productCommissionPercent: number;
  serviceCommissionPercent: number;
  monthlyGoal: number;
}

// My Products (mini-loja do barbeiro)
export const myProductsApi = {
  getMine: () => api.get<MyProductItem[]>('/my-products').then(r => r.data),
  create: (data: { name: string; description?: string; price: number; category: string; stock: number; image?: File; listInCentralStore?: boolean }) => {
    const form = new FormData();
    form.append('Name', data.name);
    if (data.description) form.append('Description', data.description);
    form.append('Price', String(data.price));
    form.append('Category', data.category);
    form.append('Stock', String(data.stock));
    form.append('ListInCentralStore', String(!!data.listInCentralStore));
    if (data.image) form.append('Image', data.image);
    return api.post<MyProductItem>('/my-products', form, { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data);
  },
  update: (id: string, data: { name: string; description?: string; price: number; category: string; stock: number; isFeatured: boolean; image?: File; listInCentralStore?: boolean }) => {
    const form = new FormData();
    form.append('Name', data.name);
    if (data.description) form.append('Description', data.description);
    form.append('Price', String(data.price));
    form.append('Category', data.category);
    form.append('Stock', String(data.stock));
    form.append('IsFeatured', String(data.isFeatured));
    form.append('ListInCentralStore', String(!!data.listInCentralStore));
    if (data.image) form.append('Image', data.image);
    return api.put<MyProductItem>(`/my-products/${id}`, form, { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data);
  },
  delete: (id: string) => api.delete(`/my-products/${id}`),
};

export interface MyProductItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  category: string;
  imageUrl?: string;
  stock: number;
  isFeatured: boolean;
  listInCentralStore: boolean;
}
