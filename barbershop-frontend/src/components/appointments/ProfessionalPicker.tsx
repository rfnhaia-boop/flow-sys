// Entrega 3, Bloco 2.15 — seletor de profissional compartilhado (chip row), pra não duplicar
// esse padrão de novo (já existia solto em DashboardPage/AgendaPage/BookingFlowModal).
interface ProfessionalOption {
  id: string;
  name: string;
  photoUrl?: string;
}

interface Props {
  professionals: ProfessionalOption[];
  value: string | null;
  onChange: (id: string | null) => void;
  allowNoneLabel?: string;
  disabled?: boolean;
}

export function ProfessionalPicker({ professionals, value, onChange, allowNoneLabel, disabled }: Props) {
  return (
    <div className="flex flex-wrap gap-2">
      {allowNoneLabel && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(null)}
          className="px-3 py-2 rounded-xl text-xs font-semibold transition-all disabled:opacity-40"
          style={{
            background: value === null ? 'rgba(217,169,73,0.15)' : 'rgba(255,255,255,0.04)',
            border: `1px solid ${value === null ? 'rgba(217,169,73,0.4)' : 'rgba(255,255,255,0.08)'}`,
            color: value === null ? '#f0b93f' : '#d4d4d8',
          }}
        >
          {allowNoneLabel}
        </button>
      )}
      {professionals.map(p => (
        <button
          key={p.id}
          type="button"
          disabled={disabled}
          onClick={() => onChange(p.id)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all disabled:opacity-40"
          style={{
            background: value === p.id ? 'rgba(217,169,73,0.15)' : 'rgba(255,255,255,0.04)',
            border: `1px solid ${value === p.id ? 'rgba(217,169,73,0.4)' : 'rgba(255,255,255,0.08)'}`,
            color: value === p.id ? '#f0b93f' : '#d4d4d8',
          }}
        >
          {p.photoUrl && <img src={p.photoUrl} alt="" className="w-5 h-5 rounded-full object-cover" />}
          {p.name}
        </button>
      ))}
      {professionals.length === 0 && (
        <p className="text-xs" style={{ color: 'var(--text-faint)' }}>Nenhum profissional cadastrado.</p>
      )}
    </div>
  );
}
