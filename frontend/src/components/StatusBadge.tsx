interface BadgeProps {
  value: string;
  className?: string;
}

const STYLES: Record<string, string> = {
  Critical: 'bg-rose-50 text-rose-700 border-rose-200',
  High: 'bg-amber-50 text-amber-700 border-amber-200',
  Medium: 'bg-sky-50 text-sky-700 border-sky-200',
  Low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Stockout Risk': 'bg-rose-50 text-rose-700 border-rose-200',
  'Reorder Soon': 'bg-amber-50 text-amber-700 border-amber-200',
  'Overstock Risk': 'bg-violet-50 text-violet-700 border-violet-200',
  Healthy: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Positive: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  Negative: 'bg-rose-50 text-rose-700 border-rose-200',
  Champions: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Loyal Customers': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'At Risk': 'bg-rose-50 text-rose-700 border-rose-200',
  'Cannot Lose Them': 'bg-amber-50 text-amber-700 border-amber-200',
  Hibernating: 'bg-slate-100 text-slate-600 border-slate-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Deferred: 'bg-amber-50 text-amber-700 border-amber-200',
  Dismissed: 'bg-slate-100 text-slate-600 border-slate-200',
  'Pending Review': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Collaborative: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Content Affinity': 'bg-cyan-50 text-cyan-700 border-cyan-200',
  Trending: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  SUCCESS: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Platinum: 'bg-violet-50 text-violet-700 border-violet-200',
  Gold: 'bg-amber-50 text-amber-700 border-amber-200',
  Silver: 'bg-slate-100 text-slate-700 border-slate-200',
  Standard: 'bg-slate-50 text-slate-500 border-slate-200',
};

export default function StatusBadge({ value, className = '' }: BadgeProps) {
  const style = STYLES[value] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${style} ${className}`}
    >
      {value}
    </span>
  );
}
