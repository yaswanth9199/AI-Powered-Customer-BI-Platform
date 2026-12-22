import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { Download, Search, Sparkles } from 'lucide-react';
import { api, fmtCurrency, fmtNumber } from '../api';
import ChartCard from '../components/ChartCard';
import InsightBanner from '../components/InsightBanner';
import StatusBadge from '../components/StatusBadge';

const COLORS = ['#4f46e5', '#10b981', '#06b6d4', '#f59e0b', '#ec4899', '#8b5cf6', '#f43f5e', '#64748b'];

interface CustomersPageProps {
  onSelectCustomerForRec: (customerId: string) => void;
}

export default function CustomersPage({ onSelectCustomerForRec }: CustomersPageProps) {
  const [data, setData] = useState<any>(null);
  const [segment, setSegment] = useState('All');
  const [clvTier, setClvTier] = useState('All');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      api.getCustomers({ segment, clv_tier: clvTier, search }).then(setData);
    }, 150);
    return () => clearTimeout(t);
  }, [segment, clvTier, search]);

  if (!data) {
    return <div className="py-20 text-center text-sm text-slate-500">Loading customer intelligence…</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Customers, RFM &amp; Lifetime Value</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            RFM quintile segments, K-Means behavioral clusters (silhouette {data.silhouette_score}), &amp; CLV estimation
          </p>
        </div>
        <a
          href="/api/export/customers"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-sm"
        >
          <Download className="w-3.5 h-3.5" />
          Export Customers CSV
        </a>
      </div>

      {/* Plain-English Takeaway */}
      <InsightBanner title="How to Read Customer Value" tone="indigo">
        Customers are grouped by <b>RFM</b> (how <b>R</b>ecently they bought, how <b>F</b>requently, and how much <b>M</b>oney they spend) plus expected <b>12-month CLV</b> (future profit per customer). Focus VIP perks on <b>Champions</b> and send win-back offers to <b>At Risk</b> accounts.
      </InsightBanner>

      {/* K-Means Clusters summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {data.clusters.map((cl: any, idx: number) => (
          <div key={cl.cluster_label} className="card p-4 border-t-4" style={{ borderTopColor: COLORS[idx % COLORS.length] }}>
            <div className="text-xs font-bold uppercase tracking-wide text-slate-500">{cl.cluster_label}</div>
            <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{fmtNumber(cl.customers)}</div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px] text-slate-600">
              <span>Avg Spend: <b>{fmtCurrency(cl.avg_spend)}</b></span>
              <span>Freq: <b>{cl.avg_freq}x</b></span>
              <span>Recency: <b>{cl.avg_recency}d</b></span>
              <span>12m CLV: <b>{fmtCurrency(cl.avg_clv_12m)}</b></span>
            </div>
          </div>
        ))}
      </div>

      {/* RFM Bar & Recency vs Monetary Scatter */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="RFM Segment Revenue Contribution" subtitle="Identify high-value Champions vs At-Risk revenue pools">
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.segments} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <YAxis type="category" dataKey="rfm_segment" width={120} tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v: any) => fmtCurrency(Number(v))} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Bar isAnimationActive={false} dataKey="total_revenue" name="Total Revenue" radius={[0, 8, 8, 0]}>
                  {data.segments.map((_: any, idx: number) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Recency vs. Monetary Value Map" subtitle="Bubble size represents purchase frequency (sample of 450 customers)">
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 15, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" dataKey="recency_days" name="Recency (days)" unit="d" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis type="number" dataKey="monetary" name="Spend ($)" tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `$${v}`} />
                <ZAxis type="number" dataKey="frequency" range={[28, 220]} name="Orders" />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  formatter={(v: any, n: string) => (n === 'Spend ($)' ? fmtCurrency(Number(v)) : v)}
                  contentStyle={{ borderRadius: 12, fontSize: 12 }}
                />
                <Scatter isAnimationActive={false} data={data.scatter} fill="#4f46e5" fillOpacity={0.55} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* CLV Tiers + Acquisition Channel Quality */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Customer Lifetime Value (CLV) Tiers" subtitle="12-month & 36-month discounted margin-weighted CLV">
          <div className="h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.clv_tiers}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="clv_tier" tick={{ fontSize: 12, fill: '#334155' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: any) => fmtCurrency(Number(v))} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Bar isAnimationActive={false} dataKey="total_clv_12m" name="12m CLV Pool" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                <Bar isAnimationActive={false} dataKey="total_clv_36m" name="36m CLV Pool" fill="#06b6d4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Acquisition Channel Quality" subtitle="Average 12m CLV & churn rate by signup channel">
          <div className="divide-y divide-slate-100 mt-1">
            {data.acquisition_channels.map((ch: any) => (
              <div key={ch.acquisition_channel} className="py-3 flex items-center justify-between text-xs">
                <div>
                  <div className="font-semibold text-slate-900">{ch.acquisition_channel}</div>
                  <div className="text-slate-500">{ch.customers} customers · avg spend {fmtCurrency(ch.avg_spend)}</div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-bold text-indigo-700">{fmtCurrency(ch.avg_clv_12m)} CLV</div>
                  <div className="text-slate-500">{ch.avg_churn_pct}% churn</div>
                </div>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Customer Directory Table */}
      <ChartCard
        title="Customer Directory & RFM Explorer"
        subtitle={`Showing ${data.customers.length} matching customer profiles`}
        right={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, ID, city…"
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
            <select
              value={segment}
              onChange={(e) => setSegment(e.target.value)}
              className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium bg-white"
            >
              <option value="All">All Segments</option>
              {data.segments.map((s: any) => (
                <option key={s.rfm_segment} value={s.rfm_segment}>{s.rfm_segment}</option>
              ))}
            </select>
            <select
              value={clvTier}
              onChange={(e) => setClvTier(e.target.value)}
              className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium bg-white"
            >
              <option value="All">All CLV Tiers</option>
              <option value="Platinum">Platinum</option>
              <option value="Gold">Gold</option>
              <option value="Silver">Silver</option>
              <option value="Standard">Standard</option>
            </select>
          </div>
        }
      >
        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full text-xs text-left">
            <thead className="sticky top-0 bg-white border-b border-slate-200 text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Region</th>
                <th className="py-2.5 px-3">RFM Segment</th>
                <th className="py-2.5 px-3 text-center">RFM</th>
                <th className="py-2.5 px-3 text-right">Recency</th>
                <th className="py-2.5 px-3 text-right">Orders</th>
                <th className="py-2.5 px-3 text-right">Spend</th>
                <th className="py-2.5 px-3 text-right">12m CLV</th>
                <th className="py-2.5 px-3">Churn Risk</th>
                <th className="py-2.5 px-3 text-right">Recs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.customers.map((c: any) => (
                <tr key={c.customer_id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-slate-900">{c.full_name}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{c.customer_id} · {c.city}</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">{c.region}</td>
                  <td className="py-2.5 px-3"><StatusBadge value={c.rfm_segment} /></td>
                  <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-700">{c.rfm_code}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{c.recency_days}d</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{c.frequency}</td>
                  <td className="py-2.5 px-3 text-right font-semibold tabular-nums">{fmtCurrency(c.monetary)}</td>
                  <td className="py-2.5 px-3 text-right font-semibold text-indigo-700 tabular-nums">{fmtCurrency(c.clv_12m)}</td>
                  <td className="py-2.5 px-3">
                    <StatusBadge value={c.churn_risk} />
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={() => onSelectCustomerForRec(c.customer_id)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-semibold text-[11px]"
                    >
                      <Sparkles className="w-3 h-3" />
                      Recs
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
