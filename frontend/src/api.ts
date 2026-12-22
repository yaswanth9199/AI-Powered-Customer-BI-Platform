const BASE = '';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, options);
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      msg = err.detail || msg;
    } catch {
      // ignore parse failure
    }
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  getOverview: (region?: string) =>
    request<any>(`/api/overview${region && region !== 'All' ? `?region=${encodeURIComponent(region)}` : ''}`),
  getSales: () => request<any>('/api/sales'),
  getCustomers: (params: { segment?: string; clv_tier?: string; search?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.segment && params.segment !== 'All') qs.set('segment', params.segment);
    if (params.clv_tier && params.clv_tier !== 'All') qs.set('clv_tier', params.clv_tier);
    if (params.search) qs.set('search', params.search);
    const s = qs.toString();
    return request<any>(`/api/customers${s ? `?${s}` : ''}`);
  },
  getChurn: (params: { risk?: string; region?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.risk && params.risk !== 'All') qs.set('risk', params.risk);
    if (params.region && params.region !== 'All') qs.set('region', params.region);
    const s = qs.toString();
    return request<any>(`/api/churn${s ? `?${s}` : ''}`);
  },
  getForecasting: (status?: string) =>
    request<any>(`/api/forecasting${status && status !== 'All' ? `?status=${encodeURIComponent(status)}` : ''}`),
  getReviews: (sentiment?: string) =>
    request<any>(`/api/reviews${sentiment && sentiment !== 'All' ? `?sentiment=${encodeURIComponent(sentiment)}` : ''}`),
  analyzeReview: (text: string, rating?: number) =>
    request<any>('/api/reviews/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, rating }),
    }),
  listRecCustomers: (search?: string) =>
    request<any[]>(`/api/personalization/customers${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  getRecommendations: (customerId: string) =>
    request<any>(`/api/personalization/${encodeURIComponent(customerId)}`),
  getActions: () => request<any[]>('/api/actions'),
  updateAction: (actionId: string, status: string, reviewer_note = '') =>
    request<any>(`/api/actions/${encodeURIComponent(actionId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, reviewer_note }),
    }),
  askCopilot: (question: string) =>
    request<any>('/api/copilot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    }),
  getDataStatus: () => request<any>('/api/data/status'),
  rerunPipeline: () => request<any>('/api/data/rerun', { method: 'POST' }),
  uploadCsv: (source: string, file: File) => {
    const fd = new FormData();
    fd.append('source', source);
    fd.append('file', file);
    return request<any>('/api/data/upload', { method: 'POST', body: fd });
  },
  runSql: (sql: string, limit = 250) =>
    request<any>('/api/sql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql, limit }),
    }),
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
