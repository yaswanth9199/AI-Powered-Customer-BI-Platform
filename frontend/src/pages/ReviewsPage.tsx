import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, MessageSquareText, Send, Sparkles, Star } from 'lucide-react';
import { api, fmtCurrency } from '../api';
import ChartCard from '../components/ChartCard';
import InsightBanner from '../components/InsightBanner';
import StatusBadge from '../components/StatusBadge';

const SENT_COLORS: Record<string, string> = {
  Positive: '#10b981',
  Neutral: '#94a3b8',
  Negative: '#e11d48',
};

export default function ReviewsPage() {
  const [data, setData] = useState<any>(null);
  const [sentimentFilter, setSentimentFilter] = useState('All');

  const [testText, setTestText] = useState(
    'Arrived 5 days late and the outer box was badly damaged. Very disappointed with delivery and support refund delay.'
  );
  const [testRating, setTestRating] = useState<number>(2);
  const [liveResult, setLiveResult] = useState<any>(null);

  useEffect(() => {
    api.getReviews(sentimentFilter).then(setData);
  }, [sentimentFilter]);

  const runLiveAnalyze = async () => {
    if (!testText.trim()) return;
    const res = await api.analyzeReview(testText, testRating);
    setLiveResult(res);
  };

  if (!data) {
    return <div className="py-20 text-center text-sm text-slate-500">Loading AI review analytics…</div>;
  }

  const mm = data.model_metrics || {};
  const topComplaint = data.aspects?.[0];
  const worstCarrier = data.carrier_performance?.[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Review Sentiment &amp; Complaints</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Automatically reads thousands of customer reviews to surface praise, complaints, and delivery issues
          </p>
        </div>
        <a
          href="/api/export/reviews"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-sm"
        >
          <Download className="w-3.5 h-3.5" />
          Export Reviews CSV
        </a>
      </div>

      {/* Plain-English Takeaway */}
      <InsightBanner title="Customer Voice Summary" tone="emerald">
        <b>{mm.positive_pct ?? 0}% of {mm.total_reviews} reviews are positive</b> and{' '}
        <b>{mm.negative_pct ?? 0}% are negative</b>.
        {topComplaint && (
          <>
            {' '}The #1 source of complaints is <b>{topComplaint.aspect}</b> ({topComplaint.negative} negative mentions).
          </>
        )}
        {worstCarrier && (
          <>
            {' '}For shipping, <b>{worstCarrier.carrier}</b> has the highest delay rate ({worstCarrier.delay_pct}% late).
          </>
        )}
      </InsightBanner>

      {/* Sentiment distribution, Aspects */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard
          title="Overall Sentiment Share"
          subtitle="How customers feel across all analyzed reviews"
        >
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  isAnimationActive={false}
                  data={data.sentiment_distribution}
                  dataKey="count"
                  nameKey="sentiment_label"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={3}
                >
                  {data.sentiment_distribution.map((s: any) => (
                    <Cell key={s.sentiment_label} fill={SENT_COLORS[s.sentiment_label] || '#94a3b8'} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-around text-xs mt-1 pt-2 border-t border-slate-100">
            {data.sentiment_distribution.map((s: any) => (
              <div key={s.sentiment_label} className="text-center">
                <div className="flex items-center justify-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: SENT_COLORS[s.sentiment_label] }} />
                  <span className="font-bold text-slate-900 tabular-nums">{s.count}</span>
                </div>
                <div className="text-slate-500 mt-0.5">{s.sentiment_label} ({s.avg_rating}★)</div>
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard
          title="What Customers Complain vs. Praise"
          subtitle="Red = negative mentions · Grey = neutral · Green = positive praise"
          className="lg:col-span-2"
        >
          <div className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={data.aspects} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="aspect" width={132} tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar isAnimationActive={false} dataKey="negative" name="Complaints" stackId="a" fill="#e11d48" barSize={20} />
                <Bar isAnimationActive={false} dataKey="neutral" name="Neutral" stackId="a" fill="#cbd5e1" barSize={20} />
                <Bar isAnimationActive={false} dataKey="positive" name="Praise" stackId="a" fill="#10b981" radius={[0, 6, 6, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Live Review Analyzer Playground */}
      <ChartCard
        title="Try It Yourself: Live Review Sentiment Checker"
        subtitle="Paste any customer comment or ticket to instantly classify mood and detect complaint topics"
        right={<Sparkles className="w-4 h-4 text-indigo-600" />}
      >
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-2.5">
            <textarea
              rows={3}
              value={testText}
              onChange={(e) => setTestText(e.target.value)}
              placeholder="Paste a customer review or complaint to analyze…"
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-500 font-medium">Star rating:</span>
                {[1, 2, 3, 4, 5].map((st) => (
                  <button
                    key={st}
                    onClick={() => setTestRating(st)}
                    className={`px-2 py-1 rounded-lg border text-xs font-semibold ${
                      testRating === st ? 'bg-amber-50 border-amber-400 text-amber-700' : 'border-slate-200 text-slate-500'
                    }`}
                  >
                    {st}★
                  </button>
                ))}
              </div>
              <button
                onClick={runLiveAnalyze}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
              >
                <Send className="w-3.5 h-3.5" />
                Analyze Review
              </button>
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 flex flex-col justify-center">
            {liveResult ? (
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <StatusBadge value={liveResult.sentiment_label} />
                  <span className="font-mono font-bold text-slate-800">
                    {Math.round(liveResult.confidence * 100)}% confident
                  </span>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase text-slate-500 mb-1">Detected Topics</div>
                  <div className="flex flex-wrap gap-1">
                    {liveResult.aspects.length > 0 ? (
                      liveResult.aspects.map((a: string) => (
                        <span key={a} className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-medium text-[11px]">
                          {a}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-400">General feedback</span>
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed border-t border-slate-200 pt-2">
                  <b>Recommended Reply:</b> {liveResult.recommended_response}
                </p>
              </div>
            ) : (
              <div className="text-center text-xs text-slate-400">
                <MessageSquareText className="w-6 h-6 mx-auto mb-1.5 opacity-60" />
                Click <b>Analyze Review</b> to detect mood &amp; complaint topics.
              </div>
            )}
          </div>
        </div>
      </ChartCard>

      {/* Monthly sentiment trend + Return reasons + Carrier delays */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard
          title="Monthly Mood Trend"
          subtitle="Score from -1 (very unhappy) to +1 (very happy)"
          tooltip="Tracks whether average customer happiness is improving or slipping month over month."
        >
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={data.monthly_sentiment}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis domain={[-0.2, 0.8]} tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Line isAnimationActive={false} type="monotone" dataKey="avg_sentiment" name="Sentiment Score" stroke="#4f46e5" strokeWidth={2.2} dot={{ r: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Top Return Reasons" subtitle="Why products are sent back & refunded">
          <div className="space-y-2.5 text-xs">
            {data.return_reasons.slice(0, 6).map((r: any) => (
              <div key={r.reason} className="flex items-center justify-between gap-2">
                <span className="text-slate-700 font-medium truncate">{r.reason}</span>
                <span className="shrink-0 tabular-nums font-semibold text-slate-900">
                  {r.count} <span className="text-rose-600 font-normal">({fmtCurrency(r.refunded, true)})</span>
                </span>
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard title="Shipping Carrier Delay Rate" subtitle="Spot couriers causing late-delivery complaints">
          <div className="space-y-3 text-xs">
            {data.carrier_performance.map((c: any) => (
              <div key={c.carrier}>
                <div className="flex justify-between mb-1">
                  <span className="font-semibold text-slate-800">{c.carrier}</span>
                  <span className={`font-bold tabular-nums ${c.delay_pct >= 25 ? 'text-rose-600' : 'text-emerald-700'}`}>
                    {c.delay_pct}% delayed
                  </span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${c.delay_pct >= 25 ? 'bg-rose-500' : 'bg-emerald-500'}`}
                    style={{ width: `${Math.min(100, c.delay_pct * 2.4)}%` }}
                  />
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {c.shipments} shipments · avg cost {fmtCurrency(c.avg_cost)}
                </div>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Product Complaint Hotspots + Recent Reviews Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <ChartCard title="Products With Most Complaints" subtitle="Inspect quality, sizing, or listing accuracy" className="lg:col-span-2">
          <div className="divide-y divide-slate-100">
            {data.product_hotspots.slice(0, 8).map((p: any) => (
              <div key={p.product_id} className="py-2.5 flex items-center justify-between text-xs gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">{p.product_name}</div>
                  <div className="text-slate-500">{p.category} · {p.review_count} reviews</div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div className="font-bold text-rose-600">{p.negative_count} neg</div>
                  <div className="text-slate-500">{p.avg_rating}★ avg</div>
                </div>
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard
          title="Recent Analyzed Reviews"
          subtitle="Filter by mood to read exact customer feedback"
          className="lg:col-span-3"
          right={
            <div className="flex gap-1 bg-slate-100 p-1 rounded-xl text-[11px] font-semibold">
              {['All', 'Negative', 'Neutral', 'Positive'].map((s) => (
                <button
                  key={s}
                  onClick={() => setSentimentFilter(s)}
                  className={`px-2.5 py-1 rounded-lg ${sentimentFilter === s ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`}
                >
                  {s}
                </button>
              ))}
            </div>
          }
        >
          <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
            {data.reviews.slice(0, 25).map((r: any) => (
              <div key={r.review_id} className="rounded-xl border border-slate-200/80 p-3 bg-slate-50/50 text-xs">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="font-semibold text-slate-900 truncate">
                    {r.product_name} <span className="font-normal text-slate-400">· {r.customer_name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      {r.rating}
                    </span>
                    <StatusBadge value={r.sentiment_label} />
                  </div>
                </div>
                <p className="text-slate-700 leading-relaxed">{r.review_text}</p>
                {r.aspects?.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {r.aspects.map((a: string) => (
                      <span key={a} className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] text-slate-500">
                        {a}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
