import { ReactNode } from 'react';
import InfoTip from './InfoTip';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  tooltip?: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}

export default function ChartCard({ title, subtitle, tooltip, right, children, className = '' }: ChartCardProps) {
  return (
    <section className={`card p-5 flex flex-col ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-slate-900 leading-snug flex items-center flex-wrap">
            <span>{title}</span>
            {tooltip && <InfoTip text={tooltip} />}
          </h3>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        {right && <div className="shrink-0">{right}</div>}
      </div>
      <div className="flex-1 min-h-0 min-w-0">{children}</div>
    </section>
  );
}
