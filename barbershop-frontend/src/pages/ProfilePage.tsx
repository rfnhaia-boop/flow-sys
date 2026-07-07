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
    <div className="min-h-screen">
      <div className="max-w-xl mx-auto px-4 py-10">

        {/* Avatar */}
        <div className="flex flex-col items-center mb-8">
          <div className="relative mb-4">
            {photoPreview ? (
              <img src={photoPreview} alt="" className="w-24 h-24 rounded-full object-cover border-4 border-amber-400 shadow-lg" />
            ) : (
              <div className="w-24 h-24 rounded-full bg-amber-400 flex items-center justify-center text-4xl font-bold text-white border-4 border-amber-300 shadow-lg">
                {user.name[0].toUpperCase()}
              </div>
            )}
            <label className="absolute bottom-0 right-0 w-8 h-8 bg-white dark:bg-gray-700 rounded-full flex items-center justify-center shadow cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors border border-gray-200 dark:border-gray-600">
              <Camera size={14} className="text-gray-600 dark:text-gray-300" />
              <input type="file" accept="image/*" className="hidden" onChange={e => {
                const file = e.target.files?.[0];
                if (file) setPhotoPreview(URL.createObjectURL(file));
              }} />
            </label>
          </div>
          <h1 className="text-2xl font-extrabold text-gray-900 dark:text-white">{user.name}</h1>
          <span className={`mt-1 text-xs px-3 py-1 rounded-full font-medium ${isBarber ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'}`}>
            {isBarber ? '✂️ Barbeiro' : '👤 Cliente'}
          </span>
        </div>

        {/* Info Card */}
        <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 mb-5">
          <div className="flex items-center gap-2 mb-4">
            <User size={18} className="text-amber-500" />
            <h2 className="font-bold text-gray-900 dark:text-white">Informações da conta</h2>
          </div>

          <div className="flex items-center gap-3 py-3 border-b border-gray-100 dark:border-gray-700">
            <Mail size={16} className="text-gray-400 flex-shrink-0" />
            <div>
              <p className="text-xs text-gray-400">Email</p>
              <p className="text-sm font-medium text-gray-900 dark:text-white">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 py-3">
            <Phone size={16} className="text-gray-400 flex-shrink-0" />
            <div>
              <p className="text-xs text-gray-400">Telefone</p>
              <p className="text-sm font-medium text-gray-900 dark:text-white">{user.phone || 'Não informado'}</p>
            </div>
          </div>
        </div>

        {/* Edit Form */}
        <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 mb-5">
          <h2 className="font-bold text-gray-900 dark:text-white mb-4">Editar perfil</h2>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Nome</label>
              <input
                {...register('name', { required: true })}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Telefone</label>
              <input
                {...register('phone')}
                placeholder="(11) 99999-9999"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <Button type="submit" loading={isSubmitting} className="w-full">
              Salvar alterações
            </Button>
          </form>
        </div>

        {/* Links rápidos */}
        {isBarber && (
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 mb-5">
            <h2 className="font-bold text-gray-900 dark:text-white mb-3">Área do Barbeiro</h2>
            <div className="space-y-2">
              <button onClick={() => navigate('/dashboard')} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-left">
                <Scissors size={18} className="text-amber-500" />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Ir para o Dashboard</span>
              </button>
            </div>
          </div>
        )}

        {/* Logout */}
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 p-4 rounded-2xl border-2 border-red-200 dark:border-red-900/40 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors font-medium"
        >
          <LogOut size={18} />
          Sair da conta
        </button>
      </div>
    </div>
  );
}
