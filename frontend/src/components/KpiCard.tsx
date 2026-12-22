import { ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import InfoTip from './InfoTip';

interface KpiCardProps {
  label: string;
  value: string;
  sublabel?: string;
  trend?: number | null;
  trendLabel?: string;
  tooltip?: string;
  icon: ReactNode;
  accent?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'cyan' | 'violet';
  onClick?: () => void;
}

const ACCENT_MAP: Record<string, string> = {
  indigo: 'bg-indigo-50 text-indigo-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  rose: 'bg-rose-50 text-rose-600',
  cyan: 'bg-cyan-50 text-cyan-600',
  violet: 'bg-violet-50 text-violet-600',
};

export default function KpiCard({
  label,
  value,
  sublabel,
  trend,
  trendLabel,
  tooltip,
  icon,
  accent = 'indigo',
  onClick,
}: KpiCardProps) {
  const isPos = (trend ?? 0) >= 0;
  return (
    <div
      onClick={onClick}
      className={`card p-4 xl:p-5 flex flex-col justify-between transition-all ${onClick ? 'cursor-pointer hover:border-indigo-300 hover:shadow-md' : ''}`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 leading-snug">
            {label}
            {tooltip && <InfoTip text={tooltip} />}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">{value}</p>
        </div>
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${ACCENT_MAP[accent]}`}>
          {icon}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-snug">
        {trend != null && (
          <span
            className={`inline-flex items-center gap-0.5 font-semibold px-1.5 py-0.5 rounded-md tabular-nums shrink-0 ${
              isPos ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
            }`}
          >
            {isPos ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
            {Math.abs(trend).toFixed(1)}%
          </span>
        )}
        <span className="text-slate-500">{trendLabel || sublabel || ''}</span>
      </div>
    </div>
  );
}
