import re
import sqlite3
from typing import Any

from backend.config import DB_PATH

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS customers (
    customer_id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT,
    region TEXT,
    city TEXT,
    age INTEGER,
    gender TEXT,
    acquisition_channel TEXT,
    signup_date TEXT,
    loyalty_tier TEXT
);

CREATE TABLE IF NOT EXISTS products (
    product_id TEXT PRIMARY KEY,
    product_name TEXT NOT NULL,
    category TEXT,
    subcategory TEXT,
    brand TEXT,
    unit_price REAL,
    unit_cost REAL,
    stock_level INTEGER,
    reorder_point INTEGER,
    supplier_lead_days INTEGER
);

CREATE TABLE IF NOT EXISTS orders (
    order_id TEXT PRIMARY KEY,
    customer_id TEXT,
    order_date TEXT,
    status TEXT,
    channel TEXT,
    region TEXT,
    discount_amount REAL,
    total_amount REAL,
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id)
);

CREATE TABLE IF NOT EXISTS order_items (
    item_id TEXT PRIMARY KEY,
    order_id TEXT,
    product_id TEXT,
    quantity INTEGER,
    unit_price REAL,
    unit_cost REAL,
    line_total REAL,
    profit REAL,
    FOREIGN KEY (order_id) REFERENCES orders(order_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id)
);

CREATE TABLE IF NOT EXISTS payments (
    payment_id TEXT PRIMARY KEY,
    order_id TEXT,
    payment_method TEXT,
    payment_status TEXT,
    amount REAL,
    paid_at TEXT,
    FOREIGN KEY (order_id) REFERENCES orders(order_id)
);

CREATE TABLE IF NOT EXISTS web_events (
    event_id TEXT PRIMARY KEY,
    customer_id TEXT,
    session_id TEXT,
    product_id TEXT,
    event_type TEXT,
    device TEXT,
    event_timestamp TEXT
);

CREATE TABLE IF NOT EXISTS reviews (
    review_id TEXT PRIMARY KEY,
    order_id TEXT,
    product_id TEXT,
    customer_id TEXT,
    rating INTEGER,
    review_text TEXT,
    review_date TEXT,
    sentiment_score REAL,
    sentiment_label TEXT,
    aspects_json TEXT
);

CREATE TABLE IF NOT EXISTS returns (
    return_id TEXT PRIMARY KEY,
    order_id TEXT,
    product_id TEXT,
    reason TEXT,
    refund_amount REAL,
    return_date TEXT,
    status TEXT
);

CREATE TABLE IF NOT EXISTS deliveries (
    delivery_id TEXT PRIMARY KEY,
    order_id TEXT,
    carrier TEXT,
    region TEXT,
    shipped_date TEXT,
    promised_date TEXT,
    delivered_date TEXT,
    delivery_status TEXT,
    shipping_cost REAL,
    delay_days INTEGER
);

CREATE TABLE IF NOT EXISTS etl_runs (
    run_id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_name TEXT,
    raw_rows INTEGER,
    cleaned_rows INTEGER,
    duplicates_removed INTEGER,
    nulls_imputed INTEGER,
    anomalies_fixed INTEGER,
    status TEXT,
    notes TEXT,
    run_at TEXT
);

CREATE TABLE IF NOT EXISTS customer_analytics (
    customer_id TEXT PRIMARY KEY,
    recency_days INTEGER,
    frequency INTEGER,
    monetary REAL,
    avg_order_value REAL,
    tenure_days INTEGER,
    r_score INTEGER,
    f_score INTEGER,
    m_score INTEGER,
    rfm_code TEXT,
    rfm_segment TEXT,
    kmeans_cluster INTEGER,
    cluster_label TEXT,
    return_rate REAL,
    avg_rating REAL,
    avg_sentiment REAL,
    delay_rate REAL,
    web_sessions INTEGER,
    cart_abandon_rate REAL,
    churn_probability REAL,
    churn_risk TEXT,
    churn_drivers_json TEXT,
    clv_12m REAL,
    clv_36m REAL,
    clv_tier TEXT
);

