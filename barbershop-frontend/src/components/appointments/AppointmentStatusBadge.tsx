// Entrega 3, Bloco 2.15/2.16 — badge de status compartilhado entre Recepção e Minha Agenda.
// Cobre tanto o Status do agendamento quanto o OperationalStage derivado (chegou/na fila/chamado)
// com o mesmo visual consistente. Puramente apresentacional — não decide nada sobre papel/ação.
const STATUS_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  Pending:          { bg: 'rgba(77,158,255,0.08)',  text: '#4D9EFF', border: 'rgba(77,158,255,0.15)' },
  Confirmed:        { bg: 'rgba(77,158,255,0.08)',  text: '#4D9EFF', border: 'rgba(77,158,255,0.15)' },
  InProgress:       { bg: 'rgba(47,191,113,0.1)',   text: '#2FBF71', border: 'rgba(47,191,113,0.2)' },
  Completed:        { bg: 'rgba(55,138,221,0.08)',  text: '#378ADD', border: 'rgba(55,138,221,0.15)' },
  Cancelled:        { bg: 'rgba(239,68,68,0.08)',   text: '#ef4444', border: 'rgba(239,68,68,0.15)' },
  NoShow:           { bg: 'rgba(255,255,255,0.04)', text: '#a1a1aa', border: 'rgba(255,255,255,0.08)' },
  AwaitingArrival:  { bg: 'rgba(255,255,255,0.04)', text: '#a1a1aa', border: 'rgba(255,255,255,0.08)' },
  Waiting:          { bg: 'rgba(217,169,73,0.1)',   text: '#d9a949', border: 'rgba(217,169,73,0.2)' },
  Called:           { bg: 'rgba(217,169,73,0.16)',  text: '#f0b93f', border: 'rgba(217,169,73,0.3)' },
};

const STATUS_LABEL: Record<string, string> = {
  Pending: 'Pendente', Confirmed: 'Confirmado', InProgress: 'Em atendimento',
  Completed: 'Concluído', Cancelled: 'Cancelado', NoShow: 'Faltou',
  AwaitingArrival: 'Aguardando chegada', Waiting: 'Na fila', Called: 'Chamado',
};

export function AppointmentStatusBadge({ status, className = '' }: { status: string; className?: string }) {
  const style = STATUS_STYLES[status] ?? { bg: 'rgba(255,255,255,0.04)', text: '#a1a1aa', border: 'rgba(255,255,255,0.08)' };
  return (
    <span
      className={`inline-flex items-center text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded-lg border ${className}`}
      style={{ background: style.bg, color: style.text, borderColor: style.border }}
    >
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}
