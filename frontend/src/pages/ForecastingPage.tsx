import { useEffect, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Download, Package, Sliders, TrendingUp } from 'lucide-react';
import { api, fmtCurrency, fmtNumber } from '../api';
import ChartCard from '../components/ChartCard';
import InsightBanner from '../components/InsightBanner';
import KpiCard from '../components/KpiCard';
import StatusBadge from '../components/StatusBadge';

export default function ForecastingPage() {
  const [data, setData] = useState<any>(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [promoLift, setPromoLift] = useState(0);

  useEffect(() => {
    api.getForecasting(statusFilter).then(setData);
  }, [statusFilter]);

  if (!data) {
    return <div className="py-20 text-center text-sm text-slate-500">Loading forecasts &amp; demand models…</div>;
  }

  const sm = data.sales_model_metrics || {};
  const ds = data.demand_summary || {};
  const mult = 1 + promoLift / 100;

  const series = data.sales_forecast.map((r: any) => ({
    period: r.period.slice(2),
    actual: r.actual_revenue,
    predicted: r.is_forecast ? Math.round(r.predicted_revenue * mult) : r.predicted_revenue,
    lower: r.is_forecast ? Math.round(r.lower_bound * mult) : null,
    upper: r.is_forecast ? Math.round(r.upper_bound * mult) : null,
    is_forecast: r.is_forecast,
  }));

  const next6Total = data.sales_forecast
    .filter((r: any) => r.is_forecast === 1)
    .reduce((sum: number, r: any) => sum + r.predicted_revenue * mult, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Demand &amp; Sales Forecasting</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Predicts future revenue and tells you which products to reorder before they run out of stock
          </p>
        </div>
        <a
          href="/api/export/demand"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-sm"
        >
          <Download className="w-3.5 h-3.5" />
          Export Demand Plan CSV
        </a>
      </div>

      <InsightBanner title="Planning Takeaway" tone="emerald">
        Over the next 6 months, projected revenue totals <b>{fmtCurrency(next6Total, true)}</b>
        {promoLift !== 0 ? ` (with ${promoLift > 0 ? '+' : ''}${promoLift}% growth scenario)` : ''}.{' '}
        <b>{ds['Stockout Risk'] ?? 0} SKUs are running dangerously low</b> and need restocking now, while{' '}
        <b>{ds['Overstock Risk'] ?? 0} slow-moving SKUs</b> have excess stock suitable for promotional bundles.
      </InsightBanner>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="6-Month Forecast Total"
          tooltip="Sum of predicted revenue across the next 6 months. Adjust the What-If slider below to simulate promotions."
          value={fmtCurrency(next6Total, true)}
          sublabel={promoLift === 0 ? 'Baseline projection' : `With ${promoLift > 0 ? '+' : ''}${promoLift}% scenario`}
          icon={<TrendingUp className="w-5 h-5" />}
          accent="indigo"
        />
        <KpiCard
          label="Forecast Fit (R²)"
          tooltip="R² measures how closely the model tracks historical sales (1.00 is exact). MAPE is the average percentage error on past test months."
          value={sm.r2_score != null ? sm.r2_score.toFixed(2) : '—'}
          sublabel={`Avg error (MAPE): ${sm.backtest_mape_pct ?? '—'}%`}
          icon={<Sliders className="w-5 h-5" />}
          accent="emerald"
        />
        <KpiCard
          label="Stockout Risk SKUs"
          tooltip="Products with fewer than 14 days of stock left based on current sales speed."
          value={fmtNumber(ds['Stockout Risk'] ?? 0)}
          sublabel={`${ds['Reorder Soon'] ?? 0} more to reorder soon`}
          icon={<AlertTriangle className="w-5 h-5" />}
          accent="rose"
        />
        <KpiCard
          label="Overstock Risk SKUs"
          tooltip="Products with over 165 days of supply sitting in inventory — consider discounts or bundles."
          value={fmtNumber(ds['Overstock Risk'] ?? 0)}
          sublabel={`${ds.Healthy ?? 0} SKUs at healthy levels`}
          icon={<Package className="w-5 h-5" />}
          accent="violet"
        />
      </div>

      {/* Sales Forecast Chart + What-If Simulator */}
      <ChartCard
        title="Sales Forecast & What-If Simulator"
        subtitle="Slide to test how a promotion (+%) or slowdown (-%) impacts the next 6 months"
        tooltip="The shaded green band shows the likely 95% range (high/low estimate) around the dashed forecast line."
        right={
          <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
            <span className="text-[11px] font-semibold text-slate-600 whitespace-nowrap">
              What-If Lift: <b className={promoLift >= 0 ? 'text-emerald-700' : 'text-rose-600'}>{promoLift > 0 ? '+' : ''}{promoLift}%</b>
            </span>
            <input
              type="range"
              min={-20}
              max={30}
              step={5}
              value={promoLift}
              onChange={(e) => setPromoLift(Number(e.target.value))}
              className="w-24 accent-indigo-600"
            />
          </div>
        }
      >
        <div className="h-[320px]">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <ComposedChart data={series} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(v: any) => fmtCurrency(Number(v))} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area isAnimationActive={false} type="monotone" dataKey="upper" name="95% Confidence Range" stroke="#10b981" strokeOpacity={0.25} fill="#10b981" fillOpacity={0.14} />
              <Area isAnimationActive={false} type="monotone" dataKey="lower" legendType="none" stroke="none" fill="#ffffff" fillOpacity={1} />
              <Line isAnimationActive={false} type="monotone" dataKey="actual" name="Actual Revenue" stroke="#4f46e5" strokeWidth={2.5} dot={{ r: 3 }} connectNulls={false} />
              <Line isAnimationActive={false} type="monotone" dataKey="predicted" name="Model / Forecast" stroke="#10b981" strokeWidth={2.5} strokeDasharray="6 4" dot={{ r: 2.5 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* Category Demand Projection */}
      <ChartCard title="Expected Unit Demand by Category" subtitle="Projected units needed over the next 30, 60, and 90 days">
        <div className="h-[250px]">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={data.category_demand}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar isAnimationActive={false} dataKey="forecast_30d" name="Next 30 Days" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              <Bar isAnimationActive={false} dataKey="forecast_60d" name="Next 60 Days" fill="#06b6d4" radius={[6, 6, 0, 0]} />
              <Bar isAnimationActive={false} dataKey="forecast_90d" name="Next 90 Days" fill="#10b981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* SKU Demand & Inventory Planning Table */}
      <ChartCard
        title="Product Restock & Inventory Plan"
        subtitle="Days Supply shows how long current stock will last at predicted sales speed"
        right={
          <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-xl text-[11px] font-semibold">
            {['All', 'Stockout Risk', 'Reorder Soon', 'Overstock Risk', 'Healthy'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-lg transition-all whitespace-nowrap ${
                  statusFilter === st ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        }
      >
        <div className="overflow-x-auto max-h-[430px]">
          <table className="w-full text-xs text-left">
            <thead className="sticky top-0 bg-white border-b border-slate-200 text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3">Product</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3 text-right">In Stock</th>
                <th className="py-2.5 px-3 text-right">30d Demand</th>
                <th className="py-2.5 px-3 text-right">90d Demand</th>
                <th className="py-2.5 px-3 text-right">Days Supply</th>
                <th className="py-2.5 px-3 text-right">Trend</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Order Qty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.demand_products.map((p: any) => (
                <tr key={p.product_id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-slate-900">{p.product_name}</div>
                    <div className="text-[10px] font-mono text-slate-400">{p.product_id} · Supplier lead {p.supplier_lead_days}d</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">{p.category}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums font-semibold">{p.stock_level}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{p.forecast_30d}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{p.forecast_90d}</td>
                  <td className={`py-2.5 px-3 text-right tabular-nums font-semibold ${p.days_of_supply < 15 ? 'text-rose-600' : p.days_of_supply > 165 ? 'text-violet-600' : 'text-slate-800'}`}>
                    {p.days_of_supply}d
                  </td>
                  <td className={`py-2.5 px-3 text-right tabular-nums font-medium ${p.trend_pct >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {p.trend_pct >= 0 ? '+' : ''}{p.trend_pct}%
                  </td>
                  <td className="py-2.5 px-3"><StatusBadge value={p.inventory_status} /></td>
                  <td className="py-2.5 px-3 text-right tabular-nums font-bold text-indigo-700">
                    {p.recommended_reorder_qty > 0 ? `+${p.recommended_reorder_qty} units` : '—'}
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
