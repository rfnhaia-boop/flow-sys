import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plug, X, ExternalLink, CheckCircle, AlertCircle, Loader2, Phone, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';

const EASE = [0.22, 1, 0.36, 1] as [number, number, number, number];

interface Integration {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  iconBg: string;
  features: string[];
  available: boolean;
  externalUrl?: string;
}

const INTEGRATIONS: Integration[] = [
  {
    id: 'newperks',
    name: 'NewPerks',
    description: 'Cartão fidelidade digital. Seus clientes acumulam selos e resgatam recompensas a cada visita.',
    icon: <span style={{ fontWeight: 700, fontSize: 16, color: '#fff' }}>NP</span>,
    iconBg: 'linear-gradient(135deg, #8b5cf6, #6d28d9)',
    features: ['QR code', 'Selos digitais', 'Recompensas'],
    available: true,
    externalUrl: 'https://fidelix.newflowsys.cloud',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp Business',
    description: 'Envie lembretes automáticos e confirmações de agendamento direto no WhatsApp.',
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#25d366" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21"/><path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1"/></svg>,
    iconBg: 'rgba(37,211,102,0.15)',
    features: ['Lembretes', 'Confirmação', 'Link direto'],
    available: true,
  },
  {
    id: 'pix',
    name: 'Pagamento PIX',
    description: 'Exiba sua chave PIX na página do seu negócio para receber pagamentos dos clientes.',
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#00bdbe" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>,
    iconBg: 'rgba(0,189,190,0.12)',
    features: ['Chave PIX', 'Copia e cola', 'Na sua página'],
    available: true,
  },
  {
    id: 'google-calendar',
    name: 'Google Agenda',
    description: 'Sincronize seus agendamentos do Flow com o Google Calendar automaticamente.',
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4285f4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
    iconBg: 'rgba(66,133,244,0.12)',
    features: ['Sync 2 vias', 'Automático'],
    available: true,
  },
];

const STORAGE_KEY = 'flow:connections';

type ConnectionData = Record<string, { value: string; label?: string; connectedAt: string }>;

function getConnections(): ConnectionData {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch { return {}; }
}

function saveConnection(id: string, value: string, label?: string) {
  const conns = getConnections();
  conns[id] = { value, label, connectedAt: new Date().toISOString() };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(conns));
}

function removeConnection(id: string) {
  const conns = getConnections();
  delete conns[id];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(conns));
}

const PIX_TYPES = [
  { value: 'cpf', label: 'CPF' },
  { value: 'phone', label: 'Telefone' },
  { value: 'email', label: 'E-mail' },
  { value: 'random', label: 'Chave aleatória' },
];

