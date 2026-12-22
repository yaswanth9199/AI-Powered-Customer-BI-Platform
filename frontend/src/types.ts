export type PageId =
  | 'overview'
  | 'sales'
  | 'customers'
  | 'churn'
  | 'forecasting'
  | 'reviews'
  | 'personalization'
  | 'actions'
  | 'datahub';

export interface OverviewResponse {
  kpis: {
    total_revenue: number;
    total_profit: number;
    margin_pct: number;
    total_orders: number;
    active_customers: number;
    avg_order_value: number;
    return_rate_pct: number;
    growth_3m_pct: number;
    avg_churn_pct: number;
    high_risk_customers: number;
    revenue_at_risk: number;
    avg_clv_12m: number;
    avg_rating: number;
    positive_pct: number;
    total_reviews: number;
    stockout_risk_skus: number;
    pending_actions: number;
    next_month_forecast: {
      period: string;
      predicted_revenue: number;
      lower_bound: number;
      upper_bound: number;
    } | null;
  };
  monthly_trend: { period: string; revenue: number; orders: number }[];
  forecast_series: {
    period: string;
    actual_revenue: number | null;
    predicted_revenue: number;
    lower_bound: number;
    upper_bound: number;
    is_forecast: number;
  }[];
  regions: { region: string; revenue: number; orders: number; delay_pct: number }[];
  categories: { category: string; revenue: number; profit: number }[];
  top_products: { product_id: string; product_name: string; category: string; revenue: number; profit: number; units: number }[];
  bottom_products: { product_id: string; product_name: string; category: string; revenue: number; profit: number; units: number }[];
}

export interface CopilotResponse {
  category: string;
  answer: string;
  sql_used: string;
  highlights: Record<string, any>[];
  follow_ups: string[];
}
