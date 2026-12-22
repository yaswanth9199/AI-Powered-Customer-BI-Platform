"""Deterministic, database-grounded AI Business Copilot.

Answers all Expected Business Questions from Section 6 of the Problem Statement
Document (and related ad-hoc questions) directly from live SQLite analytics
tables so every cited metric, customer, product, and forecast is verifiable.
"""

from __future__ import annotations

import json
import re
from typing import Any

from backend.db import query_all, query_one


def answer_business_question(question: str) -> dict[str, Any]:
    q = question.lower().strip()

    # 1. Churn prediction
    if any(k in q for k in ["churn", "leave", "stop purchasing", "likely to leave", "retention"]):
        summary = query_one("""
            SELECT
                COUNT(*) AS total,
                SUM(CASE WHEN churn_risk IN ('Critical', 'High') THEN 1 ELSE 0 END) AS high_risk,
                ROUND(SUM(CASE WHEN churn_risk IN ('Critical', 'High') THEN monetary ELSE 0 END), 2) AS rev_at_risk,
                ROUND(AVG(churn_probability) * 100, 1) AS avg_prob
            FROM customer_analytics
        """)
        top_risk = query_all("""
            SELECT c.customer_id, c.full_name, c.region, ca.monetary, ca.recency_days,
                   ROUND(ca.churn_probability * 100, 1) AS churn_pct, ca.churn_risk, ca.churn_drivers_json
            FROM customer_analytics ca
            JOIN customers c ON c.customer_id = ca.customer_id
            ORDER BY ca.churn_probability DESC
            LIMIT 5
        """)
        lines = [
            f"**{summary['high_risk']}** customers ({summary['avg_prob']}% avg churn probability) are flagged as **High or Critical** churn risk, representing **${summary['rev_at_risk']:,.2f}** in historical revenue.",
            "",
            "Top 5 customers most likely to churn:",
        ]
        for r in top_risk:
            drivers = ", ".join(json.loads(r["churn_drivers_json"])[:2])
            lines.append(f"- **{r['full_name']}** (`{r['customer_id']}`, {r['region']}): **{r['churn_pct']}%** risk · {r['recency_days']}d inactive · ${r['monetary']:,.0f} spend · _{drivers}_")
        return {
            "category": "Prediction · Churn",
            "answer": "\n".join(lines),
            "sql_used": "SELECT ... FROM customer_analytics ORDER BY churn_probability DESC LIMIT 5",
            "highlights": top_risk,
            "follow_ups": ["Which regions perform best?", "What are the most common complaints?", "Who are our most valuable customers?"],
        }

    # 2. Sales forecast / next month
    if any(k in q for k in ["next month", "forecast", "future sales", "predict sales", "projection"]):
        fc = query_all("""
            SELECT period, predicted_revenue, lower_bound, upper_bound, predicted_orders
            FROM sales_forecast
            WHERE is_forecast = 1
            ORDER BY period ASC
            LIMIT 3
        """)
        last_actual = query_one("""
            SELECT period, actual_revenue, actual_orders
            FROM sales_forecast
            WHERE is_forecast = 0
            ORDER BY period DESC
            LIMIT 1
        """)
        if fc:
            nxt = fc[0]
            delta = ((nxt["predicted_revenue"] - last_actual["actual_revenue"]) / max(last_actual["actual_revenue"], 1)) * 100
            lines = [
                f"Projected revenue for **{nxt['period']}** is **${nxt['predicted_revenue']:,.2f}** ({delta:+.1f}% vs {last_actual['period']} actual of ${last_actual['actual_revenue']:,.2f}).",
                f"95% confidence band: **${nxt['lower_bound']:,.2f} – ${nxt['upper_bound']:,.2f}** (~{nxt['predicted_orders']} orders).",
                "",
                "Next 3-month outlook:",
            ]
            for row in fc:
                lines.append(f"- **{row['period']}**: ${row['predicted_revenue']:,.2f} (range ${row['lower_bound']:,.0f} – ${row['upper_bound']:,.0f})")
            return {
                "category": "Prediction · Sales Forecast",
                "answer": "\n".join(lines),
                "sql_used": "SELECT * FROM sales_forecast WHERE is_forecast = 1 ORDER BY period ASC LIMIT 3",
                "highlights": fc,
                "follow_ups": ["Which products are likely to have high demand?", "What is our current revenue?"],
            }

    # 3. High demand / inventory / stockout
    if any(k in q for k in ["demand", "stock", "inventory", "reorder", "shortage", "overstock"]):
        top_d = query_all("""
            SELECT p.product_id, p.product_name, p.category, pd.forecast_30d, pd.stock_level,
                   pd.days_of_supply, pd.inventory_status, pd.recommended_reorder_qty
            FROM product_demand pd
            JOIN products p ON p.product_id = pd.product_id
            ORDER BY pd.forecast_30d DESC
            LIMIT 6
        """)
        stockouts = query_one("SELECT COUNT(*) AS cnt FROM product_demand WHERE inventory_status IN ('Stockout Risk', 'Reorder Soon')")
        lines = [
            f"There are **{stockouts['cnt']} SKUs** flagged for **Stockout Risk or Reorder Soon** based on 30-day demand projections.",
            "",
            "Highest forecasted 30-day demand products:",
        ]
        for r in top_d:
            lines.append(f"- **{r['product_name']}** ({r['category']}): **{r['forecast_30d']:.0f} units** projected · {r['stock_level']} in stock · _{r['inventory_status']}_")
        return {
            "category": "Prediction · Demand",
            "answer": "\n".join(lines),
            "sql_used": "SELECT ... FROM product_demand JOIN products ORDER BY forecast_30d DESC LIMIT 6",
            "highlights": top_d,
            "follow_ups": ["Which products generate the most revenue?", "What will sales look like next month?"],
        }

    # 4. Reviews / Sentiment / Satisfaction / Complaints
    if any(k in q for k in ["satisf", "sentiment", "complaint", "review", "unhappy", "issue", "problem", "delivery delay"]):
        sent = query_all("""
            SELECT sentiment_label, COUNT(*) AS cnt
            FROM reviews
            GROUP BY sentiment_label
        """)
        total = sum(r["cnt"] for r in sent) or 1
        sent_map = {r["sentiment_label"]: r["cnt"] for r in sent}
        avg_rating = query_one("SELECT ROUND(AVG(rating), 2) AS avg_r FROM reviews")["avg_r"]
        returns = query_all("""
            SELECT reason, COUNT(*) AS cnt
            FROM returns
            GROUP BY reason
            ORDER BY cnt DESC
            LIMIT 5
        """)
        # Aspect complaints from negative reviews
        neg_reviews = query_all("SELECT aspects_json FROM reviews WHERE sentiment_label = 'Negative'")
        aspect_counts: dict[str, int] = {}
        for nr in neg_reviews:
            for a in json.loads(nr["aspects_json"] or "[]"):
                aspect_counts[a] = aspect_counts.get(a, 0) + 1
        top_aspects = sorted(aspect_counts.items(), key=lambda x: x[1], reverse=True)[:5]

        pos_pct = (sent_map.get("Positive", 0) / total) * 100
        neg_pct = (sent_map.get("Negative", 0) / total) * 100
        lines = [
            f"Overall customer satisfaction is **{'solid' if avg_rating >= 3.8 else 'mixed'}** at **{avg_rating}/5.0** avg rating across {total:,} reviews (**{pos_pct:.1f}% Positive**, **{neg_pct:.1f}% Negative**).",
            "",
            "Most common complaints (from AI aspect extraction on negative reviews):",
        ]
        for asp, cnt in top_aspects:
            lines.append(f"- **{asp}**: {cnt} negative mentions")
        lines.append("\nTop return reasons:")
        for r in returns:
            lines.append(f"- {r['reason']}: **{r['cnt']}** returns")
        return {
            "category": "AI · Reviews & Sentiment",
            "answer": "\n".join(lines),
            "sql_used": "SELECT sentiment_label, COUNT(*) FROM reviews GROUP BY sentiment_label",
            "highlights": [{"aspect": a, "count": c} for a, c in top_aspects],
            "follow_ups": ["Which customers are likely to churn?", "Which products should be recommended to a customer?"],
        }

    # 5. Personalized recommendations
    if any(k in q for k in ["recommend", "suggest", "cross-sell", "upsell", "personaliz"]):
        # Extract customer ID if mentioned, else pick top Champion
        m = re.search(r"c\d{4}", q, re.IGNORECASE)
        cid = m.group(0).upper() if m else None
        if not cid:
            top_c = query_one("SELECT customer_id FROM customer_analytics WHERE rfm_segment = 'Champions' ORDER BY monetary DESC LIMIT 1")
            cid = top_c["customer_id"] if top_c else "C0001"
        cust = query_one("SELECT customer_id, full_name, region FROM customers WHERE customer_id = ?", (cid,))
        if not cust:
            return {"category": "AI · Personalization", "answer": f"Could not find customer `{cid}`. Try opening the Personalization tab to browse customers.", "sql_used": "", "highlights": [], "follow_ups": []}
        from backend.analytics import get_recommendations_for_customer
        recs = get_recommendations_for_customer(cid, top_n=5)
        lines = [f"Top AI-personalized product recommendations for **{cust['full_name']}** (`{cid}`, {cust['region']}):"]
        for r in recs["recommendations"]:
            lines.append(f"- **{r['product_name']}** (${r['unit_price']:.0f}) — **{r['match_score']}% match** · _{r['reason']}_")
        return {
            "category": "AI · Personalization",
            "answer": "\n".join(lines),
            "sql_used": f"Hybrid Collaborative + Content-Based recommender for {cid}",
            "highlights": recs["recommendations"],
            "follow_ups": ["Who are our most valuable customers?", "Which products generate the most revenue?"],
        }

    # 6. Regions performance
    if any(k in q for k in ["region", "location", "city", "geo", "area"]):
        regs = query_all("""
            SELECT o.region,
                   ROUND(SUM(CASE WHEN o.status != 'Cancelled' THEN o.total_amount ELSE 0 END), 2) AS revenue,
                   COUNT(DISTINCT CASE WHEN o.status != 'Cancelled' THEN o.order_id END) AS orders,
                   ROUND(AVG(CASE WHEN d.delay_days > 0 THEN 100.0 ELSE 0.0 END), 1) AS delay_pct
            FROM orders o
            LEFT JOIN deliveries d ON d.order_id = o.order_id
            GROUP BY o.region
            ORDER BY revenue DESC
        """)
        lines = [f"**{regs[0]['region']}** is our top-performing region with **${regs[0]['revenue']:,.2f}** across {regs[0]['orders']:,} orders.", ""]
        for r in regs:
            lines.append(f"- **{r['region']}**: ${r['revenue']:,.2f} · {r['orders']:,} orders · {r['delay_pct'] or 0:.1f}% delayed deliveries")
        return {
            "category": "Sales · Regions",
            "answer": "\n".join(lines),
            "sql_used": "SELECT region, SUM(total_amount), COUNT(order_id) FROM orders GROUP BY region ORDER BY revenue DESC",
            "highlights": regs,
            "follow_ups": ["What is our current revenue?", "What are the monthly sales trends?"],
        }

    # 7. Most valuable / loyal / at-risk customers
    if any(k in q for k in ["valuable", "loyal", "vip", "top customer", "at risk", "at-risk", "segment", "rfm"]):
        segs = query_all("""
            SELECT rfm_segment, COUNT(*) AS cnt, ROUND(SUM(monetary), 2) AS revenue, ROUND(AVG(clv_12m), 0) AS avg_clv
            FROM customer_analytics
            GROUP BY rfm_segment
            ORDER BY revenue DESC
        """)
        top_c = query_all("""
            SELECT c.customer_id, c.full_name, ca.monetary, ca.frequency, ca.clv_12m, ca.rfm_segment
            FROM customer_analytics ca
            JOIN customers c ON c.customer_id = ca.customer_id
            ORDER BY ca.monetary DESC
            LIMIT 5
        """)
        at_risk = sum(r["cnt"] for r in segs if r["rfm_segment"] in ("At Risk", "Hibernating", "About to Sleep"))
        loyal = sum(r["cnt"] for r in segs if r["rfm_segment"] in ("Champions", "Loyal Customers"))
        lines = [
            f"We have **{loyal} Champions & Loyal customers** driving the majority of repeat revenue, and **{at_risk} At-Risk / Hibernating customers** needing win-back attention.",
            "",
            "Top 5 most valuable customers:",
        ]
        for r in top_c:
            lines.append(f"- **{r['full_name']}** (`{r['customer_id']}`): **${r['monetary']:,.2f}** spend · {r['frequency']} orders · 12m CLV **${r['clv_12m']:,.0f}** · _{r['rfm_segment']}_")
        return {
            "category": "Customers · RFM & CLV",
            "answer": "\n".join(lines),
            "sql_used": "SELECT ... FROM customer_analytics ORDER BY monetary DESC LIMIT 5",
            "highlights": top_c,
            "follow_ups": ["Which customers are likely to churn?", "Which products should be recommended to a customer?"],
        }

    # 8. Products revenue / profitable / worst products
    if any(k in q for k in ["product", "best sell", "top sell", "profitable", "least", "low perform", "sku"]):
        top_p = query_all("""
            SELECT p.product_id, p.product_name, p.category,
                   ROUND(SUM(oi.line_total), 2) AS revenue,
                   ROUND(SUM(oi.profit), 2) AS profit,
                   SUM(oi.quantity) AS units
            FROM order_items oi
            JOIN orders o ON o.order_id = oi.order_id AND o.status != 'Cancelled'
            JOIN products p ON p.product_id = oi.product_id
            GROUP BY p.product_id
            ORDER BY revenue DESC
            LIMIT 5
        """)
        bot_p = query_all("""
            SELECT p.product_name, ROUND(SUM(oi.profit), 2) AS profit
            FROM order_items oi
            JOIN orders o ON o.order_id = oi.order_id AND o.status != 'Cancelled'
            JOIN products p ON p.product_id = oi.product_id
            GROUP BY p.product_id
            ORDER BY profit ASC
            LIMIT 3
        """)
        lines = ["Top 5 revenue-generating products:"]
        for r in top_p:
            lines.append(f"- **{r['product_name']}** ({r['category']}): **${r['revenue']:,.2f}** rev · ${r['profit']:,.2f} profit · {r['units']} units")
        lines.append("\nLowest-profit products to review:")
        for r in bot_p:
            lines.append(f"- {r['product_name']}: ${r['profit']:,.2f} profit")
        return {
            "category": "Sales · Products",
            "answer": "\n".join(lines),
            "sql_used": "SELECT product_name, SUM(line_total), SUM(profit) FROM order_items GROUP BY product_id ORDER BY revenue DESC",
            "highlights": top_p,
            "follow_ups": ["Which products are likely to have high demand?", "Which regions perform best?"],
        }

    # 9. Monthly trend / current revenue (default executive summary)
    kpi = query_one("""
        SELECT
            ROUND(SUM(CASE WHEN status != 'Cancelled' THEN total_amount ELSE 0 END), 2) AS total_rev,
            COUNT(CASE WHEN status != 'Cancelled' THEN 1 END) AS total_orders,
            ROUND(AVG(CASE WHEN status != 'Cancelled' THEN total_amount END), 2) AS aov
        FROM orders
    """)
    monthly = query_all("""
        SELECT substr(order_date, 1, 7) AS month,
               ROUND(SUM(total_amount), 2) AS revenue,
               COUNT(*) AS orders
        FROM orders
        WHERE status != 'Cancelled'
        GROUP BY month
        ORDER BY month DESC
        LIMIT 4
    """)
    monthly.reverse()
    profit_row = query_one("""
        SELECT ROUND(SUM(oi.profit), 2) AS total_profit
        FROM order_items oi
        JOIN orders o ON o.order_id = oi.order_id AND o.status != 'Cancelled'
    """)
    margin = (profit_row["total_profit"] / max(kpi["total_rev"], 1)) * 100
    lines = [
        f"Total cumulative revenue is **${kpi['total_rev']:,.2f}** across **{kpi['total_orders']:,} orders** (AOV **${kpi['aov']:,.2f}**, net profit margin **{margin:.1f}%**).",
        "",
        "Recent monthly sales trend:",
    ]
    for r in monthly:
        lines.append(f"- **{r['month']}**: ${r['revenue']:,.2f} ({r['orders']:,} orders)")
    return {
        "category": "Sales · Revenue & Trends",
        "answer": "\n".join(lines),
        "sql_used": "SELECT substr(order_date,1,7) AS month, SUM(total_amount) FROM orders GROUP BY month",
        "highlights": monthly,
        "follow_ups": [
            "Which products generate the most revenue?",
            "Which regions perform best?",
            "Which customers are likely to churn?",
            "What will sales look like next month?",
        ],
    }