export function ConexoesPage() {
  const [connections, setConnections] = useState(getConnections);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [formValue, setFormValue] = useState('');
  const [formExtra, setFormExtra] = useState('cpf');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const openModal = (id: string) => {
    setConnectingId(id);
    setFormValue('');
    setFormExtra('cpf');
    setError('');
  };

  const closeModal = () => {
    setConnectingId(null);
    setFormValue('');
    setError('');
  };

  const handleConnectNewPerks = async () => {
    if (!formValue.trim()) {
      setError('Digite o slug do seu negócio no NewPerks');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`https://fidelix.newflowsys.cloud/api/lojista/by-slug/${formValue.trim().toLowerCase()}`);
      if (!res.ok) throw new Error('not_found');
      const data = await res.json();
      saveConnection('newperks', formValue.trim().toLowerCase(), data.nomeNegocio);
      setConnections(getConnections());
      closeModal();
      toast.success(`Conectado ao NewPerks — ${data.nomeNegocio || formValue}`);
    } catch {
      setError('Negócio não encontrado. Verifique o slug no painel do NewPerks.');
    } finally {
      setLoading(false);
    }
  };

  const handleConnectWhatsApp = () => {
    const cleaned = formValue.replace(/\D/g, '');
    if (cleaned.length < 10) {
      setError('Digite um número válido com DDD (ex: 11999999999)');
      return;
    }
    saveConnection('whatsapp', cleaned, formatPhone(cleaned));
    setConnections(getConnections());
    closeModal();
    toast.success('WhatsApp Business conectado');
  };

  const handleConnectPix = () => {
    if (!formValue.trim()) {
      setError('Digite sua chave PIX');
      return;
    }
    const pixLabel = PIX_TYPES.find(t => t.value === formExtra)?.label || 'PIX';
    saveConnection('pix', formValue.trim(), `${pixLabel}: ${formValue.trim()}`);
    setConnections(getConnections());
    closeModal();
    toast.success('Chave PIX configurada');
  };

  const handleConnectGoogle = () => {
    if (!formValue.trim() || !formValue.includes('@')) {
      setError('Digite um e-mail Google válido');
      return;
    }
    saveConnection('google-calendar', formValue.trim(), formValue.trim());
    setConnections(getConnections());
    closeModal();
    toast.success('Google Agenda conectado');
  };

  const handleSubmit = () => {
    if (connectingId === 'newperks') handleConnectNewPerks();
    else if (connectingId === 'whatsapp') handleConnectWhatsApp();
    else if (connectingId === 'pix') handleConnectPix();
    else if (connectingId === 'google-calendar') handleConnectGoogle();
  };

  const handleDisconnect = (id: string) => {
    removeConnection(id);
    setConnections(getConnections());
    toast.success('Conexão removida');
  };

  const isConnected = (id: string) => !!connections[id];
  const connectedCount = Object.keys(connections).length;

  return (
    <div className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
          className="flex items-center gap-4 mb-2"
        >
          <div
            className="flex items-center justify-center w-12 h-12 rounded-2xl"
            style={{ background: 'var(--gold-soft)', border: '1px solid var(--gold-line)' }}
          >
            <Plug className="w-6 h-6" style={{ color: 'var(--gold)' }} />
          </div>
          <div>
            <h1 className="text-2xl font-bold" style={{ color: 'var(--text)' }}>Conexões</h1>
            <p className="text-sm mt-0.5" style={{ color: 'var(--text-faint)' }}>
              Integre ferramentas ao seu negócio no Flow
            </p>
          </div>
        </motion.div>

        {/* Connected count */}
        {connectedCount > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-2 mt-4 mb-6 px-4 py-2.5 rounded-xl"
            style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)' }}
          >
            <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0" />
            <span className="text-sm text-green-400">
              {connectedCount} integração{connectedCount > 1 ? 'ões' : ''} ativa{connectedCount > 1 ? 's' : ''}
            </span>
          </motion.div>
        )}

        {/* Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
          {INTEGRATIONS.map((integration, i) => {
            const connected = isConnected(integration.id);
            const conn = connections[integration.id];

            return (
              <motion.div
                key={integration.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.07, duration: 0.5, ease: EASE }}
                className="rounded-2xl p-5 relative"
                style={{
                  background: 'var(--bg2)',
                  border: connected
                    ? '1px solid rgba(34,197,94,0.3)'
                    : '1px solid var(--gold-line)',
                }}
              >
                {/* Badge */}
                <span
                  className="absolute top-3 right-3 text-[10px] font-medium px-2.5 py-1 rounded-full uppercase tracking-wider"
                  style={
                    connected
                      ? { background: 'rgba(34,197,94,0.12)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.2)' }
                      : { background: 'rgba(34,197,94,0.12)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.2)' }
                  }
                >
                  {connected ? 'Conectado' : 'Disponível'}
                </span>

                {/* Icon */}
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center mb-3.5"
                  style={{ background: integration.iconBg }}
                >
                  {integration.icon}
                </div>

                {/* Info */}
                <h3 className="text-[15px] font-semibold mb-1" style={{ color: 'var(--text)' }}>
                  {integration.name}
                </h3>
                <p className="text-xs leading-relaxed mb-3" style={{ color: 'var(--text-faint)' }}>
                  {integration.description}
                </p>

                {/* Connected info */}
                {connected && conn?.label && (
                  <p className="text-xs mb-3 px-2.5 py-1.5 rounded-lg inline-block"
                    style={{ background: 'var(--bg3)', color: 'var(--text-muted)', border: '1px solid var(--line)' }}>
                    {conn.label}
                  </p>
                )}

                {/* Feature tags */}
                {!connected && (
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {integration.features.map(f => (
                      <span
                        key={f}
                        className="text-[10px] px-2 py-0.5 rounded-md"
                        style={{ background: 'var(--bg3)', color: 'var(--text-muted)', border: '1px solid var(--line)' }}
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                )}

                {/* Action */}
                {connected ? (
                  <div className="flex items-center gap-2 mt-1">
                    {integration.externalUrl && (
                      <a
                        href={integration.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-xl transition-colors"
                        style={{ background: 'var(--gold)', color: 'var(--bg)' }}
                      >
                        <ExternalLink size={13} /> Abrir painel
                      </a>
                    )}
                    <button
                      onClick={() => handleDisconnect(integration.id)}
                      className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl transition-colors"
                      style={{ color: '#f87171', border: '1px solid rgba(248,113,113,0.2)' }}
                    >
                      <X size={13} /> Desconectar
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => openModal(integration.id)}
                    className="flex items-center gap-1.5 text-xs font-semibold px-5 py-2.5 rounded-xl uppercase tracking-wider transition-colors"
                    style={{ background: 'var(--gold)', color: 'var(--bg)' }}
                  >
                    <Plug size={13} /> Conectar
                  </button>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Modal genérico de conexão */}
      <AnimatePresence>
        {connectingId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}
            onClick={closeModal}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="w-full max-w-md rounded-2xl p-6"
              style={{ background: 'var(--bg2)', border: '1px solid var(--gold-line)' }}
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{ background: INTEGRATIONS.find(i => i.id === connectingId)?.iconBg }}>
                    {INTEGRATIONS.find(i => i.id === connectingId)?.icon}
                  </div>
                  <div>
                    <h3 className="font-semibold" style={{ color: 'var(--text)' }}>
                      Conectar {INTEGRATIONS.find(i => i.id === connectingId)?.name}
                    </h3>
                    <p className="text-xs" style={{ color: 'var(--text-faint)' }}>
                      {connectingId === 'newperks' && 'Cartão fidelidade digital'}
                      {connectingId === 'whatsapp' && 'Mensagens e lembretes'}
                      {connectingId === 'pix' && 'Receba pagamentos'}
                      {connectingId === 'google-calendar' && 'Sincronize sua agenda'}
                    </p>
                  </div>
                </div>
                <button onClick={closeModal} className="p-1.5 rounded-lg" style={{ color: 'var(--text-faint)' }}>
                  <X size={18} />
                </button>
              </div>

              {/* NewPerks form */}
              {connectingId === 'newperks' && (
                <>
                  <div className="rounded-xl p-3.5 mb-5 text-xs leading-relaxed"
                    style={{ background: 'var(--gold-soft)', border: '1px solid var(--gold-line)', color: 'var(--text-muted)' }}>
                    Digite o <strong style={{ color: 'var(--gold)' }}>slug</strong> do seu negócio no NewPerks.
                    Você encontra no painel em <strong style={{ color: 'var(--gold)' }}>Configurações → QR Code</strong>.
                    <br />
                    Exemplo: <code style={{ color: 'var(--gold)', background: 'var(--bg3)', padding: '1px 6px', borderRadius: 4 }}>cafe-aroma</code>
                  </div>
                  <ModalInput
                    label="Slug do negócio"
                    placeholder="meu-negocio"
                    value={formValue}
                    onChange={v => { setFormValue(v); setError(''); }}
                    onSubmit={handleSubmit}
                    error={error}
                    loading={loading}
                  />
                </>
              )}

              {/* WhatsApp form */}
              {connectingId === 'whatsapp' && (
                <>
                  <div className="rounded-xl p-3.5 mb-5 text-xs leading-relaxed"
                    style={{ background: 'rgba(37,211,102,0.08)', border: '1px solid rgba(37,211,102,0.2)', color: 'var(--text-muted)' }}>
                    Digite seu número do <strong style={{ color: '#25d366' }}>WhatsApp Business</strong> com DDD.
                    Esse número será usado para lembretes automáticos e link direto na sua página.
                    <br />
                    Exemplo: <code style={{ color: '#25d366', background: 'var(--bg3)', padding: '1px 6px', borderRadius: 4 }}>11999999999</code>
                  </div>
                  <ModalInput
                    label="Número WhatsApp"
                    placeholder="11999999999"
                    value={formValue}
                    onChange={v => { setFormValue(v); setError(''); }}
                    onSubmit={handleSubmit}
                    error={error}
                    loading={loading}
                    type="tel"
                  />
                </>
              )}

              {/* PIX form */}
              {connectingId === 'pix' && (
                <>
                  <div className="rounded-xl p-3.5 mb-5 text-xs leading-relaxed"
                    style={{ background: 'rgba(0,189,190,0.08)', border: '1px solid rgba(0,189,190,0.2)', color: 'var(--text-muted)' }}>
                    Configure sua <strong style={{ color: '#00bdbe' }}>chave PIX</strong> para exibir na página do seu negócio.
                    Os clientes poderão copiar e fazer o pagamento diretamente.
                  </div>
                  <div className="mb-4">
                    <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
                      Tipo da chave
                    </label>
                    <div className="flex gap-2 flex-wrap">
                      {PIX_TYPES.map(t => (
                        <button
                          key={t.value}
                          onClick={() => { setFormExtra(t.value); setError(''); }}
                          className="text-xs font-medium px-3 py-1.5 rounded-lg transition-all"
                          style={{
                            background: formExtra === t.value ? 'var(--gold)' : 'var(--bg3)',
                            color: formExtra === t.value ? 'var(--bg)' : 'var(--text-muted)',
                            border: `1px solid ${formExtra === t.value ? 'var(--gold)' : 'var(--line)'}`,
                          }}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <ModalInput
                    label="Chave PIX"
                    placeholder={
                      formExtra === 'cpf' ? '000.000.000-00' :
                      formExtra === 'phone' ? '11999999999' :
                      formExtra === 'email' ? 'seu@email.com' :
                      'xxxxx-xxxx-xxxx-xxxx'
                    }
                    value={formValue}
                    onChange={v => { setFormValue(v); setError(''); }}
                    onSubmit={handleSubmit}
                    error={error}
                    loading={loading}
                    type={formExtra === 'email' ? 'email' : 'text'}
                  />
                </>
              )}

              {/* Google Calendar form */}
              {connectingId === 'google-calendar' && (
                <>
                  <div className="rounded-xl p-3.5 mb-5 text-xs leading-relaxed"
                    style={{ background: 'rgba(66,133,244,0.08)', border: '1px solid rgba(66,133,244,0.2)', color: 'var(--text-muted)' }}>
                    Digite o <strong style={{ color: '#4285f4' }}>e-mail Google</strong> da conta que deseja sincronizar.
                    Os agendamentos do Flow serão adicionados automaticamente à sua agenda.
                  </div>
                  <ModalInput
                    label="E-mail Google"
                    placeholder="seu@gmail.com"
                    value={formValue}
                    onChange={v => { setFormValue(v); setError(''); }}
                    onSubmit={handleSubmit}
                    error={error}
                    loading={loading}
                    type="email"
                  />
                </>
              )}

              {/* Actions */}
              <div className="flex gap-3 mt-5">
                <button
                  onClick={handleSubmit}
                  disabled={loading}
                  className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-colors disabled:opacity-60"
                  style={{ background: 'var(--gold)', color: 'var(--bg)' }}
                >
                  {loading ? (
                    <><Loader2 size={16} className="animate-spin" /> Verificando...</>
                  ) : (
                    <><Plug size={15} /> Conectar</>
                  )}
                </button>
                <button
                  onClick={closeModal}
                  className="px-5 py-3 rounded-xl text-sm font-medium transition-colors"
                  style={{ color: 'var(--text-faint)', border: '1px solid var(--line)' }}
                >
                  Cancelar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ModalInput({ label, placeholder, value, onChange, onSubmit, error, loading, type = 'text' }: {
  label: string; placeholder: string; value: string;
  onChange: (v: string) => void; onSubmit: () => void;
  error: string; loading: boolean; type?: string;
}) {
  return (
    <div>
      <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>
        {label}
      </label>
      <input
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && !loading) onSubmit(); }}
        placeholder={placeholder}
        type={type}
        autoFocus
        className="w-full px-4 py-3 rounded-xl outline-none transition-all text-sm"
        style={{
          background: 'var(--bg3)',
          border: error ? '1px solid #f87171' : '1px solid var(--line)',
          color: 'var(--text)',
        }}
      />
      {error && (
        <div className="flex items-center gap-1.5 mt-2 text-xs text-red-400">
          <AlertCircle size={13} />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

function formatPhone(num: string): string {
  if (num.length === 11) return `(${num.slice(0,2)}) ${num.slice(2,7)}-${num.slice(7)}`;
  if (num.length === 10) return `(${num.slice(0,2)}) ${num.slice(2,6)}-${num.slice(6)}`;
  return num;
}
