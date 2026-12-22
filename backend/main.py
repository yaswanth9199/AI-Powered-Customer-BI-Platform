"""FastAPI REST API & Static Frontend Server for the AI-Powered Customer & Business Intelligence Platform."""

from __future__ import annotations

import datetime as dt
import io
import json
from contextlib import asynccontextmanager
from typing import Any

import pandas as pd
from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from backend.analytics import (
    analyze_review_text_live,
    get_recommendations_for_customer,
    run_all_analytics,
)
from backend.config import DB_PATH, FRONTEND_DIST, RAW_DIR
from backend.copilot import answer_business_question
from backend.data_generator import generate_raw_datasets
from backend.db import (
    execute_readonly_sql,
    get_conn,
    get_table_counts,
    init_schema,
    query_all,
    query_one,
)
from backend.etl import run_etl_pipeline


def bootstrap_if_empty() -> None:
    """Ensure raw datasets, SQLite tables, and ML outputs exist on first startup."""
    init_schema()
    if not (RAW_DIR / "orders.csv").exists():
        generate_raw_datasets(RAW_DIR)
    counts = get_table_counts()
    if counts.get("orders", 0) == 0:
        run_etl_pipeline(RAW_DIR)
    if counts.get("customer_analytics", 0) == 0:
        run_all_analytics()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    bootstrap_if_empty()
    yield


