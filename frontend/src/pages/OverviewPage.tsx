import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  DollarSign,
  Package,
  ShoppingBag,
  Smile,
  TrendingUp,
  Users,
} from 'lucide-react';
import { api, fmtCurrency, fmtNumber } from '../api';
import ChartCard from '../components/ChartCard';
import InsightBanner from '../components/InsightBanner';
import KpiCard from '../components/KpiCard';
import { OverviewResponse, PageId } from '../types';

const REGION_OPTIONS = ['All', 'North', 'South', 'East', 'West', 'Central'];
const COLORS = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

interface OverviewPageProps {
  onNavigate: (page: PageId) => void;
  onOpenCopilot: () => void;
}

export default function OverviewPage({ onNavigate, onOpenCopilot }: OverviewPageProps) {
  const [region, setRegion] = useState('All');
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getOverview(region)
      .then(setData)
      .finally(() => setLoading(false));
  }, [region]);

  if (loading && !data) {
    return <div className="py-20 text-center text-sm text-slate-500">Loading executive intelligence…</div>;
  }
  if (!data) return null;

  const { kpis } = data;
  const topRegion = data.regions[0];
  const topProduct = data.top_products[0];
  const chartData = data.forecast_series.map((d) => ({
    period: d.period.slice(2),
    actual: d.actual_revenue,
    forecast: d.is_forecast ? d.predicted_revenue : null,
  }));

  const businessQuestions: { q: string; answer: string; cta: string; page: PageId; color: string }[] = [
    {
      q: 'How are sales trending?',
      answer: `${kpis.growth_3m_pct >= 0 ? 'Up' : 'Down'} ${Math.abs(kpis.growth_3m_pct).toFixed(1)}% in the last 3 months. ${topRegion ? `${topRegion.region} leads` : 'Strong growth'} (${fmtCurrency(topRegion?.revenue, true)}).`,
      cta: 'Explore sales',
      page: 'sales',
      color: 'border-l-indigo-500',
    },
    {
      q: 'Who might stop buying?',
      answer: `${kpis.high_risk_customers} customers (${fmtCurrency(kpis.revenue_at_risk, true)} spend) show high churn risk and need win-back outreach.`,
      cta: 'View churn list',
      page: 'churn',
      color: 'border-l-rose-500',
    },
    {
      q: 'What should we stock next?',
      answer: `Next month is forecast at ${fmtCurrency(kpis.next_month_forecast?.predicted_revenue, true)}. ${kpis.stockout_risk_skus} popular SKUs face stockout risk.`,
      cta: 'Plan inventory',
      page: 'forecasting',
      color: 'border-l-emerald-500',
    },
    {
      q: 'Are customers happy?',
      answer: `Average rating is ${kpis.avg_rating}/5.0★ (${kpis.positive_pct}% positive reviews). Top complaints center on defects & shipping.`,
      cta: 'Read review AI',
      page: 'reviews',
      color: 'border-l-amber-500',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Executive Overview</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            One-page summary of sales health, customer value, churn risk, forecasts &amp; sentiment
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <div className="bg-white border border-slate-200 rounded-xl p-1 flex items-center gap-0.5 shadow-sm">
            {REGION_OPTIONS.map((r) => (
              <button
                key={r}
                onClick={() => setRegion(r)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                  region === r ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <button
            onClick={onOpenCopilot}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-sm whitespace-nowrap"
          >
            <Bot className="w-3.5 h-3.5" />
            Ask AI
          </button>
        </div>
      </div>

      {/* Plain-English Key Takeaway */}
      <InsightBanner
        title="Executive Summary"
        tone="indigo"
        action={{ label: `Review ${kpis.pending_actions} Pending Actions`, onClick: () => onNavigate('actions') }}
      >
        {region === 'All' ? 'Overall business revenue' : `${region} region revenue`} stands at{' '}
        <b>{fmtCurrency(kpis.total_revenue, true)}</b> with a healthy <b>{kpis.margin_pct}%</b> profit margin.{' '}
        {topProduct && (
          <>
            Top seller: <b>{topProduct.product_name}</b> ({fmtCurrency(topProduct.revenue, true)}).{' '}
          </>
        )}
        Priority watch-outs: <b>{kpis.high_risk_customers} churn-risk customers</b> and{' '}
        <b>{kpis.stockout_risk_skus} low-stock products</b>.
      </InsightBanner>

      {/* KPI Row 1 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Total Revenue"
          tooltip="Total value of completed & in-transit orders (excludes cancelled orders)."
          value={fmtCurrency(kpis.total_revenue, true)}
          trend={kpis.growth_3m_pct}
          trendLabel="last 3m vs prior 3m"
          icon={<DollarSign className="w-5 h-5" />}
          accent="indigo"
          onClick={() => onNavigate('sales')}
        />
        <KpiCard
          label="Net Profit & Margin"
          tooltip="Revenue minus product cost and discounts. Gross margin shows how much profit you keep per dollar of sales."
          value={fmtCurrency(kpis.total_profit, true)}
          sublabel={`${kpis.margin_pct}% margin · ${fmtNumber(kpis.total_orders)} orders`}
          icon={<TrendingUp className="w-5 h-5" />}
          accent="emerald"
          onClick={() => onNavigate('sales')}
        />
        <KpiCard
          label="Active Customers"
          tooltip="Unique customers who placed an order. CLV estimates their expected profit over the next 12 months."
          value={fmtNumber(kpis.active_customers)}
          sublabel={`Avg 12m CLV ${fmtCurrency(kpis.avg_clv_12m)} · AOV ${fmtCurrency(kpis.avg_order_value)}`}
          icon={<Users className="w-5 h-5" />}
          accent="cyan"
          onClick={() => onNavigate('customers')}
        />
        <KpiCard
          label="Next Month Forecast"
          tooltip="Projected sales for next full month using seasonal trend modeling on historical revenue."
          value={fmtCurrency(kpis.next_month_forecast?.predicted_revenue, true)}
          sublabel={`Expected in ${kpis.next_month_forecast?.period || 'next month'}`}
          icon={<ShoppingBag className="w-5 h-5" />}
          accent="violet"
          onClick={() => onNavigate('forecasting')}
        />
      </div>

      {/* Quick Answers to Key Business Questions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {businessQuestions.map((bq) => (
          <button
            key={bq.q}
            onClick={() => onNavigate(bq.page)}
            className={`card p-4 text-left border-l-4 ${bq.color} hover:shadow-md transition-all flex flex-col justify-between gap-2`}
          >
            <div>
              <div className="text-xs font-bold text-slate-900">{bq.q}</div>
              <p className="text-[12px] text-slate-600 mt-1 leading-relaxed">{bq.answer}</p>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600">
              {bq.cta} <ArrowRight className="w-3 h-3" />
            </span>
          </button>
        ))}
      </div>

      {/* Main Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard
          title="Revenue Trajectory & 6-Month AI Forecast"
          subtitle="Solid purple = past actual sales · Dashed green = predicted next 6 months"
          tooltip="The final historical month (Dec) may appear slightly lower because it only includes orders up to the 22nd. The forecast normalizes for partial months."
          className="lg:col-span-2"
        >
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="fcGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  formatter={(value: any) => fmtCurrency(Number(value))}
                  contentStyle={{ borderRadius: 12, borderColor: '#e2e8f0', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="actual"
                  name="Actual Revenue"
                  stroke="#4f46e5"
                  strokeWidth={2.4}
                  fill="url(#revGrad)"
                  connectNulls={false}
                />
                <Area
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="forecast"
                  name="Predicted Revenue"
                  stroke="#10b981"
                  strokeWidth={2.4}
                  strokeDasharray="6 4"
                  fill="url(#fcGrad)"
                  connectNulls={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Revenue by Region"
          subtitle="Ranked highest to lowest total sales"
        >
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={data.regions} layout="vertical" margin={{ top: 5, right: 48, left: 6, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                />
                <YAxis
                  type="category"
                  dataKey="region"
                  tick={{ fontSize: 12, fill: '#334155', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  formatter={(v: any, name: string) =>
                    name === 'Revenue' ? fmtCurrency(Number(v)) : `${v}%`
                  }
                  contentStyle={{ borderRadius: 12, borderColor: '#e2e8f0', fontSize: 12 }}
                />
                <Bar isAnimationActive={false} dataKey="revenue" name="Revenue" radius={[0, 8, 8, 0]} barSize={24}>
                  {data.regions.map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                  <LabelList
                    dataKey="revenue"
                    position="right"
                    formatter={(v: number) => fmtCurrency(v, true)}
                    style={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Category & Top/Bottom Products */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard
          title="Revenue vs. Profit by Category"
          subtitle="Compare total sales (purple) with net profit kept (green)"
        >
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={data.categories} margin={{ top: 5, right: 10, left: 0, bottom: 22 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="category"
                  tick={{ fontSize: 10, fill: '#64748b' }}
                  interval={0}
                  angle={-18}
                  textAnchor="end"
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip formatter={(v: any) => fmtCurrency(Number(v))} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar isAnimationActive={false} dataKey="revenue" name="Revenue" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                <Bar isAnimationActive={false} dataKey="profit" name="Profit" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Top Profitable Products" subtitle="Biggest revenue & profit generators">
          <div className="divide-y divide-slate-100">
            {data.top_products.map((p, idx) => (
              <div key={p.product_id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0 flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-md bg-indigo-50 text-indigo-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">{p.product_name}</div>
                    <div className="text-slate-500">{p.category} · {p.units} units sold</div>
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div className="font-bold text-slate-900">{fmtCurrency(p.revenue)}</div>
                  <div className="text-emerald-600 font-medium">+{fmtCurrency(p.profit)} profit</div>
                </div>
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard title="Lowest Profit Products" subtitle="Check pricing, discounts & supplier cost">
          <div className="divide-y divide-slate-100">
            {data.bottom_products.map((p) => (
              <div key={p.product_id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">{p.product_name}</div>
                  <div className="text-slate-500">{p.category} · {p.units} units sold</div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div className="font-bold text-slate-900">{fmtCurrency(p.revenue)}</div>
                  <div className="text-rose-600 font-medium">{fmtCurrency(p.profit)} profit</div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span className="flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> {kpis.stockout_risk_skus} stockout alerts</span>
            <span className="flex items-center gap-1"><Smile className="w-3.5 h-3.5 text-emerald-500" /> {kpis.positive_pct}% happy</span>
            <span className="flex items-center gap-1"><Package className="w-3.5 h-3.5 text-indigo-500" /> {kpis.pending_actions} actions</span>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
