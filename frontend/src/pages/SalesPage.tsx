import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { api, fmtCurrency, fmtNumber } from '../api';
import ChartCard from '../components/ChartCard';
import InsightBanner from '../components/InsightBanner';

const COLORS = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#8b5cf6'];

export default function SalesPage() {
  const [data, setData] = useState<any>(null);
  const [sortBy, setSortBy] = useState<'revenue' | 'profit' | 'margin_pct' | 'returns_count'>('revenue');

  useEffect(() => {
    api.getSales().then(setData);
  }, []);

  if (!data) {
    return <div className="py-20 text-center text-sm text-slate-500">Loading sales analytics…</div>;
  }

  const sortedProducts = [...data.products].sort((a, b) => (b[sortBy] ?? 0) - (a[sortBy] ?? 0));

  // Build Region x Category lookup
  const regions: string[] = Array.from(new Set(data.region_category.map((r: any) => r.region)));
  const cats: string[] = Array.from(new Set(data.region_category.map((r: any) => r.category)));
  const rcMap: Record<string, number> = {};
  let maxRc = 1;
  data.region_category.forEach((r: any) => {
    rcMap[`${r.region}__${r.category}`] = r.revenue;
    if (r.revenue > maxRc) maxRc = r.revenue;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Sales &amp; Revenue Intelligence</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Growth rates, seasonal patterns, conversion funnel, payment mix &amp; product profitability
          </p>
        </div>
        <a
          href="/api/export/forecast"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-sm"
        >
          <Download className="w-3.5 h-3.5" />
          Export Sales CSV
        </a>
      </div>

      {/* Plain-English Takeaway */}
      <InsightBanner title="Sales Takeaway" tone="indigo">
        {data.channels?.[0] && (
          <>
            <b>{data.channels[0].channel}</b> is your top sales channel ({fmtCurrency(data.channels[0].revenue, true)}).{' '}
          </>
        )}
        Peak shopping happens in Q4 (<b>Oct–Dec</b>). Use the product profitability table below to spot high-margin winners vs. items with high return counts.
      </InsightBanner>

      {/* Monthly Revenue + MoM Growth */}
      <ChartCard title="Monthly Revenue & MoM Growth %" subtitle="Revenue bars with month-over-month growth trajectory">
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data.monthly} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip
                formatter={(v: any, name: string) =>
                  name === 'Revenue' ? fmtCurrency(Number(v)) : `${v}%`
                }
                contentStyle={{ borderRadius: 12, fontSize: 12 }}
              />
              <Bar isAnimationActive={false} yAxisId="left" dataKey="revenue" name="Revenue" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              <Line isAnimationActive={false} yAxisId="right" type="monotone" dataKey="mom_growth_pct" name="MoM Growth %" stroke="#10b981" strokeWidth={2.2} dot={{ r: 2.5 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* Seasonality, Channels, Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard title="Seasonal Sales Pattern" subtitle="Average monthly revenue across historical years">
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.seasonality}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month_label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: any) => fmtCurrency(Number(v))} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Bar isAnimationActive={false} dataKey="avg_revenue" name="Avg Revenue" fill="#06b6d4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Sales Channel Mix" subtitle="Revenue share by ordering channel">
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie isAnimationActive={false} data={data.channels} dataKey="revenue" nameKey="channel" cx="50%" cy="50%" innerRadius={52} outerRadius={86} paddingAngle={3}>
                  {data.channels.map((_: any, i: number) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: any) => fmtCurrency(Number(v))} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-1 text-xs">
            {data.channels.map((c: any, i: number) => (
              <div key={c.channel} className="flex items-center gap-1.5 truncate">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                <span className="text-slate-600 truncate">{c.channel}</span>
                <span className="ml-auto font-semibold text-slate-900 tabular-nums">{fmtCurrency(c.revenue, true)}</span>
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard title="Web Conversion Funnel" subtitle="Clickstream sessions from page view to order">
          <div className="space-y-3 mt-2">
            {data.funnel.map((step: any, idx: number) => {
              const base = data.funnel[0]?.sessions || 1;
              const pct = (step.sessions / base) * 100;
              return (
                <div key={step.stage}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-700">{step.stage}</span>
                    <span className="text-slate-500 tabular-nums">
                      {fmtNumber(step.sessions)} ({pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(4, pct)}%`,
                        background: COLORS[idx % COLORS.length],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </ChartCard>
      </div>

      {/* Region x Category Heatmap */}
      <ChartCard title="Regional × Category Revenue Heatmap" subtitle="Spot geographic whitespace & top-performing category hubs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-separate border-spacing-1.5">
            <thead>
              <tr>
                <th className="text-left text-slate-500 font-semibold px-2 py-1">Region</th>
                {cats.map((c) => (
                  <th key={c} className="text-center text-slate-600 font-semibold px-2 py-1 whitespace-nowrap">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {regions.map((r) => (
                <tr key={r}>
                  <td className="font-semibold text-slate-800 px-2 py-2">{r}</td>
                  {cats.map((c) => {
                    const val = rcMap[`${r}__${c}`] || 0;
                    const alpha = Math.max(0.08, Math.min(0.92, val / maxRc));
                    return (
                      <td
                        key={c}
                        className="text-center rounded-lg px-3 py-2.5 font-semibold tabular-nums"
                        style={{
                          backgroundColor: `rgba(79, 70, 229, ${alpha})`,
                          color: alpha > 0.52 ? '#fff' : '#1e293b',
                        }}
                      >
                        {fmtCurrency(val, true)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      {/* Product Profitability Table */}
      <ChartCard
        title="Product Profitability & Return Analysis"
        subtitle="Sort to identify high-performing winners and underperforming margin leaks"
        right={
          <div className="flex gap-1 bg-slate-100 p-1 rounded-xl text-[11px] font-semibold">
            {[
              ['revenue', 'Revenue'],
              ['profit', 'Profit'],
              ['margin_pct', 'Margin %'],
              ['returns_count', 'Returns'],
            ].map(([k, lbl]) => (
              <button
                key={k}
                onClick={() => setSortBy(k as any)}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  sortBy === k ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        }
      >
        <div className="overflow-x-auto max-h-[380px]">
          <table className="w-full text-xs text-left">
            <thead className="sticky top-0 bg-white border-b border-slate-200 text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3">Product</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3 text-right">Price</th>
                <th className="py-2.5 px-3 text-right">Units</th>
                <th className="py-2.5 px-3 text-right">Revenue</th>
                <th className="py-2.5 px-3 text-right">Profit</th>
                <th className="py-2.5 px-3 text-right">Margin</th>
                <th className="py-2.5 px-3 text-right">Returns</th>
                <th className="py-2.5 px-3 text-right">Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedProducts.map((p: any) => (
                <tr key={p.product_id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-semibold text-slate-900">
                    {p.product_name}
                    <span className="ml-1.5 text-[10px] font-mono text-slate-400">{p.product_id}</span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">{p.category}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{fmtCurrency(p.unit_price)}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{fmtNumber(p.units)}</td>
                  <td className="py-2.5 px-3 text-right font-semibold tabular-nums">{fmtCurrency(p.revenue)}</td>
                  <td className="py-2.5 px-3 text-right text-emerald-700 font-semibold tabular-nums">{fmtCurrency(p.profit)}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{p.margin_pct}%</td>
                  <td className={`py-2.5 px-3 text-right tabular-nums font-semibold ${p.returns_count >= 18 ? 'text-rose-600' : 'text-slate-600'}`}>
                    {p.returns_count}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{p.avg_rating ? `${p.avg_rating}★` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}