CREATE TABLE IF NOT EXISTS product_demand (
    product_id TEXT PRIMARY KEY,
    avg_monthly_units REAL,
    recent_30d_units INTEGER,
    forecast_30d REAL,
    forecast_60d REAL,
    forecast_90d REAL,
    stock_level INTEGER,
    reorder_point INTEGER,
    days_of_supply REAL,
    inventory_status TEXT,
    recommended_reorder_qty INTEGER,
    trend_pct REAL
);

CREATE TABLE IF NOT EXISTS sales_forecast (
    period TEXT PRIMARY KEY,
    actual_revenue REAL,
    predicted_revenue REAL,
    lower_bound REAL,
    upper_bound REAL,
    actual_orders INTEGER,
    predicted_orders INTEGER,
    is_forecast INTEGER
);

CREATE TABLE IF NOT EXISTS action_items (
    action_id TEXT PRIMARY KEY,
    category TEXT,
    priority TEXT,
    title TEXT,
    description TEXT,
    evidence TEXT,
    expected_impact TEXT,
    target_metric TEXT,
    status TEXT,
    owner_role TEXT,
    created_at TEXT,
    reviewed_at TEXT,
    reviewer_note TEXT
);

CREATE TABLE IF NOT EXISTS ml_metadata (
    model_key TEXT PRIMARY KEY,
    model_name TEXT,
    metrics_json TEXT,
    trained_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_date ON orders(order_date);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product ON order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_order ON deliveries(order_id);
CREATE INDEX IF NOT EXISTS idx_returns_order ON returns(order_id);
CREATE INDEX IF NOT EXISTS idx_web_events_customer ON web_events(customer_id);
"""


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_schema() -> None:
    with get_conn() as conn:
        conn.executescript(SCHEMA_SQL)
        conn.commit()


def query_all(sql: str, params: tuple[Any, ...] = ()) -> list[dict[str, Any]]:
    with get_conn() as conn:
        cur = conn.execute(sql, params)
        return [dict(row) for row in cur.fetchall()]


def query_one(sql: str, params: tuple[Any, ...] = ()) -> dict[str, Any] | None:
    rows = query_all(sql, params)
    return rows[0] if rows else None


FORBIDDEN_SQL_PATTERN = re.compile(
    r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|ATTACH|DETACH|PRAGMA|VACUUM|REINDEX)\b",
    re.IGNORECASE,
)


def execute_readonly_sql(sql: str, limit: int = 500) -> dict[str, Any]:
    cleaned = sql.strip().rstrip(";").strip()
    if not cleaned:
        raise ValueError("SQL query cannot be empty.")
    if ";" in cleaned:
        raise ValueError("Only a single SQL SELECT statement is allowed.")
    if not re.match(r"^(SELECT|WITH)\b", cleaned, re.IGNORECASE):
        raise ValueError("Only read-only SELECT / WITH queries are allowed.")
    if FORBIDDEN_SQL_PATTERN.search(cleaned):
        raise ValueError("Write or DDL operations are not permitted in the SQL Explorer.")

    with get_conn() as conn:
        cur = conn.execute(cleaned)
        columns = [desc[0] for desc in cur.description] if cur.description else []
        rows = cur.fetchmany(limit + 1)
        truncated = len(rows) > limit
        data = [dict(zip(columns, row)) for row in rows[:limit]]
    return {
        "columns": columns,
        "rows": data,
        "row_count": len(data),
        "truncated": truncated,
    }


def get_table_counts() -> dict[str, int]:
    tables = [
        "customers",
        "products",
        "orders",
        "order_items",
        "payments",
        "web_events",
        "reviews",
        "returns",
        "deliveries",
        "customer_analytics",
        "product_demand",
        "action_items",
    ]
    counts: dict[str, int] = {}
    with get_conn() as conn:
        for t in tables:
            try:
                counts[t] = conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
            except sqlite3.OperationalError:
                counts[t] = 0
    return counts
