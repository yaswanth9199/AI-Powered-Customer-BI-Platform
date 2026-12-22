import { ReactNode } from 'react';
import {
  BarChart3,
  Bot,
  CheckCircle2,
  Database,
  HeartPulse,
  LayoutDashboard,
  MessageSquareText,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { PageId } from '../types';

interface LayoutProps {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
  onOpenCopilot: () => void;
  pendingActions?: number;
  stockoutCount?: number;
  children: ReactNode;
}

const NAV_GROUPS: {
  label: string;
  items: { id: PageId; label: string; icon: any; badgeKey?: 'actions' | 'stockout' }[];
}[] = [
  {
    label: 'Intelligence',
    items: [
      { id: 'overview', label: 'Executive Overview', icon: LayoutDashboard },
      { id: 'sales', label: 'Sales & Revenue', icon: BarChart3 },
      { id: 'customers', label: 'Customers & RFM', icon: Users },
    ],
  },
  {
    label: 'Predictive AI',
    items: [
      { id: 'churn', label: 'Churn Prediction', icon: HeartPulse },
      { id: 'forecasting', label: 'Demand & Forecast', icon: TrendingUp, badgeKey: 'stockout' },
      { id: 'reviews', label: 'Review Sentiment', icon: MessageSquareText },
      { id: 'personalization', label: 'Recommendations', icon: Sparkles },
    ],
  },
  {
    label: 'Governance & Data',
    items: [
      { id: 'actions', label: 'Action Center', icon: CheckCircle2, badgeKey: 'actions' },
      { id: 'datahub', label: 'Data Hub & SQL', icon: Database },
    ],
  },
];

export default function Layout({
  activePage,
  onSelectPage,
  onOpenCopilot,
  pendingActions = 0,
  stockoutCount = 0,
  children,
}: LayoutProps) {
  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 bg-slate-950 text-slate-200 flex flex-col border-r border-slate-800/80 sticky top-0 h-screen">
        {/* Brand */}
        <div className="px-5 py-5 flex items-center gap-3 border-b border-slate-800/80">
          <div className="w-9 h-9 shrink-0 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-[12.5px] font-bold tracking-tight text-white leading-tight">
              AI-Powered Customer &amp; Business Intelligence Platform
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activePage === item.id;
                  const badgeVal =
                    item.badgeKey === 'actions'
                      ? pendingActions
                      : item.badgeKey === 'stockout'
                      ? stockoutCount
                      : 0;
                  return (
                    <button
                      key={item.id}
                      onClick={() => onSelectPage(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-medium transition-all ${
                        active
                          ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/40'
                          : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {badgeVal > 0 && (
                        <span
                          className={`ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                            active
                              ? 'bg-white/20 text-white'
                              : item.badgeKey === 'stockout'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {badgeVal}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Copilot CTA in sidebar */}
        <div className="p-3 border-t border-slate-800/80">
          <button
            onClick={onOpenCopilot}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-[13px] font-semibold shadow-lg shadow-indigo-900/40 transition-all"
          >
            <Bot className="w-4 h-4" />
            Ask AI Copilot
          </button>
          <p className="mt-2.5 text-[10px] text-center text-slate-500 leading-snug">
            Human-in-the-loop analytics.<br />Advisory insights only.
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <main className="flex-1 px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
