import { useEffect, useState } from 'react';
import { Search, ShoppingBag, Sparkles, Star, User } from 'lucide-react';
import { api, fmtCurrency } from '../api';
import ChartCard from '../components/ChartCard';
import InsightBanner from '../components/InsightBanner';
import StatusBadge from '../components/StatusBadge';

interface PersonalizationPageProps {
  initialCustomerId?: string | null;
}

export default function PersonalizationPage({ initialCustomerId }: PersonalizationPageProps) {
  const [customers, setCustomers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(initialCustomerId || '');
  const [recData, setRecData] = useState<any>(null);
  const [loadingRec, setLoadingRec] = useState(false);

  useEffect(() => {
    if (initialCustomerId) {
      setSelectedId(initialCustomerId);
    }
  }, [initialCustomerId]);

  useEffect(() => {
    const t = setTimeout(() => {
      api.listRecCustomers(search).then((rows) => {
        setCustomers(rows);
        if (!selectedId && rows.length > 0) {
          setSelectedId(rows[0].customer_id);
        }
      });
    }, 150);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!selectedId) return;
    setLoadingRec(true);
    api
      .getRecommendations(selectedId)
      .then(setRecData)
      .finally(() => setLoadingRec(false));
  }, [selectedId]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">AI Personalization &amp; Recommendations</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Hybrid Item-Item Collaborative Filtering (cosine similarity) + Content-Based Affinity + Popularity engine
        </p>
      </div>

      <InsightBanner title="How Recommendations Work" tone="indigo">
        Every match combines <b>what similar shoppers bought</b> (Collaborative), <b>categories &amp; prices this customer prefers</b> (Content Affinity), and <b>top-rated bestsellers</b> (Trending). Pick any customer on the left to see why each product was suggested.
      </InsightBanner>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Customer selector */}
        <ChartCard
          title="Select Customer Profile"
          subtitle="Pick any account to generate tailored recs"
          className="lg:col-span-4"
        >
          <div className="relative mb-3">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer name or ID…"
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>
          <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-1">
            {customers.map((c) => {
              const active = c.customer_id === selectedId;
              return (
                <button
                  key={c.customer_id}
                  onClick={() => setSelectedId(c.customer_id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all ${
                    active
                      ? 'bg-indigo-50 border-indigo-400 shadow-sm'
                      : 'bg-white border-slate-200/70 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs text-slate-900 truncate">{c.full_name}</span>
                    <span className="text-[11px] font-bold text-indigo-700 tabular-nums">{fmtCurrency(c.monetary)}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-mono">{c.customer_id} · {c.region}</span>
                    <span>{c.rfm_segment}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </ChartCard>

        {/* Right: Profile, History & Recommendations */}
        <div className="lg:col-span-8 space-y-5">
          {loadingRec && !recData ? (
            <div className="card py-20 text-center text-sm text-slate-500">Computing personalized matches…</div>
          ) : recData?.customer ? (
            <>
              {/* Customer summary */}
              <div className="card p-5 bg-gradient-to-r from-slate-950 to-indigo-950 text-white">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center">
                      <User className="w-6 h-6 text-indigo-200" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold">{recData.customer.full_name}</h2>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-white/10 text-indigo-200">
                          {recData.customer.customer_id}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5">
                        {recData.customer.region} · {recData.customer.loyalty_tier} Tier · {recData.customer.rfm_segment}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-5 text-xs tabular-nums">
                    <div>
                      <div className="text-slate-400">12m Est. CLV</div>
                      <div className="text-base font-bold text-emerald-300">{fmtCurrency(recData.customer.clv_12m)}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Churn Risk</div>
                      <div className="text-base font-bold text-amber-300">
                        {Math.round((recData.customer.churn_probability || 0) * 100)}% ({recData.customer.churn_risk})
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Recommended Products Grid */}
              <ChartCard
                title="Top Personalized Product Recommendations"
                subtitle="Explainable hybrid match scores tailored to this customer's purchase graph"
                right={<Sparkles className="w-4 h-4 text-indigo-600" />}
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {recData.recommendations.map((rec: any) => (
                    <div
                      key={rec.product_id}
                      className="rounded-xl border border-slate-200/90 p-4 hover:border-indigo-300 hover:shadow-sm transition-all flex flex-col justify-between bg-slate-50/40"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <StatusBadge value={rec.tag} />
                          <span className="text-xs font-extrabold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full tabular-nums">
                            {rec.match_score}% match
                          </span>
                        </div>
                        <h4 className="mt-2.5 text-sm font-bold text-slate-900">{rec.product_name}</h4>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {rec.category} · {rec.subcategory} · {rec.brand}
                        </p>
                        <p className="mt-2 text-xs text-slate-600 bg-white border border-slate-200/70 rounded-lg px-2.5 py-1.5">
                          {rec.reason}
                        </p>
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-slate-200/70 flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-900 text-sm tabular-nums">{fmtCurrency(rec.unit_price)}</span>
                        <span className="flex items-center gap-2 text-slate-500">
                          <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                            {rec.avg_rating}
                          </span>
                          <span>{rec.stock_level} in stock</span>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </ChartCard>

              {/* Purchased History */}
              <ChartCard title="Historical Purchases" subtitle={`${recData.purchased_history.length} unique SKUs powering collaborative similarity`}>
                <div className="flex flex-wrap gap-2">
                  {recData.purchased_history.slice(0, 14).map((item: any) => (
                    <div
                      key={item.product_id}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 text-xs text-slate-700"
                    >
                      <ShoppingBag className="w-3 h-3 text-slate-500" />
                      <span className="font-medium">{item.product_name}</span>
                      <span className="text-slate-400 font-mono">×{item.qty_bought}</span>
                    </div>
                  ))}
                  {recData.purchased_history.length === 0 && (
                    <span className="text-xs text-slate-400">New customer — using popularity &amp; price-affinity fallback.</span>
                  )}
                </div>
              </ChartCard>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
