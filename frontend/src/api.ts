const BASE = '';

const snapshotCache = new Map<string, Promise<any>>();
let forceStatic = false;

async function fetchSnapshot(name: string): Promise<any> {
  if (!snapshotCache.has(name)) {
    snapshotCache.set(
      name,
      fetch(`/snapshot/${name}.json`).then((r) => {
        if (!r.ok) throw new Error(`Snapshot missing: ${name}`);
        return r.json();
      })
    );
  }
  return snapshotCache.get(name)!;
}

async function tryLiveOrSnapshot<T>(
  path: string,
  options: RequestInit | undefined,
  fallback: () => Promise<T>
): Promise<T> {
  if (forceStatic) return fallback();
  try {
    const res = await fetch(`${BASE}${path}`, options);
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      // On Netlify static hosting, unknown /api/* paths return HTML index.html or 404
      if (res.status === 404 || !ct.includes('application/json')) {
        forceStatic = true;
        return fallback();
      }
      let msg = `Request failed (${res.status})`;
      try {
        const err = await res.json();
        msg = err.detail || msg;
      } catch {
        // ignore parse failure
      }
      throw new Error(msg);
    }
    return await res.json();
  } catch (err) {
    forceStatic = true;
    return fallback();
  }
}

// ─── Client-side fallbacks for static Netlify deployment ──────────────────────
const POS_WORDS = ['love', 'loving', 'outstanding', 'fast', 'exceeded', 'great', 'flawlessly', 'fantastic', 'sleek', 'neat', 'early', 'comfortable', 'durable', 'best', 'helpful', 'recommend', 'premium', 'accurate', 'quick', 'excellent', 'happy', 'worth', 'good', 'nice', 'super', 'amazing'];
const NEG_WORDS = ['terrible', 'delay', 'late', 'damaged', 'badly', 'disappointed', 'stopped', 'defective', 'defect', 'waiting', 'wrong', 'frustrating', 'slow', 'overpriced', 'cheap', 'poor', 'uncomfortable', 'return', 'scratches', 'unacceptable', 'awful', 'overheats', 'ruined', 'unresponsive', 'complaint', 'confusing', 'smaller', 'broken', 'worst', 'hate', 'bad'];
const ASPECT_MAP: Record<string, string[]> = {
  'Delivery & Shipping': ['delivery', 'shipping', 'late', 'delay', 'arrived', 'early', 'transit', 'courier'],
  'Product Quality': ['quality', 'durable', 'build', 'cheap', 'stopped working', 'battery', 'overheats', 'premium', 'flawlessly'],
  Packaging: ['packaging', 'box', 'damaged', 'scratches', 'protected', 'neat'],
  'Sizing & Fit': ['size', 'sizing', 'fit', 'loose', 'smaller', 'tight', 'comfortable', 'uncomfortable'],
  'Defect / Wrong Item': ['defective', 'defect', 'wrong item', 'broken', 'hardware'],
  'Value & Pricing': ['price', 'value', 'overpriced', 'worth', 'expensive', 'affordable'],
  'Customer Support': ['support', 'refund', 'return process', 'unresponsive', 'helpful', 'complaint'],
};

function analyzeReviewClient(text: string, rating?: number) {
  const tokens = (text.toLowerCase().match(/[a-z]+/g) || []) as string[];
  let pos = tokens.filter((t) => POS_WORDS.includes(t)).length;
  let neg = tokens.filter((t) => NEG_WORDS.includes(t)).length;
  for (let i = 0; i < tokens.length - 1; i++) {
    if (['not', 'no', 'never', 'hardly'].includes(tokens[i]) && POS_WORDS.includes(tokens[i + 1])) {
      pos -= 1;
      neg += 1;
    }
  }
  const total = pos + neg;
  let score = total === 0 ? 0 : Math.max(-1, Math.min(1, (pos - neg) / Math.max(total, 2)));
  if (rating != null) {
    score = 0.65 * score + 0.35 * ((rating - 3) / 2);
  }
  score = Math.round(score * 1000) / 1000;
  const label = score >= 0.18 ? 'Positive' : score <= -0.18 ? 'Negative' : 'Neutral';
  const low = text.toLowerCase();
  const aspects = Object.entries(ASPECT_MAP)
    .filter(([, kws]) => kws.some((k) => low.includes(k)))
    .map(([asp]) => asp);
  return {
    sentiment_score: score,
    sentiment_label: label,
    confidence: Math.round(Math.min(0.98, 0.58 + Math.abs(score) * 0.4) * 100) / 100,
    aspects,
    positive_terms: Array.from(new Set(tokens.filter((t) => POS_WORDS.includes(t)))),
    negative_terms: Array.from(new Set(tokens.filter((t) => NEG_WORDS.includes(t)))),
    severity: label === 'Negative' && aspects.length > 0 ? 'High' : label === 'Negative' ? 'Medium' : 'Low',
    recommended_response:
      label === 'Negative'
        ? 'Prioritize proactive outreach, offer expedited replacement/refund, and tag SKU/carrier for QA.'
        : label === 'Positive'
        ? 'Thank the customer and invite them to join the referral/loyalty program.'
        : 'Follow up with a quick survey to uncover friction points.',
  };
}

