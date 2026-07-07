import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Clock, MessageCircle, Scissors, Calendar, CheckCircle } from 'lucide-react';
import { barbersApi, appointmentsApi } from '../api/services';
import { StarRating } from '../components/ui/StarRating';
import { Button } from '../components/ui/Button';
import { useAuth } from '../contexts/AuthContext';
import { format, addDays, startOfDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import toast from 'react-hot-toast';
import type { Service } from '../types';

export function BarberProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [selectedTab, setSelectedTab] = useState<'services' | 'portfolio' | 'reviews'>('services');
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedDate, setSelectedDate] = useState(startOfDay(new Date()));
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [booking, setBooking] = useState(false);
  const [showBooking, setShowBooking] = useState(false);

  const { data: barber, isLoading } = useQuery({
    queryKey: ['barber', id],
    queryFn: () => barbersApi.getById(id!),
    enabled: !!id,
  });

  const { data: reviews } = useQuery({
    queryKey: ['reviews', id],
    queryFn: () => barbersApi.getReviews(id!),
    enabled: !!id && selectedTab === 'reviews',
  });

  const { data: slots } = useQuery({
    queryKey: ['slots', id, selectedService?.id, selectedDate],
    queryFn: () => appointmentsApi.getSlots(id!, selectedService!.id, format(selectedDate, 'yyyy-MM-dd')),
    enabled: !!id && !!selectedService && showBooking,
  });

  const handleBook = async () => {
    if (!user) { navigate('/login'); return; }
    if (!selectedSlot || !selectedService) return;
    setBooking(true);
    try {
      await appointmentsApi.create({ barberProfileId: id!, serviceId: selectedService.id, scheduledAt: selectedSlot });
      toast.success('Agendamento realizado! Você receberá uma confirmação no WhatsApp.');
      setShowBooking(false);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Erro ao agendar.');
    } finally {
      setBooking(false);
    }
  };

  const handleWhatsApp = async () => {
    if (!barber) return;
    const data = await barbersApi.getWhatsAppLink(id!);
    window.open(data.link, '_blank');
  };

  if (isLoading) return (
    <div className="min-h-screen">
      <div className="h-56 bg-gray-200 dark:bg-gray-800 animate-pulse" />
      <div className="max-w-4xl mx-auto px-4 -mt-12">
        <div className="bg-white dark:bg-gray-800 rounded-3xl p-6 animate-pulse h-40" />
      </div>
    </div>
  );

  if (!barber) return <div className="min-h-screen flex items-center justify-center">Barbeiro não encontrado</div>;

  const nextDays = Array.from({ length: 7 }, (_, i) => addDays(startOfDay(new Date()), i));

  return (
    <div className="min-h-screen">
      {/* Banner */}
      <div className="relative h-56 bg-gradient-to-br from-amber-400 to-amber-700 overflow-hidden">
        {barber.bannerUrl && <img src={barber.bannerUrl} alt="" className="w-full h-full object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        {/* Profile Card */}
        <div className="relative bg-white dark:bg-gray-800 rounded-3xl shadow-lg -mt-12 p-6 mb-5 border border-gray-100 dark:border-gray-700">
          <div className="flex gap-4">
            <div className="flex-shrink-0 -mt-14">
              {barber.profilePhotoUrl ? (
                <img src={barber.profilePhotoUrl} alt="" className="w-20 h-20 rounded-2xl border-4 border-white dark:border-gray-800 object-cover shadow-lg" />
              ) : (
                <div className="w-20 h-20 rounded-2xl border-4 border-white dark:border-gray-800 bg-amber-400 flex items-center justify-center text-3xl font-bold text-white shadow-lg">
                  {barber.barberName[0]}
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0 pt-1">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div>
                  <h1 className="text-2xl font-extrabold text-gray-900 dark:text-white">{barber.shopName}</h1>
                  <p className="text-gray-500 dark:text-gray-400">{barber.barberName}</p>
                </div>
                {barber.isVerified && (
                  <span className="flex items-center gap-1 text-xs bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 px-2.5 py-1 rounded-full font-medium">
                    <CheckCircle size={12} /> Verificado
                  </span>
                )}
              </div>
              <div className="flex items-center gap-4 mt-2 flex-wrap">
                <div className="flex items-center gap-1">
                  <StarRating rating={barber.averageRating} size={14} />
                  <span className="text-sm font-semibold text-gray-700 dark:text-gray-300 ml-1">{barber.averageRating.toFixed(1)}</span>
                  <span className="text-xs text-gray-400">({barber.totalReviews} avaliações)</span>
                </div>
                {barber.city && (
                  <div className="flex items-center gap-1 text-xs text-gray-400">
                    <MapPin size={12} />
                    <span>{[barber.neighborhood, barber.city, barber.state].filter(Boolean).join(', ')}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {barber.description && (
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-4 leading-relaxed">{barber.description}</p>
          )}

          <div className="flex gap-3 mt-4 flex-wrap">
            <Button onClick={() => { if (!user) navigate('/login'); else setShowBooking(true); }} size="md" className="flex-1 sm:flex-none">
              <Calendar size={16} />
              Agendar Horário
            </Button>
            <Button onClick={handleWhatsApp} variant="secondary" size="md">
              <MessageCircle size={16} />
              WhatsApp
            </Button>
          </div>
        </div>

        {/* Booking Flow */}
        {showBooking && (
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-lg p-6 mb-5 border border-gray-100 dark:border-gray-700">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Agendar Horário</h2>

            {!selectedService ? (
              <>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">1. Escolha o serviço</p>
                <div className="grid gap-3">
                  {barber.services.map(service => (
                    <button key={service.id} onClick={() => setSelectedService(service)}
                      className="flex items-center justify-between p-4 rounded-2xl border-2 border-gray-200 dark:border-gray-700 hover:border-amber-400 dark:hover:border-amber-500 transition-all text-left">
                      <div>
                        <p className="font-semibold text-gray-900 dark:text-white">{service.name}</p>
                        {service.description && <p className="text-xs text-gray-400 mt-0.5">{service.description}</p>}
                        <div className="flex items-center gap-1 mt-1 text-xs text-gray-400">
                          <Clock size={11} /><span>{service.durationMinutes} min</span>
                        </div>
                      </div>
                      <span className="text-lg font-bold text-amber-600 dark:text-amber-400">R$ {service.price.toFixed(2)}</span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 mb-4 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-xl">
                  <Scissors size={16} className="text-amber-600 dark:text-amber-400" />
                  <span className="text-sm font-medium text-amber-700 dark:text-amber-300">{selectedService.name} — R$ {selectedService.price.toFixed(2)}</span>
                  <button onClick={() => { setSelectedService(null); setSelectedSlot(null); }} className="ml-auto text-xs text-gray-400 hover:text-gray-600">Trocar</button>
                </div>

                <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">2. Escolha a data</p>
                <div className="flex gap-2 overflow-x-auto pb-2 mb-5">
                  {nextDays.map(day => (
                    <button key={day.toISOString()} onClick={() => { setSelectedDate(day); setSelectedSlot(null); }}
                      className={`flex-shrink-0 flex flex-col items-center p-3 rounded-xl border-2 transition-all w-14 ${selectedDate.toDateString() === day.toDateString() ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/30' : 'border-gray-200 dark:border-gray-700 hover:border-amber-300'}`}>
                      <span className="text-xs text-gray-400 capitalize">{format(day, 'EEE', { locale: ptBR })}</span>
                      <span className="text-lg font-bold text-gray-900 dark:text-white">{format(day, 'd')}</span>
                    </button>
                  ))}
                </div>

                <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">3. Escolha o horário</p>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mb-5">
                  {slots?.filter(s => s.isAvailable).map(slot => (
                    <button key={slot.dateTime} onClick={() => setSelectedSlot(slot.dateTime)}
                      className={`py-2 rounded-xl text-sm font-medium border-2 transition-all ${selectedSlot === slot.dateTime ? 'border-amber-500 bg-amber-500 text-white' : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-amber-300'}`}>
                      {format(new Date(slot.dateTime), 'HH:mm')}
                    </button>
                  ))}
                  {slots?.every(s => !s.isAvailable) && (
                    <p className="col-span-full text-sm text-gray-400 text-center py-4">Nenhum horário disponível nessa data.</p>
                  )}
                </div>

                <div className="flex gap-3">
                  <Button variant="secondary" onClick={() => setShowBooking(false)}>Cancelar</Button>
                  <Button onClick={handleBook} disabled={!selectedSlot} loading={booking} className="flex-1">
                    Confirmar Agendamento
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Tabs */}
        <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden mb-8">
          <div className="flex border-b border-gray-100 dark:border-gray-700">
            {(['services', 'portfolio', 'reviews'] as const).map(tab => (
              <button key={tab} onClick={() => setSelectedTab(tab)}
                className={`flex-1 py-4 text-sm font-medium transition-colors ${selectedTab === tab ? 'text-amber-600 dark:text-amber-400 border-b-2 border-amber-500' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700'}`}>
                {tab === 'services' ? 'Serviços' : tab === 'portfolio' ? 'Portfólio' : 'Avaliações'}
              </button>
            ))}
          </div>

          <div className="p-5">
            {selectedTab === 'services' && (
              <div className="grid gap-3">
                {barber.services.map(s => (
                  <div key={s.id} className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl">
                    <div>
                      <p className="font-semibold text-gray-900 dark:text-white">{s.name}</p>
                      {s.description && <p className="text-xs text-gray-400 mt-0.5">{s.description}</p>}
                      <div className="flex items-center gap-1 mt-1 text-xs text-gray-400">
                        <Clock size={11} /><span>{s.durationMinutes} min</span>
                      </div>
                    </div>
                    <span className="text-lg font-bold text-amber-600 dark:text-amber-400">R$ {s.price.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            )}

            {selectedTab === 'portfolio' && (
              <div className="grid grid-cols-3 gap-2">
                {barber.photos.map(photo => (
                  <img key={photo.id} src={photo.url} alt={photo.description || ''} className="aspect-square rounded-xl object-cover hover:opacity-90 transition-opacity cursor-pointer" />
                ))}
                {barber.photos.length === 0 && (
                  <p className="col-span-3 text-center text-gray-400 py-8">Nenhuma foto no portfólio ainda.</p>
                )}
              </div>
            )}

            {selectedTab === 'reviews' && (
              <div className="space-y-4">
                {reviews?.map(r => (
                  <div key={r.id} className="flex gap-3">
                    {r.clientPhotoUrl ? (
                      <img src={r.clientPhotoUrl} alt="" className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-amber-200 dark:bg-amber-800 flex items-center justify-center font-bold text-amber-700 dark:text-amber-200 flex-shrink-0">
                        {r.clientName[0]}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-gray-900 dark:text-white text-sm">{r.clientName}</p>
                        <StarRating rating={r.rating} size={12} />
                      </div>
                      {r.comment && <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{r.comment}</p>}
                      <p className="text-xs text-gray-400 mt-1">{format(new Date(r.createdAt), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}</p>
                    </div>
                  </div>
                ))}
                {!reviews?.length && (
                  <p className="text-center text-gray-400 py-8">Sem avaliações ainda.</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
