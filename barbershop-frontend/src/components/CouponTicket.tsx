import Barcode from 'react-barcode';
import toast from 'react-hot-toast';
import type { UserCouponItem } from '../api/services';

const COUPON_THEME_COLORS: Record<string, string> = { orange: '#ff6b00', cyan: '#00d5ff', gold: '#c9a35a', pink: '#ec4899' };

export function CouponTicket({ uc, compact }: { uc: UserCouponItem; compact?: boolean }) {
  const c = uc.coupon;
  const themeColor = COUPON_THEME_COLORS[c.colorTheme] || '#10b981';
  const discountLabel = c.discountType === 0 ? `${c.discountValue.toFixed(0)}%` : c.discountType === 1 ? `R$${c.discountValue.toFixed(0)}` : c.discountType === 2 ? 'FREE' : 'VIP';

  return (
    <div
      className={`relative overflow-hidden flex rounded-2xl bg-[#121110]/95 border-2 shadow-[0_8px_24px_rgba(0,0,0,0.4)] w-full ${compact ? 'h-[100px]' : 'h-[130px]'}`}
      style={{ borderColor: themeColor }}
    >
      <div className="w-[62%] p-3 flex flex-col justify-between relative z-10 pl-4 min-w-0">
        <div className="flex flex-col min-w-0">
          <div className="flex justify-between items-start gap-2">
            <p className="text-[7px] text-zinc-500 font-extrabold uppercase tracking-widest mb-1">Clube de Vantagens</p>
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center border flex-shrink-0"
              style={{ borderColor: themeColor, background: `linear-gradient(135deg, ${themeColor}25, ${themeColor}05)` }}
            >
              <span className="text-[9px] text-white font-black tracking-tighter leading-none" style={{ textShadow: `0 0 8px ${themeColor}` }}>{discountLabel}</span>
            </div>
          </div>
          <h4 className="text-xs font-black text-white leading-tight tracking-tight uppercase truncate" style={{ color: themeColor }}>
            {c.title}
          </h4>
          {!compact && (
            <p className="text-[9px] text-zinc-400 mt-1 font-semibold leading-tight line-clamp-2">
              {c.description || 'Regras de utilização aparecerão aqui'}
            </p>
          )}
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(uc.uniqueCode); toast.success('Código copiado!'); }}
          className="mt-1 w-max px-3 py-1 rounded-full text-[8px] font-black tracking-widest border transition-all bg-white/5 hover:bg-white/10"
          style={{ borderColor: themeColor, color: themeColor }}
        >
          CÓDIGO
        </button>
      </div>

      <div className="absolute top-0 left-[62%] -translate-x-1/2 -translate-y-1/2 w-5 h-5 bg-[#0a0908] rounded-full border-b z-20" style={{ borderColor: themeColor }} />
      <div className="absolute bottom-0 left-[62%] -translate-x-1/2 translate-y-1/2 w-5 h-5 bg-[#0a0908] rounded-full border-t z-20" style={{ borderColor: themeColor }} />

      <div className="w-[38%] p-2 flex flex-col justify-center items-center border-l-2 border-dashed relative z-10 bg-zinc-950/40 min-w-0" style={{ borderColor: themeColor }}>
        <span className="text-[6px] text-zinc-500 font-mono tracking-widest font-bold mb-1">FLOW CODE</span>
        <div className="scale-[0.45] origin-center flex flex-col items-center">
          <div className="bg-white px-2 py-1 rounded">
            <Barcode value={uc.uniqueCode} width={1.5} height={30} displayValue={false} background="#ffffff" lineColor="#000000" />
          </div>
        </div>
        <span className="text-[8px] font-mono font-black tracking-widest text-center break-all px-1" style={{ color: themeColor }}>{uc.uniqueCode}</span>
      </div>
    </div>
  );
}
