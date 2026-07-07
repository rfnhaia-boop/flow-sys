import { api } from './client';
import type { AuthResponse, BarberProfile, BarberSummary, Appointment, Post, Review, TimeSlot, Dashboard } from '../types';

// Auth
export const authApi = {
  registerClient: (data: { name: string; email: string; password: string; phone: string }) =>
    api.post<AuthResponse>('/auth/register/client', data).then(r => r.data),
  registerBarber: (data: object) =>
    api.post<AuthResponse>('/auth/register/barber', data).then(r => r.data),
  login: (data: { email: string; password: string }) =>
    api.post<AuthResponse>('/auth/login', data).then(r => r.data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me').then(r => r.data),
};

// Barbers
export const barbersApi = {
  search: (params?: { q?: string; minRating?: number; page?: number; pageSize?: number }) =>
    api.get<BarberSummary[]>('/barbers', { params }).then(r => r.data),
  getById: (id: string) => api.get<BarberProfile>(`/barbers/${id}`).then(r => r.data),
  updateProfile: (data: object) => api.put('/barbers/profile', data),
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
};

// Services
export const servicesApi = {
  create: (data: { name: string; description?: string; price: number; durationMinutes: number }) =>
    api.post('/services', data).then(r => r.data),
  update: (id: string, data: object) => api.put(`/services/${id}`, data),
  delete: (id: string) => api.delete(`/services/${id}`),
};

// Appointments
export const appointmentsApi = {
  create: (data: { barberProfileId: string; serviceId: string; scheduledAt: string; notes?: string }) =>
    api.post<Appointment>('/appointments', data).then(r => r.data),
  getMine: () => api.get<Appointment[]>('/appointments/my').then(r => r.data),
  getBarber: (date?: string) =>
    api.get<Appointment[]>('/appointments/barber', { params: { date } }).then(r => r.data),
  getSlots: (barberProfileId: string, serviceId: string, date: string) =>
    api.get<TimeSlot[]>('/appointments/slots', { params: { barberProfileId, serviceId, date } }).then(r => r.data),
  confirm: (id: string) => api.put<Appointment>(`/appointments/${id}/confirm`).then(r => r.data),
  cancel: (id: string, reason?: string) => api.put(`/appointments/${id}/cancel`, { reason }),
  reschedule: (id: string, newScheduledAt: string) =>
    api.put<Appointment>(`/appointments/${id}/reschedule`, { newScheduledAt }).then(r => r.data),
  markPaid: (id: string) => api.put<Appointment>(`/appointments/${id}/pay`).then(r => r.data),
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

// Reviews
export const reviewsApi = {
  create: (appointmentId: string, data: { rating: number; comment?: string }) =>
    api.post<Review>(`/reviews/appointments/${appointmentId}`, data).then(r => r.data),
};

// Dashboard
export const dashboardApi = {
  get: () => api.get<Dashboard>('/dashboard').then(r => r.data),
};
