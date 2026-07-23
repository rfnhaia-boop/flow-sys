import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../api/client';
import { Button } from '../components/ui/Button';
import { User, Scissors, Phone, Mail, LogOut, Camera } from 'lucide-react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';

interface ProfileForm {
  name: string;
  phone: string;
}

export function ProfilePage() {
  const { user, logout, isBarber } = useAuth();
  const navigate = useNavigate();
  const [photoPreview, setPhotoPreview] = useState<string | null>(user?.profilePhotoUrl ?? null);

  const { register, handleSubmit, formState: { isSubmitting } } = useForm<ProfileForm>({
    defaultValues: { name: user?.name ?? '', phone: user?.phone ?? '' },
  });

  const onSubmit = async (data: ProfileForm) => {
    try {
      await api.put('/users/profile', data);
      toast.success('Perfil atualizado!');
    } catch {
      toast.error('Erro ao atualizar perfil.');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  if (!user) return null;

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center py-10 px-4">
      {/* Dark overlay to ensure contrast over the global background */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] -z-10" />

      <div className="max-w-xl w-full">

        {/* Avatar */}
        <div className="flex flex-col items-center mb-8">
          <div className="relative mb-4">
            {photoPreview ? (
              <img src={photoPreview} alt="" className="w-24 h-24 rounded-full object-cover border-4 border-amber-500/80 shadow-[0_0_20px_rgba(245,158,11,0.2)]" />
            ) : (
              <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-amber-600 to-amber-400 flex items-center justify-center text-4xl font-bold text-white border-4 border-amber-500/30 shadow-[0_0_20px_rgba(245,158,11,0.2)]">
                {user.name[0].toUpperCase()}
              </div>
            )}
            <label className="absolute bottom-0 right-0 w-8 h-8 bg-zinc-900 border border-zinc-700/80 text-white rounded-full flex items-center justify-center shadow-lg cursor-pointer hover:bg-zinc-800 transition-colors">
              <Camera size={14} className="text-zinc-300" />
              <input type="file" accept="image/*" className="hidden" onChange={e => {
                const file = e.target.files?.[0];
                if (file) setPhotoPreview(URL.createObjectURL(file));
              }} />
            </label>
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">{user.name}</h1>
          <span className={`mt-1.5 text-[10px] uppercase tracking-widest px-3 py-1 rounded-full font-semibold border ${isBarber ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' : 'bg-blue-500/10 text-blue-400 border-blue-500/20'}`}>
            {isBarber ? '✂️ Barbeiro' : '👤 Cliente'}
          </span>
        </div>

        {/* Info Card */}
        <div className="bg-zinc-950/45 border border-zinc-800/80 backdrop-blur-md rounded-3xl p-6 mb-5 shadow-2xl">
          <div className="flex items-center gap-2 mb-4">
            <User size={18} className="text-amber-400" />
            <h2 className="font-bold text-white text-base">Informações da conta</h2>
          </div>

          <div className="flex items-center gap-3 py-3 border-b border-zinc-800/60">
            <Mail size={16} className="text-zinc-500 flex-shrink-0" />
            <div>
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Email</p>
              <p className="text-sm font-medium text-zinc-200">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 py-3">
            <Phone size={16} className="text-zinc-500 flex-shrink-0" />
            <div>
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Telefone</p>
              <p className="text-sm font-medium text-zinc-200">{user.phone || 'Não informado'}</p>
            </div>
          </div>
        </div>

        {/* Edit Form */}
        <div className="bg-zinc-950/45 border border-zinc-800/80 backdrop-blur-md rounded-3xl p-6 mb-5 shadow-2xl">
          <h2 className="font-bold text-white text-base mb-4">Editar perfil</h2>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5 uppercase tracking-wider">Nome</label>
              <input
                {...register('name', { required: true })}
                className="w-full px-4 py-3 rounded-xl border border-zinc-800 bg-zinc-900/50 text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/20 transition-all text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1.5 uppercase tracking-wider">Telefone</label>
              <input
                {...register('phone')}
                placeholder="(11) 99999-9999"
                className="w-full px-4 py-3 rounded-xl border border-zinc-800 bg-zinc-900/50 text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/20 transition-all text-sm"
              />
            </div>
            <Button type="submit" loading={isSubmitting} className="w-full bg-amber-500 hover:bg-amber-600 text-black font-bold py-3.5 rounded-xl transition-all shadow-lg shadow-amber-500/10">
              Salvar alterações
            </Button>
          </form>
        </div>

        {/* Links rápidos */}
        {isBarber && (
          <div className="bg-zinc-950/45 border border-zinc-800/80 backdrop-blur-md rounded-3xl p-4 mb-5 shadow-2xl">
            <h2 className="font-bold text-white text-sm mb-3 px-2">Área do Barbeiro</h2>
            <div className="space-y-2">
              <button onClick={() => navigate('/dashboard')} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-zinc-900/40 border border-transparent hover:border-zinc-800/50 transition-all text-left">
                <Scissors size={18} className="text-amber-400" />
                <span className="text-sm font-semibold text-zinc-200">Ir para o Dashboard</span>
              </button>
            </div>
          </div>
        )}

        {/* Logout */}
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 p-4 rounded-2xl border-2 border-red-500/20 text-red-400 hover:bg-red-500/5 hover:border-red-500/30 transition-all font-semibold text-sm"
        >
          <LogOut size={18} />
          Sair da conta
        </button>
      </div>
    </div>
  );
}