app = FastAPI(
    title="AI-Powered Customer & Business Intelligence Platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Request Schemas ──────────────────────────────────────────────────────────
class CopilotRequest(BaseModel):
    question: str


class LiveReviewRequest(BaseModel):
    text: str
    rating: int | None = None


class SqlRequest(BaseModel):
    sql: str
    limit: int = 250


class ActionDecisionRequest(BaseModel):
    status: str  # Approved | Deferred | Dismissed | Pending Review
    reviewer_note: str = ""


# ─── Health & Meta ────────────────────────────────────────────────────────────
@app.get("/api/health")
def health() -> dict[str, Any]:
    counts = get_table_counts()
    meta = query_all("SELECT model_key, model_name, trained_at FROM ml_metadata")
    return {"status": "ok", "db_path": str(DB_PATH), "table_counts": counts, "models": meta}


# ─── Executive Overview ───────────────────────────────────────────────────────
@app.get("/api/overview")
def get_overview(region: str | None = None) -> dict[str, Any]:
    reg_filter = " AND o.region = ?" if region and region != "All" else ""
    params: tuple[Any, ...] = (region,) if region and region != "All" else ()

    kpis = query_one(f"""
        SELECT
            ROUND(SUM(CASE WHEN o.status != 'Cancelled' THEN o.total_amount ELSE 0 END), 2) AS total_revenue,
            COUNT(CASE WHEN o.status != 'Cancelled' THEN 1 END) AS total_orders,
            COUNT(DISTINCT CASE WHEN o.status != 'Cancelled' THEN o.customer_id END) AS active_customers,
            ROUND(AVG(CASE WHEN o.status != 'Cancelled' THEN o.total_amount END), 2) AS avg_order_value,
            ROUND(SUM(CASE WHEN o.status = 'Returned' THEN 1.0 ELSE 0.0 END) * 100.0 / MAX(COUNT(*), 1), 1) AS return_rate_pct
        FROM orders o
        WHERE 1=1 {reg_filter}
    """, params)

    profit = query_one(f"""
        SELECT ROUND(SUM(oi.profit), 2) AS total_profit
        FROM order_items oi
        JOIN orders o ON o.order_id = oi.order_id
        WHERE o.status != 'Cancelled' {reg_filter}
    """, params)

    total_rev = kpis["total_revenue"] or 0.0
    total_profit = profit["total_profit"] or 0.0
    margin_pct = round((total_profit / max(total_rev, 1.0)) * 100, 1)

    # Last 3m vs prior 3m growth
    monthly_all = query_all(f"""
        SELECT substr(o.order_date, 1, 7) AS period,
               ROUND(SUM(o.total_amount), 2) AS revenue,
               COUNT(*) AS orders
        FROM orders o
        WHERE o.status != 'Cancelled' {reg_filter}
        GROUP BY period
        ORDER BY period ASC
    """, params)
    if len(monthly_all) >= 6:
        r_recent = sum(m["revenue"] for m in monthly_all[-3:])
        r_prev = sum(m["revenue"] for m in monthly_all[-6:-3])
        growth_pct = round(((r_recent - r_prev) / max(r_prev, 1.0)) * 100, 1)
    else:
        growth_pct = 0.0

    # Churn & sentiment snapshot
    churn_snap = query_one("""
        SELECT
            ROUND(AVG(churn_probability) * 100, 1) AS avg_churn_pct,
            SUM(CASE WHEN churn_risk IN ('Critical', 'High') THEN 1 ELSE 0 END) AS high_risk_customers,
            ROUND(SUM(CASE WHEN churn_risk IN ('Critical', 'High') THEN monetary ELSE 0 END), 0) AS revenue_at_risk,
            ROUND(AVG(clv_12m), 0) AS avg_clv_12m
        FROM customer_analytics
    """)
    sent_snap = query_one("""
        SELECT
            ROUND(AVG(rating), 2) AS avg_rating,
            ROUND(SUM(CASE WHEN sentiment_label = 'Positive' THEN 1.0 ELSE 0.0 END) * 100.0 / MAX(COUNT(*), 1), 1) AS positive_pct,
            COUNT(*) AS total_reviews
        FROM reviews
    """)

    # Regional breakdown
    regions = query_all("""
        SELECT o.region,
               ROUND(SUM(CASE WHEN o.status != 'Cancelled' THEN o.total_amount ELSE 0 END), 2) AS revenue,
               COUNT(DISTINCT CASE WHEN o.status != 'Cancelled' THEN o.order_id END) AS orders,
               ROUND(AVG(CASE WHEN d.delay_days > 0 THEN 100.0 ELSE 0.0 END), 1) AS delay_pct
        FROM orders o
        LEFT JOIN deliveries d ON d.order_id = o.order_id
        GROUP BY o.region
        ORDER BY revenue DESC
    """)

    # Category mix
    categories = query_all(f"""
        SELECT p.category,
               ROUND(SUM(oi.line_total), 2) AS revenue,
               ROUND(SUM(oi.profit), 2) AS profit
        FROM order_items oi
        JOIN orders o ON o.order_id = oi.order_id AND o.status != 'Cancelled' {reg_filter}
        JOIN products p ON p.product_id = oi.product_id
        GROUP BY p.category
        ORDER BY revenue DESC
    """, params)

    # Top & Bottom products
    top_products = query_all(f"""
        SELECT p.product_id, p.product_name, p.category,
               ROUND(SUM(oi.line_total), 2) AS revenue,
               ROUND(SUM(oi.profit), 2) AS profit,
               SUM(oi.quantity) AS units
        FROM order_items oi
        JOIN orders o ON o.order_id = oi.order_id AND o.status != 'Cancelled' {reg_filter}
        JOIN products p ON p.product_id = oi.product_id
        GROUP BY p.product_id
        ORDER BY revenue DESC
        LIMIT 6
    """, params)
    bottom_products = query_all(f"""
        SELECT p.product_id, p.product_name, p.category,
               ROUND(SUM(oi.line_total), 2) AS revenue,
               ROUND(SUM(oi.profit), 2) AS profit,
               SUM(oi.quantity) AS units
        FROM order_items oi
        JOIN orders o ON o.order_id = oi.order_id AND o.status != 'Cancelled' {reg_filter}
        JOIN products p ON p.product_id = oi.product_id
        GROUP BY p.product_id
        ORDER BY profit ASC
        LIMIT 5
    """, params)

    # Next month forecast highlight
    next_fc = query_one("SELECT period, predicted_revenue, lower_bound, upper_bound FROM sales_forecast WHERE is_forecast = 1 ORDER BY period ASC LIMIT 1")
    stockout_cnt = query_one("SELECT COUNT(*) AS cnt FROM product_demand WHERE inventory_status = 'Stockout Risk'")["cnt"]
    pending_actions = query_one("SELECT COUNT(*) AS cnt FROM action_items WHERE status = 'Pending Review'")["cnt"]

    # Revenue + forecast series for overview trend chart
    forecast_series = query_all("SELECT * FROM sales_forecast ORDER BY period ASC")

    return {
        "kpis": {
            **kpis,
            "total_profit": total_profit,
            "margin_pct": margin_pct,
            "growth_3m_pct": growth_pct,
            **(churn_snap or {}),
            **(sent_snap or {}),
            "stockout_risk_skus": stockout_cnt,
            "pending_actions": pending_actions,
            "next_month_forecast": next_fc,
        },
        "monthly_trend": monthly_all,
        "forecast_series": forecast_series,
        "regions": regions,
        "categories": categories,
        "top_products": top_products,
        "bottom_products": bottom_products,
    }


# ─── Sales Analysis ───────────────────────────────────────────────────────────
@app.get("/api/sales")
def get_sales_analysis() -> dict[str, Any]:
    monthly = query_all("""
        SELECT substr(o.order_date, 1, 7) AS period,
               ROUND(SUM(o.total_amount), 2) AS revenue,
               ROUND(SUM(o.discount_amount), 2) AS discounts,
               COUNT(*) AS orders,
               ROUND(AVG(o.total_amount), 2) AS aov
        FROM orders o
        WHERE o.status != 'Cancelled'
        GROUP BY period
        ORDER BY period ASC
    """)
    # Compute MoM growth
    for i, row in enumerate(monthly):
        if i == 0:
            row["mom_growth_pct"] = 0.0
        else:
            prev = monthly[i - 1]["revenue"]
            row["mom_growth_pct"] = round(((row["revenue"] - prev) / max(prev, 1.0)) * 100, 1)

    # Seasonal pattern by calendar month (01..12)
    seasonality = query_all("""
        SELECT substr(order_date, 6, 2) AS month_num,
               ROUND(AVG(monthly_rev), 2) AS avg_revenue,
               ROUND(AVG(monthly_ord), 0) AS avg_orders
        FROM (
            SELECT substr(order_date, 1, 7) AS ym, order_date,
                   SUM(total_amount) AS monthly_rev, COUNT(*) AS monthly_ord
            FROM orders WHERE status != 'Cancelled'
            GROUP BY ym
        )
        GROUP BY month_num
        ORDER BY month_num ASC
    """)
    month_names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    for s in seasonality:
        idx = int(s["month_num"]) - 1
        s["month_label"] = month_names[idx] if 0 <= idx < 12 else s["month_num"]

    # Channels & Payments
    channels = query_all("""
        SELECT channel,
               ROUND(SUM(total_amount), 2) AS revenue,
               COUNT(*) AS orders,
               ROUND(AVG(total_amount), 2) AS aov
        FROM orders WHERE status != 'Cancelled'
        GROUP BY channel ORDER BY revenue DESC
    """)
    payments = query_all("""
        SELECT payment_method,
               ROUND(SUM(CASE WHEN payment_status = 'Paid' THEN amount ELSE 0 END), 2) AS paid_amount,
               COUNT(*) AS transactions,
               ROUND(SUM(CASE WHEN payment_status = 'Refunded' THEN 1.0 ELSE 0.0 END) * 100.0 / MAX(COUNT(*), 1), 1) AS refund_pct
        FROM payments
        GROUP BY payment_method ORDER BY paid_amount DESC
    """)

    # All products profitability matrix
    products = query_all("""
        SELECT p.product_id, p.product_name, p.category, p.subcategory, p.brand,
               p.unit_price, p.unit_cost,
               COALESCE(SUM(oi.quantity), 0) AS units,
               ROUND(COALESCE(SUM(oi.line_total), 0), 2) AS revenue,
               ROUND(COALESCE(SUM(oi.profit), 0), 2) AS profit,
               ROUND(COALESCE(SUM(oi.profit), 0) * 100.0 / MAX(COALESCE(SUM(oi.line_total), 0), 1), 1) AS margin_pct,
               (SELECT COUNT(*) FROM returns r WHERE r.product_id = p.product_id) AS returns_count,
               (SELECT ROUND(AVG(rating), 2) FROM reviews rv WHERE rv.product_id = p.product_id) AS avg_rating
        FROM products p
        LEFT JOIN order_items oi ON oi.product_id = p.product_id
        LEFT JOIN orders o ON o.order_id = oi.order_id AND o.status != 'Cancelled'
        GROUP BY p.product_id
        ORDER BY revenue DESC
    """)

    # Region x Category matrix
    region_cat = query_all("""
        SELECT o.region, p.category, ROUND(SUM(oi.line_total), 2) AS revenue
        FROM order_items oi
        JOIN orders o ON o.order_id = oi.order_id AND o.status != 'Cancelled'
        JOIN products p ON p.product_id = oi.product_id
        GROUP BY o.region, p.category
    """)

    # Web conversion funnel
    funnel_raw = query_all("""
        SELECT event_type, COUNT(DISTINCT session_id) AS sessions
        FROM web_events
        GROUP BY event_type
    """)
    funnel_map = {r["event_type"]: r["sessions"] for r in funnel_raw}
    funnel_order = [
        ("page_view", "Page View"),
        ("product_view", "Product View"),
        ("add_to_cart", "Add to Cart"),
        ("checkout_start", "Checkout"),
        ("purchase", "Purchased"),
    ]
    funnel = [{"stage": label, "sessions": funnel_map.get(k, 0)} for k, label in funnel_order]

    return {
        "monthly": monthly,
        "seasonality": seasonality,
        "channels": channels,
        "payments": payments,
        "products": products,
        "region_category": region_cat,
        "funnel": funnel,
    }


# ─── Customers / RFM / CLV / Clusters ─────────────────────────────────────────
@app.get("/api/customers")
def get_customers_analytics(
    segment: str | None = None,
    clv_tier: str | None = None,
    search: str | None = None,
    limit: int = 120,
) -> dict[str, Any]:
    segments = query_all("""
        SELECT rfm_segment,
               COUNT(*) AS customers,
               ROUND(SUM(monetary), 2) AS total_revenue,
               ROUND(AVG(monetary), 2) AS avg_monetary,
               ROUND(AVG(recency_days), 1) AS avg_recency,
               ROUND(AVG(frequency), 1) AS avg_frequency,
               ROUND(AVG(clv_12m), 2) AS avg_clv_12m,
               ROUND(AVG(churn_probability) * 100, 1) AS avg_churn_pct
        FROM customer_analytics
        GROUP BY rfm_segment
        ORDER BY total_revenue DESC
    """)

    clusters = query_all("""
        SELECT cluster_label,
               COUNT(*) AS customers,
               ROUND(AVG(monetary), 2) AS avg_spend,
               ROUND(AVG(frequency), 1) AS avg_freq,
               ROUND(AVG(recency_days), 1) AS avg_recency,
               ROUND(AVG(return_rate) * 100, 1) AS avg_return_pct,
               ROUND(AVG(clv_12m), 2) AS avg_clv_12m
        FROM customer_analytics
        GROUP BY cluster_label
        ORDER BY avg_spend DESC
    """)

    clv_tiers = query_all("""
        SELECT clv_tier, COUNT(*) AS customers,
               ROUND(SUM(clv_12m), 2) AS total_clv_12m,
               ROUND(SUM(clv_36m), 2) AS total_clv_36m,
               ROUND(AVG(clv_12m), 2) AS avg_clv_12m
        FROM customer_analytics
        GROUP BY clv_tier
        ORDER BY avg_clv_12m DESC
    """)

    # Scatter plot sample (recency vs monetary, colored by segment)
    scatter = query_all("""
        SELECT c.customer_id, c.full_name, ca.recency_days, ca.frequency, ca.monetary,
               ca.rfm_segment, ca.cluster_label, ca.clv_12m,
               ROUND(ca.churn_probability * 100, 1) AS churn_pct
        FROM customer_analytics ca
        JOIN customers c ON c.customer_id = ca.customer_id
        LIMIT 450
    """)

    where_clauses = ["1=1"]
    params: list[Any] = []
    if segment and segment != "All":
        where_clauses.append("ca.rfm_segment = ?")
        params.append(segment)
    if clv_tier and clv_tier != "All":
        where_clauses.append("ca.clv_tier = ?")
        params.append(clv_tier)
    if search:
        where_clauses.append("(c.full_name LIKE ? OR c.customer_id LIKE ? OR c.city LIKE ?)")
        like = f"%{search}%"
        params.extend([like, like, like])
    params.append(limit)

    rows = query_all(f"""
        SELECT c.customer_id, c.full_name, c.email, c.region, c.city, c.acquisition_channel, c.loyalty_tier,
               ca.recency_days, ca.frequency, ca.monetary, ca.avg_order_value,
               ca.r_score, ca.f_score, ca.m_score, ca.rfm_code, ca.rfm_segment,
               ca.cluster_label, ca.clv_12m, ca.clv_36m, ca.clv_tier,
               ROUND(ca.churn_probability * 100, 1) AS churn_pct, ca.churn_risk,
               ROUND(ca.return_rate * 100, 1) AS return_pct, ca.avg_rating
        FROM customer_analytics ca
        JOIN customers c ON c.customer_id = ca.customer_id
        WHERE {' AND '.join(where_clauses)}
        ORDER BY ca.monetary DESC
        LIMIT ?
    """, tuple(params))

    meta = query_one("SELECT metrics_json FROM ml_metadata WHERE model_key = 'churn_model'")
    silhouette = json.loads(meta["metrics_json"]).get("silhouette_score", 0.0) if meta else 0.0

    # Acquisition channel LTV breakdown
    acq_channels = query_all("""
        SELECT c.acquisition_channel, COUNT(*) AS customers,
               ROUND(AVG(ca.monetary), 2) AS avg_spend,
               ROUND(AVG(ca.clv_12m), 2) AS avg_clv_12m,
               ROUND(AVG(ca.churn_probability) * 100, 1) AS avg_churn_pct
        FROM customer_analytics ca
        JOIN customers c ON c.customer_id = ca.customer_id
        GROUP BY c.acquisition_channel
        ORDER BY avg_clv_12m DESC
    """)

    return {
        "segments": segments,
        "clusters": clusters,
        "silhouette_score": silhouette,
        "clv_tiers": clv_tiers,
        "acquisition_channels": acq_channels,
        "scatter": scatter,
        "customers": rows,
    }


# ─── Churn Prediction ─────────────────────────────────────────────────────────
@app.get("/api/churn")
def get_churn(risk: str | None = None, region: str | None = None) -> dict[str, Any]:
    meta_row = query_one("SELECT model_name, metrics_json, trained_at FROM ml_metadata WHERE model_key = 'churn_model'")
    model_metrics = json.loads(meta_row["metrics_json"]) if meta_row else {}

    distribution = query_all("""
        SELECT churn_risk, COUNT(*) AS customers,
               ROUND(SUM(monetary), 2) AS revenue_at_risk,
               ROUND(SUM(clv_12m), 2) AS clv_at_risk,
               ROUND(AVG(recency_days), 1) AS avg_recency
        FROM customer_analytics
        GROUP BY churn_risk
    """)
    order_map = {"Critical": 0, "High": 1, "Medium": 2, "Low": 3}
    distribution.sort(key=lambda x: order_map.get(x["churn_risk"], 9))

    by_region = query_all("""
        SELECT c.region,
               COUNT(*) AS customers,
               ROUND(AVG(ca.churn_probability) * 100, 1) AS avg_churn_pct,
               SUM(CASE WHEN ca.churn_risk IN ('Critical', 'High') THEN 1 ELSE 0 END) AS high_risk_cnt
        FROM customer_analytics ca
        JOIN customers c ON c.customer_id = ca.customer_id
        GROUP BY c.region
        ORDER BY avg_churn_pct DESC
    """)

    where = ["1=1"]
    params: list[Any] = []
    if risk and risk != "All":
        where.append("ca.churn_risk = ?")
        params.append(risk)
    if region and region != "All":
        where.append("c.region = ?")
        params.append(region)

    at_risk = query_all(f"""
        SELECT c.customer_id, c.full_name, c.email, c.region, c.city, c.loyalty_tier,
               ca.recency_days, ca.frequency, ca.monetary, ca.clv_12m,
               ROUND(ca.churn_probability * 100, 1) AS churn_pct, ca.churn_risk,
               ca.churn_drivers_json, ca.rfm_segment,
               ROUND(ca.return_rate * 100, 1) AS return_pct,
               ROUND(ca.delay_rate * 100, 1) AS delay_pct,
               ca.avg_rating, ca.avg_sentiment
        FROM customer_analytics ca
        JOIN customers c ON c.customer_id = ca.customer_id
        WHERE {' AND '.join(where)}
        ORDER BY ca.churn_probability DESC, ca.monetary DESC
        LIMIT 120
    """, tuple(params))

    for r in at_risk:
        r["drivers"] = json.loads(r.pop("churn_drivers_json") or "[]")

    return {
        "model_metrics": model_metrics,
        "trained_at": meta_row["trained_at"] if meta_row else None,
        "distribution": distribution,
        "by_region": by_region,
        "customers": at_risk,
    }


# ─── Sales & Demand Forecasting ───────────────────────────────────────────────
@app.get("/api/forecasting")
def get_forecasting(status: str | None = None) -> dict[str, Any]:
    sales_fc = query_all("SELECT * FROM sales_forecast ORDER BY period ASC")
    fc_meta = query_one("SELECT model_name, metrics_json, trained_at FROM ml_metadata WHERE model_key = 'sales_forecast'")
    dem_meta = query_one("SELECT model_name, metrics_json, trained_at FROM ml_metadata WHERE model_key = 'demand_forecast'")

    where = "WHERE pd.inventory_status = ?" if status and status != "All" else ""
    params: tuple[Any, ...] = (status,) if status and status != "All" else ()
    demand = query_all(f"""
        SELECT p.product_id, p.product_name, p.category, p.brand, p.unit_price, p.unit_cost, p.supplier_lead_days,
               pd.avg_monthly_units, pd.recent_30d_units, pd.forecast_30d, pd.forecast_60d, pd.forecast_90d,
               pd.stock_level, pd.reorder_point, pd.days_of_supply, pd.inventory_status,
               pd.recommended_reorder_qty, pd.trend_pct
        FROM product_demand pd
        JOIN products p ON p.product_id = pd.product_id
        {where}
        ORDER BY
            CASE pd.inventory_status
                WHEN 'Stockout Risk' THEN 0
                WHEN 'Reorder Soon' THEN 1
                WHEN 'Overstock Risk' THEN 2
                ELSE 3
            END,
            pd.forecast_30d DESC
    """, params)

    category_demand = query_all("""
        SELECT p.category,
               ROUND(SUM(pd.forecast_30d), 0) AS forecast_30d,
               ROUND(SUM(pd.forecast_60d), 0) AS forecast_60d,
               ROUND(SUM(pd.forecast_90d), 0) AS forecast_90d,
               SUM(pd.stock_level) AS total_stock,
               SUM(CASE WHEN pd.inventory_status = 'Stockout Risk' THEN 1 ELSE 0 END) AS stockout_skus
        FROM product_demand pd
        JOIN products p ON p.product_id = pd.product_id
        GROUP BY p.category
        ORDER BY forecast_30d DESC
    """)

    return {
        "sales_forecast": sales_fc,
        "sales_model_metrics": json.loads(fc_meta["metrics_json"]) if fc_meta else {},
        "demand_summary": json.loads(dem_meta["metrics_json"]) if dem_meta else {},
        "demand_products": demand,
        "category_demand": category_demand,
    }


# ─── AI / NLP Review Sentiment ────────────────────────────────────────────────
@app.get("/api/reviews")
def get_reviews_analytics(sentiment: str | None = None, limit: int = 80) -> dict[str, Any]:
    meta = query_one("SELECT metrics_json, trained_at FROM ml_metadata WHERE model_key = 'nlp_sentiment'")
    model_metrics = json.loads(meta["metrics_json"]) if meta else {}

    sent_dist = query_all("""
        SELECT sentiment_label, COUNT(*) AS count, ROUND(AVG(rating), 2) AS avg_rating
        FROM reviews
        GROUP BY sentiment_label
    """)
    rating_dist = query_all("""
        SELECT rating, COUNT(*) AS count FROM reviews GROUP BY rating ORDER BY rating ASC
    """)
    monthly_sent = query_all("""
        SELECT substr(review_date, 1, 7) AS period,
               ROUND(AVG(sentiment_score), 3) AS avg_sentiment,
               ROUND(AVG(rating), 2) AS avg_rating,
               COUNT(*) AS review_count
        FROM reviews
        GROUP BY period
        ORDER BY period ASC
    """)

    # Aspect counts split by Positive vs Negative
    all_rev = query_all("SELECT sentiment_label, aspects_json FROM reviews")
    aspect_stats: dict[str, dict[str, int]] = {}
    for row in all_rev:
        lbl = row["sentiment_label"]
        for asp in json.loads(row["aspects_json"] or "[]"):
            aspect_stats.setdefault(asp, {"aspect": asp, "positive": 0, "neutral": 0, "negative": 0, "total": 0})
            if lbl == "Positive":
                aspect_stats[asp]["positive"] += 1
            elif lbl == "Negative":
                aspect_stats[asp]["negative"] += 1
            else:
                aspect_stats[asp]["neutral"] += 1
            aspect_stats[asp]["total"] += 1
    aspects = sorted(aspect_stats.values(), key=lambda x: x["negative"], reverse=True)

    # Product review hotspots
    product_hotspots = query_all("""
        SELECT p.product_id, p.product_name, p.category,
               COUNT(r.review_id) AS review_count,
               ROUND(AVG(r.rating), 2) AS avg_rating,
               ROUND(AVG(r.sentiment_score), 3) AS avg_sentiment,
               SUM(CASE WHEN r.sentiment_label = 'Negative' THEN 1 ELSE 0 END) AS negative_count
        FROM reviews r
        JOIN products p ON p.product_id = r.product_id
        GROUP BY p.product_id
        HAVING review_count >= 5
        ORDER BY negative_count DESC, avg_sentiment ASC
        LIMIT 12
    """)

    # Return reasons & carrier delays
    return_reasons = query_all("""
        SELECT reason, COUNT(*) AS count, ROUND(SUM(refund_amount), 2) AS refunded
        FROM returns GROUP BY reason ORDER BY count DESC
    """)
    carrier_perf = query_all("""
        SELECT carrier, COUNT(*) AS shipments,
               ROUND(AVG(CASE WHEN delay_days > 0 THEN 100.0 ELSE 0.0 END), 1) AS delay_pct,
               ROUND(AVG(delay_days), 2) AS avg_delay_days,
               ROUND(AVG(shipping_cost), 2) AS avg_cost
        FROM deliveries GROUP BY carrier ORDER BY delay_pct DESC
    """)

    where = "WHERE r.sentiment_label = ?" if sentiment and sentiment != "All" else ""
    params: tuple[Any, ...] = (sentiment, limit) if sentiment and sentiment != "All" else (limit,)
    recent_reviews = query_all(f"""
        SELECT r.review_id, r.product_id, p.product_name, c.full_name AS customer_name,
               r.rating, r.review_text, r.review_date, r.sentiment_score, r.sentiment_label, r.aspects_json
        FROM reviews r
        JOIN products p ON p.product_id = r.product_id
        JOIN customers c ON c.customer_id = r.customer_id
        {where}
        ORDER BY r.review_date DESC
        LIMIT ?
    """, params)
    for rr in recent_reviews:
        rr["aspects"] = json.loads(rr.pop("aspects_json") or "[]")

    return {
        "model_metrics": model_metrics,
        "sentiment_distribution": sent_dist,
        "rating_distribution": rating_dist,
        "monthly_sentiment": monthly_sent,
        "aspects": aspects,
        "product_hotspots": product_hotspots,
        "return_reasons": return_reasons,
        "carrier_performance": carrier_perf,
        "reviews": recent_reviews,
    }


@app.post("/api/reviews/analyze")
def analyze_review_endpoint(req: LiveReviewRequest) -> dict[str, Any]:
    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Review text cannot be empty.")
    return analyze_review_text_live(req.text, req.rating)


# ─── Personalization & Recommendations ────────────────────────────────────────
@app.get("/api/personalization/customers")
def list_customers_for_recs(search: str | None = None, limit: int = 40) -> list[dict[str, Any]]:
    if search:
        like = f"%{search}%"
        return query_all("""
            SELECT c.customer_id, c.full_name, c.region, ca.rfm_segment, ca.monetary, ca.frequency, ca.clv_12m
            FROM customers c
            JOIN customer_analytics ca ON ca.customer_id = c.customer_id
            WHERE c.full_name LIKE ? OR c.customer_id LIKE ?
            ORDER BY ca.monetary DESC LIMIT ?
        """, (like, like, limit))
    return query_all("""
        SELECT c.customer_id, c.full_name, c.region, ca.rfm_segment, ca.monetary, ca.frequency, ca.clv_12m
        FROM customers c
        JOIN customer_analytics ca ON ca.customer_id = c.customer_id
        ORDER BY ca.monetary DESC LIMIT ?
    """, (limit,))


@app.get("/api/personalization/{customer_id}")
def get_customer_recommendations(customer_id: str, top_n: int = Query(default=8, ge=1, le=20)) -> dict[str, Any]:
    res = get_recommendations_for_customer(customer_id.upper(), top_n=top_n)
    if not res["customer"]:
        raise HTTPException(status_code=404, detail=f"Customer {customer_id} not found.")
    return res


# ─── Human-in-the-Loop Action Center ──────────────────────────────────────────
@app.get("/api/actions")
def get_actions() -> list[dict[str, Any]]:
    return query_all("""
        SELECT * FROM action_items
        ORDER BY
            CASE priority WHEN 'Critical' THEN 0 WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END,
            action_id ASC
    """)


@app.patch("/api/actions/{action_id}")
def update_action_status(action_id: str, req: ActionDecisionRequest) -> dict[str, Any]:
    allowed = {"Approved", "Deferred", "Dismissed", "Pending Review"}
    if req.status not in allowed:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of {sorted(allowed)}.")
    existing = query_one("SELECT action_id FROM action_items WHERE action_id = ?", (action_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="Action item not found.")
    reviewed_at = dt.datetime.now().replace(microsecond=0).isoformat() if req.status != "Pending Review" else None
    with get_conn() as conn:
        conn.execute(
            "UPDATE action_items SET status = ?, reviewed_at = ?, reviewer_note = ? WHERE action_id = ?",
            (req.status, reviewed_at, req.reviewer_note, action_id),
        )
        conn.commit()
    return query_one("SELECT * FROM action_items WHERE action_id = ?", (action_id,))


# ─── AI Business Copilot ──────────────────────────────────────────────────────
@app.post("/api/copilot")
def copilot_ask(req: CopilotRequest) -> dict[str, Any]:
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")
    return answer_business_question(req.question)


# ─── Data Hub: ETL, SQL Explorer, CSV Upload & Export ─────────────────────────
PRESET_QUERIES = [
    {
        "title": "Current Revenue & Profit Summary",
        "group": "Sales",
        "sql": """SELECT
    COUNT(DISTINCT CASE WHEN o.status != 'Cancelled' THEN o.order_id END) AS total_orders,
    ROUND(SUM(CASE WHEN o.status != 'Cancelled' THEN o.total_amount ELSE 0 END), 2) AS total_revenue,
    ROUND(AVG(CASE WHEN o.status != 'Cancelled' THEN o.total_amount END), 2) AS avg_order_value,
    ROUND(SUM(CASE WHEN o.status = 'Returned' THEN 1.0 ELSE 0.0 END) * 100.0 / COUNT(*), 1) AS return_rate_pct
FROM orders o;""",
    },
    {
        "title": "Top 10 Revenue-Generating Products",
        "group": "Sales",
        "sql": """SELECT p.product_id, p.product_name, p.category,
       SUM(oi.quantity) AS units_sold,
       ROUND(SUM(oi.line_total), 2) AS revenue,
       ROUND(SUM(oi.profit), 2) AS net_profit
FROM order_items oi
JOIN orders o ON o.order_id = oi.order_id AND o.status != 'Cancelled'
JOIN products p ON p.product_id = oi.product_id
GROUP BY p.product_id
ORDER BY revenue DESC
LIMIT 10;""",
    },
    {
        "title": "Regional Sales & Delivery Delays",
        "group": "Sales",
        "sql": """SELECT o.region,
       COUNT(DISTINCT o.order_id) AS orders,
       ROUND(SUM(o.total_amount), 2) AS revenue,
       ROUND(AVG(CASE WHEN d.delay_days > 0 THEN 100.0 ELSE 0.0 END), 1) AS delayed_pct
FROM orders o
LEFT JOIN deliveries d ON d.order_id = o.order_id
WHERE o.status != 'Cancelled'
GROUP BY o.region
ORDER BY revenue DESC;""",
    },
    {
        "title": "Most Valuable & Loyal Customers (RFM + CLV)",
        "group": "Customers",
        "sql": """SELECT c.customer_id, c.full_name, c.region, ca.rfm_segment,
       ca.frequency, ROUND(ca.monetary, 2) AS total_spend,
       ROUND(ca.clv_12m, 2) AS clv_12m, ROUND(ca.clv_36m, 2) AS clv_36m
FROM customer_analytics ca
JOIN customers c ON c.customer_id = ca.customer_id
ORDER BY ca.clv_12m DESC
LIMIT 15;""",
    },
    {
        "title": "High Churn Risk Accounts",
        "group": "Prediction",
        "sql": """SELECT c.customer_id, c.full_name, c.region, ca.recency_days,
       ROUND(ca.monetary, 2) AS historical_spend,
       ROUND(ca.churn_probability * 100, 1) AS churn_pct,
       ca.churn_risk
FROM customer_analytics ca
JOIN customers c ON c.customer_id = ca.customer_id
WHERE ca.churn_risk IN ('Critical', 'High')
ORDER BY ca.churn_probability DESC, ca.monetary DESC
LIMIT 20;""",
    },
    {
        "title": "SKUs with Stockout Risk (30d Demand)",
        "group": "Prediction",
        "sql": """SELECT p.product_id, p.product_name, p.category,
       pd.stock_level, pd.forecast_30d, pd.days_of_supply,
       pd.inventory_status, pd.recommended_reorder_qty
FROM product_demand pd
JOIN products p ON p.product_id = pd.product_id
WHERE pd.inventory_status IN ('Stockout Risk', 'Reorder Soon')
ORDER BY pd.days_of_supply ASC;""",
    },
    {
        "title": "Negative Reviews & Sentiment Hotspots",
        "group": "AI",
        "sql": """SELECT p.product_name, p.category, COUNT(*) AS negative_reviews,
       ROUND(AVG(r.rating), 2) AS avg_rating,
       ROUND(AVG(r.sentiment_score), 3) AS avg_sentiment
FROM reviews r
JOIN products p ON p.product_id = r.product_id
WHERE r.sentiment_label = 'Negative'
GROUP BY r.product_id
ORDER BY negative_reviews DESC
LIMIT 10;""",
    },
]


@app.get("/api/data/status")
def get_data_status() -> dict[str, Any]:
    counts = get_table_counts()
    etl_logs = query_all("SELECT * FROM etl_runs ORDER BY run_id DESC LIMIT 27")
    models = query_all("SELECT model_key, model_name, metrics_json, trained_at FROM ml_metadata")
    for m in models:
        m["metrics"] = json.loads(m.pop("metrics_json") or "{}")
    return {
        "table_counts": counts,
        "etl_logs": etl_logs,
        "models": models,
        "preset_queries": PRESET_QUERIES,
    }


@app.post("/api/data/rerun")
def rerun_pipeline() -> dict[str, Any]:
    etl_logs = run_etl_pipeline(RAW_DIR)
    ml_summary = run_all_analytics()
    return {"status": "success", "etl_sources": len(etl_logs), "ml_summary": ml_summary}


@app.post("/api/data/upload")
async def upload_csv(source: str = Form(...), file: UploadFile = File(...)) -> dict[str, Any]:
    allowed = {"customers", "products", "orders", "order_items", "payments", "web_events", "reviews", "returns", "deliveries"}
    if source not in allowed:
        raise HTTPException(status_code=400, detail=f"Unknown source '{source}'.")
    content = await file.read()
    try:
        df = pd.read_csv(io.BytesIO(content))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid CSV file: {exc}")
    if df.empty:
        raise HTTPException(status_code=400, detail="Uploaded CSV contains no rows.")
    target = RAW_DIR / f"{source}.csv"
    df.to_csv(target, index=False)
    etl_logs = run_etl_pipeline(RAW_DIR)
    ml_summary = run_all_analytics()
    return {
        "status": "uploaded_and_processed",
        "source": source,
        "rows_uploaded": len(df),
        "etl_sources": len(etl_logs),
        "ml_summary": ml_summary,
    }


@app.post("/api/sql")
def run_sql_endpoint(req: SqlRequest) -> dict[str, Any]:
    try:
        return execute_readonly_sql(req.sql, limit=min(max(req.limit, 1), 1000))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"SQL Error: {exc}")


@app.get("/api/export/{dataset}")
def export_dataset_csv(dataset: str):
    queries = {
        "customers": "SELECT c.*, ca.rfm_segment, ca.cluster_label, ca.clv_12m, ca.clv_36m, ca.churn_probability, ca.churn_risk FROM customers c LEFT JOIN customer_analytics ca ON ca.customer_id = c.customer_id",
        "churn": "SELECT c.customer_id, c.full_name, c.email, c.region, ca.recency_days, ca.frequency, ca.monetary, ca.churn_probability, ca.churn_risk, ca.clv_12m FROM customer_analytics ca JOIN customers c ON c.customer_id = ca.customer_id ORDER BY ca.churn_probability DESC",
        "demand": "SELECT p.product_id, p.product_name, p.category, pd.* FROM product_demand pd JOIN products p ON p.product_id = pd.product_id",
        "forecast": "SELECT * FROM sales_forecast ORDER BY period ASC",
        "reviews": "SELECT r.review_id, r.product_id, p.product_name, r.rating, r.sentiment_score, r.sentiment_label, r.aspects_json, r.review_text, r.review_date FROM reviews r JOIN products p ON p.product_id = r.product_id",
        "actions": "SELECT * FROM action_items",
    }
    if dataset not in queries:
        raise HTTPException(status_code=404, detail="Unknown export dataset.")
    with get_conn() as conn:
        df = pd.read_sql_query(queries[dataset], conn)
    buf = io.StringIO()
    df.to_csv(buf, index=False)
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=ai_bi_platform_{dataset}.csv"},
    )


# ─── Serve Built React SPA ────────────────────────────────────────────────────
if (FRONTEND_DIST / "assets").exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="assets")


@app.get("/{full_path:path}")
def serve_spa(full_path: str):
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API endpoint not found.")
    candidate = FRONTEND_DIST / full_path
    if full_path and candidate.exists() and candidate.is_file():
        return FileResponse(str(candidate))
    index = FRONTEND_DIST / "index.html"
    if index.exists():
        return FileResponse(
            str(index),
            headers={"Cache-Control": "no-store, no-cache, must-revalidate, max-age=0"},
        )
    return {"message": "AI-Powered Customer & Business Intelligence Platform API is running. Build frontend in frontend/ to view the dashboard."}