const LOCAL_ACTIONS_KEY = 'ai_bi_action_decisions_v1';
function getLocalDecisions(): Record<string, { status: string; reviewer_note: string; reviewed_at: string }> {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_ACTIONS_KEY) || '{}');
  } catch {
    return {};
  }
}

export const api = {
  getOverview: (region?: string) => {
    const reg = region && region !== 'All' ? region : 'All';
    return tryLiveOrSnapshot<any>(
      `/api/overview${reg !== 'All' ? `?region=${encodeURIComponent(reg)}` : ''}`,
      undefined,
      () => fetchSnapshot(`overview_${reg}`)
    );
  },

  getSales: () => tryLiveOrSnapshot<any>('/api/sales', undefined, () => fetchSnapshot('sales')),

  getCustomers: (params: { segment?: string; clv_tier?: string; search?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.segment && params.segment !== 'All') qs.set('segment', params.segment);
    if (params.clv_tier && params.clv_tier !== 'All') qs.set('clv_tier', params.clv_tier);
    if (params.search) qs.set('search', params.search);
    const s = qs.toString();
    return tryLiveOrSnapshot<any>(`/api/customers${s ? `?${s}` : ''}`, undefined, async () => {
      const base = await fetchSnapshot('customers');
      const q = (params.search || '').toLowerCase();
      const filtered = base.customers.filter((c: any) => {
        if (params.segment && params.segment !== 'All' && c.rfm_segment !== params.segment) return false;
        if (params.clv_tier && params.clv_tier !== 'All' && c.clv_tier !== params.clv_tier) return false;
        if (q && !(`${c.full_name} ${c.customer_id} ${c.city}`.toLowerCase().includes(q))) return false;
        return true;
      });
      return { ...base, customers: filtered.slice(0, 120) };
    });
  },

  getChurn: (params: { risk?: string; region?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.risk && params.risk !== 'All') qs.set('risk', params.risk);
    if (params.region && params.region !== 'All') qs.set('region', params.region);
    const s = qs.toString();
    return tryLiveOrSnapshot<any>(`/api/churn${s ? `?${s}` : ''}`, undefined, async () => {
      const base = await fetchSnapshot('churn');
      const filtered = base.customers.filter((c: any) => {
        if (params.risk && params.risk !== 'All' && c.churn_risk !== params.risk) return false;
        if (params.region && params.region !== 'All' && c.region !== params.region) return false;
        return true;
      });
      return { ...base, customers: filtered };
    });
  },

  getForecasting: (status?: string) =>
    tryLiveOrSnapshot<any>(
      `/api/forecasting${status && status !== 'All' ? `?status=${encodeURIComponent(status)}` : ''}`,
      undefined,
      async () => {
        const base = await fetchSnapshot('forecasting');
        if (!status || status === 'All') return base;
        return {
          ...base,
          demand_products: base.demand_products.filter((p: any) => p.inventory_status === status),
        };
      }
    ),

  getReviews: (sentiment?: string) =>
    tryLiveOrSnapshot<any>(
      `/api/reviews${sentiment && sentiment !== 'All' ? `?sentiment=${encodeURIComponent(sentiment)}` : ''}`,
      undefined,
      async () => {
        const base = await fetchSnapshot('reviews');
        if (!sentiment || sentiment === 'All') return base;
        return {
          ...base,
          reviews: base.reviews.filter((r: any) => r.sentiment_label === sentiment),
        };
      }
    ),

  analyzeReview: (text: string, rating?: number) =>
    tryLiveOrSnapshot<any>(
      '/api/reviews/analyze',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, rating }),
      },
      async () => analyzeReviewClient(text, rating)
    ),

  listRecCustomers: (search?: string) =>
    tryLiveOrSnapshot<any[]>(
      `/api/personalization/customers${search ? `?search=${encodeURIComponent(search)}` : ''}`,
      undefined,
      async () => {
        const list = await fetchSnapshot('rec_customers');
        if (!search) return list;
        const q = search.toLowerCase();
        return list.filter((c: any) => `${c.full_name} ${c.customer_id}`.toLowerCase().includes(q));
      }
    ),

  getRecommendations: (customerId: string) =>
    tryLiveOrSnapshot<any>(`/api/personalization/${encodeURIComponent(customerId)}`, undefined, async () => {
      const map = await fetchSnapshot('recs_map');
      return map[customerId] || Object.values(map)[0];
    }),

  getActions: () =>
    tryLiveOrSnapshot<any[]>('/api/actions', undefined, async () => {
      const rows = await fetchSnapshot('actions');
      const local = getLocalDecisions();
      return rows.map((r: any) => (local[r.action_id] ? { ...r, ...local[r.action_id] } : r));
    }),

  updateAction: (actionId: string, status: string, reviewer_note = '') =>
    tryLiveOrSnapshot<any>(
      `/api/actions/${encodeURIComponent(actionId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reviewer_note }),
      },
      async () => {
        const local = getLocalDecisions();
        const reviewed_at = status !== 'Pending Review' ? new Date().toISOString().slice(0, 19) : '';
        local[actionId] = { status, reviewer_note, reviewed_at };
        localStorage.setItem(LOCAL_ACTIONS_KEY, JSON.stringify(local));
        return { action_id: actionId, status, reviewer_note, reviewed_at };
      }
    ),

  askCopilot: (question: string) =>
    tryLiveOrSnapshot<any>(
      '/api/copilot',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      },
      async () => {
        const map: Record<string, any> = await fetchSnapshot('copilot_map');
        if (map[question]) return map[question];
        const q = question.toLowerCase();
        const matchKey = q.includes('churn') || q.includes('leave')
          ? 'Which customers are likely to churn?'
          : q.includes('forecast') || q.includes('next month')
          ? 'What will sales look like next month?'
          : q.includes('demand') || q.includes('stock')
          ? 'Which products are likely to have high demand?'
          : q.includes('complaint') || q.includes('review') || q.includes('sentiment')
          ? 'What are the most common complaints?'
          : q.includes('recommend')
          ? 'Which products should be recommended to a customer?'
          : q.includes('region')
          ? 'Which regions perform best?'
          : q.includes('valuable') || q.includes('loyal') || q.includes('customer')
          ? 'Who are our most valuable customers?'
          : q.includes('product')
          ? 'Which products generate the most revenue?'
          : 'What is our current revenue?';
        return map[matchKey];
      }
    ),

  getDataStatus: () =>
    tryLiveOrSnapshot<any>('/api/data/status', undefined, () => fetchSnapshot('data_status')),

  rerunPipeline: () =>
    tryLiveOrSnapshot<any>('/api/data/rerun', { method: 'POST' }, async () => {
      throw new Error('Live ETL retraining requires the local/Python FastAPI backend.');
    }),

  uploadCsv: (source: string, file: File) => {
    const fd = new FormData();
    fd.append('source', source);
    fd.append('file', file);
    return tryLiveOrSnapshot<any>('/api/data/upload', { method: 'POST', body: fd }, async () => {
      throw new Error('Custom CSV ingestion requires the local/Python FastAPI backend.');
    });
  },

  runSql: (sql: string, limit = 250) =>
    tryLiveOrSnapshot<any>(
      '/api/sql',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql, limit }),
      },
      async () => {
        const status = await fetchSnapshot('data_status');
        const presets = await fetchSnapshot('sql_presets');
        const found = (status.preset_queries || []).find(
          (pq: any) => pq.sql.trim() === sql.trim()
        );
        if (found && presets[found.title]) return presets[found.title];
        throw new Error('In static Netlify preview mode, click any preset query pill above to view live results. Ad-hoc SQL runs on the Python FastAPI backend.');
      }
    ),
};

export function fmtCurrency(val: number | null | undefined, compact = false): string {
  if (val == null || Number.isNaN(val)) return '—';
  if (compact) {
    if (Math.abs(val) >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
    if (Math.abs(val) >= 1_000) return `$${(val / 1_000).toFixed(1)}K`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: Math.abs(val) >= 100 ? 0 : 2,
  }).format(val);
}

export function fmtNumber(val: number | null | undefined): string {
  if (val == null || Number.isNaN(val)) return '—';
  return new Intl.NumberFormat('en-US').format(val);
}
