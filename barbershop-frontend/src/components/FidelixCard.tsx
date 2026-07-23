import { Stamp, ExternalLink } from 'lucide-react';

interface FidelixCardProps {
  fidelixUrl: string;
  accent?: string;
  className?: string;
}

function isSafeExternalUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export function FidelixCard({ fidelixUrl, accent = '#c9a35a', className = '' }: FidelixCardProps) {
  const canOpen = isSafeExternalUrl(fidelixUrl);

  return (
    <button
      type="button"
      disabled={!canOpen}
      onClick={() => { if (canOpen) window.open(fidelixUrl, '_blank', 'noopener,noreferrer'); }}
      className={`w-full flex items-center gap-3 p-4 rounded-2xl border transition-all hover:scale-[1.01] text-left disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      style={{ borderColor: 'rgba(255,255,255,0.08)', background: 'linear-gradient(135deg, rgba(255,255,255,0.04), rgba(255,255,255,0.01))' }}
    >
      <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${accent}1a` }}>
        <Stamp size={20} style={{ color: accent }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[9px] uppercase tracking-widest font-black text-zinc-500">Cartão fidelidade</p>
        <p className="text-sm font-bold text-white truncate">Fidelix</p>
      </div>
      <ExternalLink size={16} className="text-zinc-500 flex-shrink-0" />
    </button>
  );
}
