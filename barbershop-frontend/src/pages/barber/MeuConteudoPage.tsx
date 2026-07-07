import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { servicesApi } from '../../api/services';
import { api } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import {
  Plus, Trash2, Pencil, Upload, X, Check,
  Scissors, ImagePlus, DollarSign, Clock, Newspaper, Send
} from 'lucide-react';
import toast from 'react-hot-toast';

type Tab = 'cortes' | 'servicos' | 'mural';

interface ServiceForm {
  id?: string;
  name: string;
  description: string;
  price: string;
  durationMinutes: string;
}

const emptyService: ServiceForm = { name: '', description: '', price: '', durationMinutes: '30' };

export function MeuConteudoPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('cortes');
  const [serviceForm, setServiceForm] = useState<ServiceForm | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Busca perfil completo do barbeiro logado
  const { data: profile, isLoading } = useQuery({
    queryKey: ['barber-profile-me-full'],
    queryFn: async () => {
      const me = await api.get('/barbers/me').then(r => r.data);
      return me;
    },
    retry: 1,
  });

  const loadingProfile = false;
  const barberId = profile?.id;

  // Serviços
  const createService = useMutation({
    mutationFn: (data: typeof emptyService) =>
      servicesApi.create({ name: data.name, description: data.description || undefined, price: Number(data.price), durationMinutes: Number(data.durationMinutes) }),
    onSuccess: () => { toast.success('Serviço adicionado!'); qc.invalidateQueries({ queryKey: ['barber-full'] }); setServiceForm(null); },
    onError: () => toast.error('Erro ao salvar serviço.'),
  });

  const updateService = useMutation({
    mutationFn: (data: ServiceForm) =>
      servicesApi.update(data.id!, { name: data.name, description: data.description, price: Number(data.price), durationMinutes: Number(data.durationMinutes) }),
    onSuccess: () => { toast.success('Serviço atualizado!'); qc.invalidateQueries({ queryKey: ['barber-full'] }); setServiceForm(null); },
    onError: () => toast.error('Erro ao atualizar serviço.'),
  });

  const deleteService = useMutation({
    mutationFn: (id: string) => servicesApi.delete(id),
    onSuccess: () => { toast.success('Serviço removido.'); qc.invalidateQueries({ queryKey: ['barber-full'] }); },
  });

  // Upload de foto de corte
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !barberId) return;
    setUploadingPhoto(true);
    try {
      await barbersApi.uploadPhoto(file, 'Corte');
      qc.invalidateQueries({ queryKey: ['barber-full'] });
      toast.success('Foto adicionada ao portfólio!');
    } catch {
      toast.error('Erro ao enviar foto.');
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const deletePhoto = useMutation({
    mutationFn: (photoId: string) => api.delete(`/barbers/photos/${photoId}`),
    onSuccess: () => { toast.success('Foto removida.'); qc.invalidateQueries({ queryKey: ['barber-full'] }); },
  });

  const saveService = () => {
    if (!serviceForm) return;
    if (!serviceForm.name || !serviceForm.price || !serviceForm.durationMinutes) {
      toast.error('Preencha nome, preço e duração.'); return;
    }
    if (serviceForm.id) updateService.mutate(serviceForm);
    else createService.mutate(serviceForm);
  };

  if (isLoading || loadingProfile) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white mb-6">Meu Conteúdo</h1>

        {/* Tabs */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-1.5 flex gap-1 mb-6 w-fit">
          <button
            onClick={() => setTab('cortes')}
            className={`px-6 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-2 ${tab === 'cortes' ? 'bg-amber-500 text-white shadow-md' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700'}`}
          >
            <ImagePlus size={16} /> Portfólio de Cortes
          </button>
          <button
            onClick={() => setTab('servicos')}
            className={`px-6 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-2 ${tab === 'servicos' ? 'bg-amber-500 text-white shadow-md' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700'}`}
          >
            <Scissors size={16} /> Serviços & Preços
          </button>
          <button
            onClick={() => setTab('mural')}
            className={`px-6 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-2 ${tab === 'mural' ? 'bg-amber-500 text-white shadow-md' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700'}`}
          >
            <Newspaper size={16} /> Mural
          </button>
        </div>

        {/* ===== ABA CORTES ===== */}
        {tab === 'cortes' && (
          <div>
            <div className="flex items-center justify-between mb-5">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Adicione fotos dos seus melhores cortes. Elas aparecem no seu perfil público.
              </p>
              <Button onClick={() => fileInputRef.current?.click()} loading={uploadingPhoto} size="sm">
                <Upload size={15} />
                {uploadingPhoto ? 'Enviando...' : 'Adicionar foto'}
              </Button>
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
            </div>

            {(!profile?.photos || profile.photos.length === 0) ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-3xl p-16 text-center cursor-pointer hover:border-amber-400 dark:hover:border-amber-500 transition-colors"
              >
                <ImagePlus className="w-12 h-12 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
                <p className="text-gray-400 font-medium">Clique para adicionar sua primeira foto</p>
                <p className="text-gray-300 dark:text-gray-600 text-sm mt-1">JPG, PNG ou WEBP</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {/* Card de adicionar */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="aspect-square rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-700 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-amber-400 dark:hover:border-amber-500 transition-colors text-gray-400"
                >
                  <Plus size={28} />
                  <span className="text-xs font-medium">Nova foto</span>
                </div>

                {profile.photos.map((photo: any) => (
                  <div key={photo.id} className="relative group aspect-square">
                    <img
                      src={photo.url}
                      alt={photo.description || 'Corte'}
                      className="w-full h-full object-cover rounded-2xl"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 rounded-2xl transition-all flex items-center justify-center">
                      <button
                        onClick={() => deletePhoto.mutate(photo.id)}
                        className="opacity-0 group-hover:opacity-100 w-9 h-9 bg-red-500 rounded-full flex items-center justify-center text-white transition-all hover:bg-red-600 shadow-lg"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ===== ABA SERVIÇOS ===== */}
        {tab === 'servicos' && (
          <div>
            <div className="flex items-center justify-between mb-5">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Configure os serviços que você oferece, com preço e duração.
              </p>
              {!serviceForm && (
                <Button onClick={() => setServiceForm(emptyService)} size="sm">
                  <Plus size={15} />
                  Novo serviço
                </Button>
              )}
            </div>

            {/* Formulário de serviço */}
            {serviceForm && (
              <div className="bg-white dark:bg-gray-800 rounded-3xl border border-amber-200 dark:border-amber-800 shadow-sm p-6 mb-5">
                <h3 className="font-bold text-gray-900 dark:text-white mb-4">
                  {serviceForm.id ? 'Editar serviço' : 'Novo serviço'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Nome do serviço *</label>
                    <input
                      value={serviceForm.name}
                      onChange={e => setServiceForm(f => f && ({ ...f, name: e.target.value }))}
                      placeholder="Ex: Corte degradê, Barba, Corte + Barba..."
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Descrição (opcional)</label>
                    <input
                      value={serviceForm.description}
                      onChange={e => setServiceForm(f => f && ({ ...f, description: e.target.value }))}
                      placeholder="Ex: Corte com máquina e tesoura, acabamento na navalha"
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Preço (R$) *</label>
                    <div className="relative">
                      <DollarSign size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        value={serviceForm.price}
                        onChange={e => setServiceForm(f => f && ({ ...f, price: e.target.value }))}
                        placeholder="0,00"
                        type="number"
                        min="0"
                        step="0.01"
                        className="w-full pl-9 pr-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Duração (minutos) *</label>
                    <div className="relative">
                      <Clock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <select
                        value={serviceForm.durationMinutes}
                        onChange={e => setServiceForm(f => f && ({ ...f, durationMinutes: e.target.value }))}
                        className="w-full pl-9 pr-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                      >
                        {[15, 20, 30, 40, 45, 60, 75, 90, 120].map(m => (
                          <option key={m} value={m}>{m} min{m >= 60 ? ` (${m / 60}h)` : ''}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
                <div className="flex gap-3 mt-5">
                  <Button variant="secondary" onClick={() => setServiceForm(null)}>
                    <X size={15} /> Cancelar
                  </Button>
                  <Button
                    onClick={saveService}
                    loading={createService.isPending || updateService.isPending}
                    className="flex-1"
                  >
                    <Check size={15} />
                    {serviceForm.id ? 'Salvar alterações' : 'Adicionar serviço'}
                  </Button>
                </div>
              </div>
            )}

            {/* Lista de serviços */}
            {(!profile?.services || profile.services.length === 0) && !serviceForm ? (
              <div className="text-center py-16 text-gray-400">
                <Scissors className="w-12 h-12 mx-auto mb-4 opacity-30" />
                <p className="font-medium">Nenhum serviço cadastrado</p>
                <p className="text-sm mt-1">Adicione os serviços que você oferece</p>
                <Button onClick={() => setServiceForm(emptyService)} className="mt-4">
                  <Plus size={15} /> Adicionar primeiro serviço
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {profile?.services?.map((service: any) => (
                  <div key={service.id} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm p-5 flex items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-gray-900 dark:text-white">{service.name}</h3>
                      {service.description && (
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5 truncate">{service.description}</p>
                      )}
                      <div className="flex items-center gap-3 mt-2">
                        <span className="flex items-center gap-1 text-xs text-gray-400">
                          <Clock size={11} /> {service.durationMinutes} min
                        </span>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-xl font-extrabold text-amber-600 dark:text-amber-400">
                        R$ {Number(service.price).toFixed(2)}
                      </p>
                      <div className="flex gap-2 mt-2 justify-end">
                        <button
                          onClick={() => setServiceForm({
                            id: service.id,
                            name: service.name,
                            description: service.description ?? '',
                            price: String(service.price),
                            durationMinutes: String(service.durationMinutes),
                          })}
                          className="p-2 rounded-lg text-gray-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm('Remover este serviço?')) deleteService.mutate(service.id);
                          }}
                          className="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ===== ABA MURAL ===== */}
        {tab === 'mural' && <MuralTab barberId={barberId} />}
      </div>
    </div>
  );
}

// ─── Aba Mural ───────────────────────────────────────────────────────────────
function MuralTab({ barberId }: { barberId?: string }) {
  const qc = useQueryClient();
  const [caption, setCaption] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: posts = [], isLoading } = useQuery({
    queryKey: ['my-posts', barberId],
    queryFn: () => api.get(`/posts/barber/${barberId}`).then(r => r.data),
    enabled: !!barberId,
  });

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handlePost = async () => {
    if (!caption.trim() && !photoFile) {
      toast.error('Escreva uma legenda ou adicione uma foto.');
      return;
    }
    setPosting(true);
    try {
      // Cria o post
      const { data: post } = await api.post('/posts', { caption });

      // Faz upload da foto se houver
      if (photoFile) {
        const form = new FormData();
        form.append('file', photoFile);
        await api.post(`/posts/${post.id}/photos`, form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }

      toast.success('Publicado no Mural!');
      setCaption('');
      setPhotoFile(null);
      setPhotoPreview(null);
      qc.invalidateQueries({ queryKey: ['my-posts'] });
      qc.invalidateQueries({ queryKey: ['feed'] });
    } catch {
      toast.error('Erro ao publicar. Tente novamente.');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div>
      {/* Criar post */}
      <div className="bg-white dark:bg-gray-800 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm p-5 mb-5">
        <h3 className="font-bold text-gray-900 dark:text-white mb-3">Nova publicação</h3>

        {/* Preview da foto */}
        {photoPreview && (
          <div className="relative mb-3 rounded-2xl overflow-hidden aspect-video bg-gray-100 dark:bg-gray-900">
            <img src={photoPreview} alt="" className="w-full h-full object-cover" />
            <button
              onClick={() => { setPhotoFile(null); setPhotoPreview(null); }}
              className="absolute top-2 right-2 w-7 h-7 bg-black/50 rounded-full flex items-center justify-center text-white hover:bg-black/70 transition-colors"
            >
              <X size={14} />
            </button>
          </div>
        )}

        <textarea
          value={caption}
          onChange={e => setCaption(e.target.value)}
          placeholder="Escreva sobre o corte, promoção ou novidade..."
          rows={3}
          className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none text-sm mb-3"
        />

        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 hover:text-amber-600 dark:hover:text-amber-400 transition-colors px-3 py-2 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            <ImagePlus size={16} /> Adicionar foto
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhoto} />

          <Button onClick={handlePost} loading={posting} size="sm">
            <Send size={14} /> Publicar
          </Button>
        </div>
      </div>

      {/* Lista de posts existentes */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map(i => <div key={i} className="h-32 bg-gray-100 dark:bg-gray-800 rounded-2xl animate-pulse" />)}
        </div>
      ) : posts.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <Newspaper className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">Nenhuma publicação ainda</p>
          <p className="text-sm mt-1">Publique fotos e novidades para aparecer no Mural</p>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post: any) => (
            <div key={post.id} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
              {post.photoUrls?.length > 0 && (
                <img src={post.photoUrls[0]} alt="" className="w-full aspect-video object-cover" />
              )}
              <div className="p-4">
                {post.caption && <p className="text-sm text-gray-700 dark:text-gray-300">{post.caption}</p>}
                <div className="flex items-center gap-4 mt-3 text-xs text-gray-400">
                  <span>❤️ {post.likesCount} curtidas</span>
                  <span>💬 {post.commentsCount} comentários</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
