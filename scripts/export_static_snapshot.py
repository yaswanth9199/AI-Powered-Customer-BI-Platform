"""Export precomputed JSON snapshots of every API endpoint into frontend/public/snapshot/
so the full interactive dashboard works standalone on static hosts like Netlify.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from fastapi.testclient import TestClient

from backend.copilot import answer_business_question
from backend.main import app

OUT_DIR = ROOT_DIR / "frontend" / "public" / "snapshot"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def save(name: str, payload) -> None:
    path = OUT_DIR / f"{name}.json"
    path.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    print(f"  wrote {path.name} ({path.stat().st_size / 1024:.1f} KB)")


def main() -> None:
    c = TestClient(app)

    # Overview (All + each region)
    for reg in ["All", "North", "South", "East", "West", "Central"]:
        qs = "" if reg == "All" else f"?region={reg}"
        save(f"overview_{reg}", c.get(f"/api/overview{qs}").json())

    # Core pages
    save("sales", c.get("/api/sales").json())
    save("customers", c.get("/api/customers?limit=400").json())
    save("churn", c.get("/api/churn").json())
    save("forecasting", c.get("/api/forecasting").json())
    save("reviews", c.get("/api/reviews?limit=150").json())
    save("actions", c.get("/api/actions").json())
    save("data_status", c.get("/api/data/status").json())

    # Personalization: export top 40 customers + their precomputed recs
    rec_customers = c.get("/api/personalization/customers?limit=40").json()
    save("rec_customers", rec_customers)
    recs_map = {}
    for row in rec_customers:
        cid = row["customer_id"]
        recs_map[cid] = c.get(f"/api/personalization/{cid}?top_n=8").json()
    save("recs_map", recs_map)

    # Copilot: precompute grounded responses for all preset questions
    preset_qs = [
        "What is our current revenue?",
        "Which products generate the most revenue?",
        "Which regions perform best?",
        "Who are our most valuable customers?",
        "Which customers are likely to churn?",
        "What will sales look like next month?",
        "Which products are likely to have high demand?",
        "What are the most common complaints?",
        "Which products should be recommended to a customer?",
    ]
    copilot_map = {q: answer_business_question(q) for q in preset_qs}
    save("copilot_map", copilot_map)

    # SQL Explorer preset results
    status_data = c.get("/api/data/status").json()
    sql_presets = {}
    for pq in status_data.get("preset_queries", []):
        res = c.post("/api/sql", json={"sql": pq["sql"], "limit": 250}).json()
        sql_presets[pq["title"]] = res
    save("sql_presets", sql_presets)

    total_kb = sum(p.stat().st_size for p in OUT_DIR.glob("*.json")) / 1024
    print(f"\nExported snapshots total: {total_kb:.1f} KB")


if __name__ == "__main__":
    main()
