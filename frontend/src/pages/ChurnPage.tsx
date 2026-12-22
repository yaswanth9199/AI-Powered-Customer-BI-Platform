import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, Download, ShieldAlert, Sparkles } from 'lucide-react';
import { api, fmtCurrency, fmtNumber } from '../api';
import ChartCard from '../components/ChartCard';
import InsightBanner from '../components/InsightBanner';
import KpiCard from '../components/KpiCard';
import StatusBadge from '../components/StatusBadge';

const RISK_COLORS: Record<string, string> = {
  Critical: '#e11d48',
  High: '#f59e0b',
  Medium: '#0ea5e9',
  Low: '#10b981',
};

interface ChurnPageProps {
  onSelectCustomerForRec: (customerId: string) => void;
}

export default function ChurnPage({ onSelectCustomerForRec }: ChurnPageProps) {
  const [data, setData] = useState<any>(null);
  const [risk, setRisk] = useState('All');
  const [region, setRegion] = useState('All');

  useEffect(() => {
    api.getChurn({ risk, region }).then(setData);
  }, [risk, region]);

  if (!data) {
    return <div className="py-20 text-center text-sm text-slate-500">Loading churn ML predictions…</div>;
  }

  const mm = data.model_metrics || {};
  const cm: number[][] = mm.confusion_matrix || [[0, 0], [0, 0]];
  const highRisk = data.distribution
    .filter((d: any) => d.churn_risk === 'Critical' || d.churn_risk === 'High')
    .reduce((acc: any, d: any) => ({ cnt: acc.cnt + d.customers, rev: acc.rev + d.revenue_at_risk }), { cnt: 0, rev: 0 });
  const topDriver = mm.feature_importances?.[0]?.feature || 'Days Since Last Order';
  const topRegion = data.by_region?.[0];
  const featData = (mm.feature_importances || []).slice(0, 8).map((f: any) => ({
    ...f,
    pct: Number((f.importance * 100).toFixed(1)),
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Customer Churn Prediction</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Spots customers who are likely to stop buying — so your team can reach out before losing them
          </p>
        </div>
        <a
          href="/api/export/churn"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-sm"
        >
          <Download className="w-3.5 h-3.5" />
          Export Churn List CSV
        </a>
      </div>

      {/* Plain-English Takeaway */}
      <InsightBanner title="What This Means" tone="rose">
        <b>{fmtNumber(highRisk.cnt)} customers</b> ({fmtCurrency(highRisk.rev, true)} past spend) are at{' '}
        <b>High or Critical risk</b> of leaving. The strongest warning signal is <b>{topDriver}</b>
        {topRegion ? (
          <>
            , and <b>{topRegion.region}</b> has the highest average risk ({topRegion.avg_churn_pct}%).
          </>
        ) : '.'}{' '}
        Click <b>Offer</b> on any customer below to generate a personalized win-back product recommendation.
      </InsightBanner>

      {/* Model KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="At-Risk Customers"
          tooltip="Customers with a 50% or higher predicted probability of stopping purchases."
          value={fmtNumber(highRisk.cnt)}
          sublabel={`${fmtCurrency(highRisk.rev, true)} past revenue exposed`}
          icon={<AlertTriangle className="w-5 h-5" />}
          accent="rose"
        />
        <KpiCard
          label="Model Accuracy (AUC)"
          tooltip="ROC-AUC measures how reliably the AI separates likely churners from loyal customers (1.00 is perfect, 0.50 is guessing)."
          value={mm.roc_auc ? `${(mm.roc_auc * 100).toFixed(1)}%` : '—'}
          sublabel={`F1: ${mm.f1 ? mm.f1.toFixed(2) : '—'} · Catches ${mm.recall ? (mm.recall * 100).toFixed(0) : '—'}% of churners`}
          icon={<Activity className="w-5 h-5" />}
          accent="indigo"
        />
        <KpiCard
          label="Flag Precision"
          tooltip="Out of every 100 customers the model flags as churning, how many actually churn."
          value={mm.precision ? `${(mm.precision * 100).toFixed(1)}%` : '—'}
          sublabel="Low false-alarm rate for campaigns"
          icon={<ShieldAlert className="w-5 h-5" />}
          accent="emerald"
        />
        <KpiCard
          label="Overall Churn Rate"
          tooltip="Share of customers inactive for 95+ days or showing strong disengagement signals."
          value={`${mm.churn_rate_pct ?? 0}%`}
          sublabel={`Tested on ${fmtNumber(mm.test_size)} unseen accounts`}
          icon={<AlertTriangle className="w-5 h-5" />}
          accent="amber"
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard
          title="Top Churn Warning Signals"
          subtitle="Relative weight each behavior plays in the AI model"
          tooltip="Higher % means this factor has a bigger impact on whether the AI flags a customer as likely to leave."
        >
          <div className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={featData} layout="vertical" margin={{ top: 5, right: 38, left: 6, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" unit="%" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="feature" width={128} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v: any) => `${v}%`} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Bar isAnimationActive={false} dataKey="pct" name="Importance" fill="#4f46e5" radius={[0, 6, 6, 0]} barSize={18}>
                  <LabelList dataKey="pct" position="right" formatter={(v: number) => `${v}%`} style={{ fontSize: 10, fill: '#334155', fontWeight: 600 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Customers by Risk Tier"
          subtitle="Number of accounts & historical spend per risk level"
        >
          <div className="h-[205px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={data.distribution} margin={{ top: 18, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="churn_risk" tick={{ fontSize: 12, fill: '#334155' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Bar isAnimationActive={false} dataKey="customers" name="Customers" radius={[8, 8, 0, 0]} barSize={42}>
                  {data.distribution.map((d: any) => (
                    <Cell key={d.churn_risk} fill={RISK_COLORS[d.churn_risk] || '#64748b'} />
                  ))}
                  <LabelList dataKey="customers" position="top" style={{ fontSize: 11, fill: '#334155', fontWeight: 700 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-2 text-xs">
            {data.distribution.map((d: any) => (
              <div key={d.churn_risk} className="bg-slate-50 rounded-xl p-2 flex justify-between items-center">
                <StatusBadge value={d.churn_risk} />
                <span className="font-semibold tabular-nums text-slate-700">{fmtCurrency(d.revenue_at_risk, true)}</span>
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard
          title="AI Scorecard & Regional Risk"
          subtitle="How accurate the predictions were on unseen test customers"
        >
          <div className="grid grid-cols-2 gap-2 text-center mb-4">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5">
              <div className="text-[10px] font-semibold uppercase text-emerald-700">Correctly Active</div>
              <div className="text-xl font-bold text-emerald-900 tabular-nums mt-0.5">{cm[0]?.[0] ?? 0}</div>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5">
              <div className="text-[10px] font-semibold uppercase text-amber-700">False Alarm</div>
              <div className="text-xl font-bold text-amber-900 tabular-nums mt-0.5">{cm[0]?.[1] ?? 0}</div>
            </div>
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5">
              <div className="text-[10px] font-semibold uppercase text-rose-700">Missed Churn</div>
              <div className="text-xl font-bold text-rose-900 tabular-nums mt-0.5">{cm[1]?.[0] ?? 0}</div>
            </div>
            <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-2.5">
              <div className="text-[10px] font-semibold uppercase text-indigo-700">Caught Churn</div>
              <div className="text-xl font-bold text-indigo-900 tabular-nums mt-0.5">{cm[1]?.[1] ?? 0}</div>
            </div>
          </div>
          <div className="space-y-2 text-xs">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Avg Churn Risk by Region</div>
            {data.by_region.map((r: any) => (
              <div key={r.region} className="flex items-center gap-2">
                <span className="w-16 font-medium text-slate-700">{r.region}</span>
                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-rose-500 rounded-full" style={{ width: `${Math.min(100, r.avg_churn_pct * 2.2)}%` }} />
                </div>
                <span className="w-11 text-right font-semibold tabular-nums">{r.avg_churn_pct}%</span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Explainable Churn Queue */}
      <ChartCard
        title="Retention Target Queue (Who to Contact First)"
        subtitle="Sorted by highest churn probability — with plain-English reasons why each customer is at risk"
        right={
          <div className="flex items-center gap-2">
            <select
              value={risk}
              onChange={(e) => setRisk(e.target.value)}
              className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium bg-white"
            >
              <option value="All">All Risk Levels</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium bg-white"
            >
              <option value="All">All Regions</option>
              {['North', 'South', 'East', 'West', 'Central'].map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
        }
      >
        <div className="overflow-x-auto max-h-[430px]">
          <table className="w-full text-xs text-left">
            <thead className="sticky top-0 bg-white border-b border-slate-200 text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Region</th>
                <th className="py-2.5 px-3 text-right">Risk %</th>
                <th className="py-2.5 px-3">Tier</th>
                <th className="py-2.5 px-3 text-right">Last Order</th>
                <th className="py-2.5 px-3 text-right">Past Spend</th>
                <th className="py-2.5 px-3">Why They May Leave</th>
                <th className="py-2.5 px-3 text-right">Next Step</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.customers.map((c: any) => (
                <tr key={c.customer_id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-slate-900">{c.full_name}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{c.customer_id} · {c.rfm_segment}</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">{c.region}</td>
                  <td className="py-2.5 px-3 text-right font-bold tabular-nums text-slate-900">{c.churn_pct}%</td>
                  <td className="py-2.5 px-3"><StatusBadge value={c.churn_risk} /></td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{c.recency_days}d ago</td>
                  <td className="py-2.5 px-3 text-right font-semibold tabular-nums">{fmtCurrency(c.monetary)}</td>
                  <td className="py-2.5 px-3">
                    <div className="flex flex-wrap gap-1">
                      {(c.drivers || []).map((dr: string) => (
                        <span key={dr} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px]">
                          {dr}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={() => onSelectCustomerForRec(c.customer_id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-semibold text-[11px]"
                    >
                      <Sparkles className="w-3 h-3" />
                      Offer
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}
