import { useEffect, useState } from 'react';
import { Check, Clock, Download, ShieldCheck, X } from 'lucide-react';
import { api } from '../api';
import StatusBadge from '../components/StatusBadge';

interface ActionsPageProps {
  onCountChange?: (pendingCount: number) => void;
}

export default function ActionsPage({ onCountChange }: ActionsPageProps) {
  const [actions, setActions] = useState<any[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState('All');

  const load = () => {
    api.getActions().then((rows) => {
      setActions(rows);
      onCountChange?.(rows.filter((r) => r.status === 'Pending Review').length);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const decide = async (actionId: string, status: string) => {
    await api.updateAction(actionId, status, notes[actionId] || '');
    load();
  };

  const filtered = actions.filter((a) => (filter === 'All' ? true : a.status === filter));
  const counts = {
    pending: actions.filter((a) => a.status === 'Pending Review').length,
    approved: actions.filter((a) => a.status === 'Approved').length,
    deferred: actions.filter((a) => a.status === 'Deferred').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Action Center &amp; Decision Queue</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            AI-generated business recommendations awaiting human review (no automated execution)
          </p>
        </div>
        <a
          href="/api/export/actions"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-sm"
        >
          <Download className="w-3.5 h-3.5" />
          Export Decisions CSV
        </a>
      </div>

      {/* Governance banner honoring Scope Exclusion */}
      <div className="rounded-2xl bg-indigo-50 border border-indigo-200 px-5 py-3.5 flex items-start gap-3 text-xs text-indigo-900">
        <ShieldCheck className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">Human-in-the-Loop Governance:</span> In line with platform scope, the AI-Powered Customer &amp; Business Intelligence Platform never executes financial transactions, processes real customer payments, or triggers automated business decisions without explicit manager approval.
        </div>
      </div>

      {/* Summary & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-3 text-xs">
          <div className="card px-4 py-2 font-semibold text-slate-700">
            Pending: <span className="text-indigo-700 tabular-nums">{counts.pending}</span>
          </div>
          <div className="card px-4 py-2 font-semibold text-slate-700">
            Approved: <span className="text-emerald-700 tabular-nums">{counts.approved}</span>
          </div>
          <div className="card px-4 py-2 font-semibold text-slate-700">
            Deferred: <span className="text-amber-700 tabular-nums">{counts.deferred}</span>
          </div>
        </div>
        <div className="flex gap-1 bg-white border border-slate-200 p-1 rounded-xl text-xs font-semibold">
          {['All', 'Pending Review', 'Approved', 'Deferred', 'Dismissed'].map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`px-3 py-1 rounded-lg ${filter === s ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Action Cards */}
      <div className="space-y-4">
        {filtered.map((a) => (
          <div key={a.action_id} className="card p-5">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
              <div className="space-y-2 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-mono text-slate-400">{a.action_id}</span>
                  <StatusBadge value={a.priority} />
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                    {a.category}
                  </span>
                  <StatusBadge value={a.status} />
                </div>
                <h3 className="text-base font-bold text-slate-900">{a.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{a.description}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs">
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                    <div className="text-[10px] font-semibold uppercase text-slate-500 mb-0.5">Analytical Evidence</div>
                    <div className="text-slate-700">{a.evidence}</div>
                  </div>
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-3">
                    <div className="text-[10px] font-semibold uppercase text-emerald-700 mb-0.5">Expected Business Impact</div>
                    <div className="text-emerald-900 font-medium">{a.expected_impact}</div>
                  </div>
                </div>
                <div className="text-[11px] text-slate-500">
                  Target KPI: <b className="text-slate-700">{a.target_metric}</b> · Owner: <b className="text-slate-700">{a.owner_role}</b>
                  {a.reviewed_at && <> · Reviewed: {a.reviewed_at}</>}
                </div>
              </div>

              {/* Human Review Controls */}
              <div className="lg:w-64 shrink-0 space-y-2.5">
                <input
                  value={notes[a.action_id] ?? a.reviewer_note ?? ''}
                  onChange={(e) => setNotes({ ...notes, [a.action_id]: e.target.value })}
                  placeholder="Optional reviewer note…"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() => decide(a.action_id, 'Approved')}
                    className="flex items-center justify-center gap-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve
                  </button>
                  <button
                    onClick={() => decide(a.action_id, 'Deferred')}
                    className="flex items-center justify-center gap-1 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    Defer
                  </button>
                  <button
                    onClick={() => decide(a.action_id, 'Dismissed')}
                    className="flex items-center justify-center gap-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                  >
                    <X className="w-3.5 h-3.5" />
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
