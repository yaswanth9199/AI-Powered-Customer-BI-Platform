import { ReactNode } from 'react';
import { Lightbulb } from 'lucide-react';

interface InsightBannerProps {
  title: string;
  children: ReactNode;
  action?: { label: string; onClick: () => void };
  tone?: 'indigo' | 'emerald' | 'amber' | 'rose';
}

const TONE_MAP = {
  indigo: {
    wrap: 'bg-indigo-50/80 border-indigo-200/90 text-indigo-950',
    icon: 'bg-indigo-600 text-white',
    btn: 'bg-indigo-600 hover:bg-indigo-500 text-white',
  },
  emerald: {
    wrap: 'bg-emerald-50/80 border-emerald-200/90 text-emerald-950',
    icon: 'bg-emerald-600 text-white',
    btn: 'bg-emerald-600 hover:bg-emerald-500 text-white',
  },
  amber: {
    wrap: 'bg-amber-50/80 border-amber-200/90 text-amber-950',
    icon: 'bg-amber-500 text-white',
    btn: 'bg-amber-600 hover:bg-amber-500 text-white',
  },
  rose: {
    wrap: 'bg-rose-50/80 border-rose-200/90 text-rose-950',
    icon: 'bg-rose-600 text-white',
    btn: 'bg-rose-600 hover:bg-rose-500 text-white',
  },
};

export default function InsightBanner({
  title,
  children,
  action,
  tone = 'indigo',
}: InsightBannerProps) {
  const s = TONE_MAP[tone];
  return (
    <div className={`rounded-2xl border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${s.wrap}`}>
      <div className="flex items-start gap-3 min-w-0">
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${s.icon}`}>
          <Lightbulb className="w-4 h-4" />
        </div>
        <div className="text-[13px] leading-relaxed min-w-0">
          <span className="font-bold mr-1.5">{title}:</span>
          <span className="opacity-90">{children}</span>
        </div>
      </div>
      {action && (
        <button
          onClick={action.onClick}
          className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold shadow-sm transition-colors ${s.btn}`}
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
