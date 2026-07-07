import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, CheckCircle, Eye, EyeOff } from 'lucide-react';
import { api } from '../../api/client';
import { Button } from '../../components/ui/Button';
import toast from 'react-hot-toast';

export function AdminSolicitarPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', reason: '' });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm) { toast.error('As senhas não coincidem.'); return; }
    if (form.password.length < 8) { toast.error('A senha deve ter ao menos 8 caracteres.'); return; }
    setLoading(true);
    try {
      await api.post('/admin/auth/request', {
        name: form.name,
        email: form.email,
        password: form.password,
        reason: form.reason || null,
      });
      setSent(true);
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? err?.response?.data ?? 'Erro ao enviar solicitação.';
      toast.error(typeof msg === 'string' ? msg : 'Erro ao enviar solicitação.');
    } finally {
      setLoading(false);
    }
  };

  if (sent) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center px-4">
      <div className="bg-gray-900 border border-gray-800 rounded-3xl p-10 max-w-md w-full text-center">
        <div className="w-16 h-16 bg-green-500/10 border border-green-500/20 rounded-2xl flex items-center justify-center mx-auto mb-5">
          <CheckCircle className="w-8 h-8 text-green-400" />
        </div>
        <h2 className="text-2xl font-extrabold text-white mb-3">Solicitação enviada!</h2>
        <p className="text-gray-400 text-sm mb-6">
          Sua solicitação foi recebida e está aguardando aprovação de um administrador.
          Você receberá acesso assim que for aprovado.
        </p>
        <Link to="/admin/login" className="block w-full bg-amber-500 hover:bg-amber-600 text-white font-bold py-3 rounded-xl transition-colors text-center">
          Ir para o login
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-amber-500/10 border border-amber-500/20 rounded-2xl mb-4">
            <Shield className="w-8 h-8 text-amber-400" />
          </div>
          <h1 className="text-2xl font-extrabold text-white">Solicitar acesso admin</h1>
          <p className="text-gray-500 text-sm mt-1">Sua solicitação será analisada por um administrador</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-gray-900 border border-gray-800 rounded-3xl p-8 space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-2">Nome completo *</label>
            <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="Seu nome" required
              className="w-full px-4 py-3 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-2">E-mail *</label>
            <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              placeholder="seu@email.com" required
              className="w-full px-4 py-3 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-2">Senha *</label>
            <div className="relative">
              <input type={showPw ? 'text' : 'password'} value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                placeholder="Mínimo 8 caracteres" required minLength={8}
                className="w-full px-4 py-3 pr-11 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm" />
              <button type="button" onClick={() => setShowPw(s => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-2">Confirmar senha *</label>
            <input type="password" value={form.confirm}
              onChange={e => setForm(f => ({ ...f, confirm: e.target.value }))}
              placeholder="Repita a senha" required
              className="w-full px-4 py-3 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-2">Motivo da solicitação</label>
            <textarea value={form.reason} onChange={e => setForm(f => ({ ...f, reason: e.target.value }))}
              rows={3} placeholder="Por que você precisa de acesso administrativo?"
              className="w-full px-4 py-3 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm resize-none" />
          </div>

          <Button type="submit" loading={loading} className="w-full" size="lg">
            Enviar solicitação
          </Button>
        </form>

        <div className="text-center mt-5">
          <Link to="/admin/login" className="text-gray-600 hover:text-gray-400 text-sm transition-colors">
            Já tenho acesso → Entrar
          </Link>
        </div>
      </div>
    </div>
  );
}
