# AI-Powered Customer & Business Intelligence Platform

A complete, end-to-end e-commerce Customer & Business Intelligence Platform built directly from the Problem Statement Document. It integrates 8 business data sources into a centralized SQLite database, cleans and validates raw data via an auditable ETL pipeline, trains real ML/NLP/forecasting models, and delivers interactive executive dashboards with a database-grounded AI Copilot and human-in-the-loop governance.

## Architecture

- **Backend (`backend/`)**: Python + FastAPI + SQLite + pandas + NumPy + scikit-learn
  - `data_generator.py` — generates realistic raw CSVs across all 8 e-commerce sources (`customers`, `products`, `orders`, `order_items`, `payments`, `web_events`, `reviews`, `returns`, `deliveries`) with controlled imperfections (duplicates, missing values, inconsistent casing, outliers).
  - `etl.py` — cleans, deduplicates, normalizes, imputes, validates, and loads data into `data/ecommerce_bi.db` with full audit logging in `etl_runs`.
  - `analytics.py` — runs:
    - **NLP Review Sentiment & Aspect Mining** (`TF-IDF + LogisticRegression` + negation-aware aspect extractor)
    - **RFM Segmentation** (quintiles + business segment mapping) & **K-Means Behavioral Clustering**
    - **Customer Churn Prediction** (`RandomForest + LogisticRegression` ensemble with ROC-AUC, F1, confusion matrix, feature importances & per-customer churn drivers)
    - **Customer Lifetime Value (CLV)** (12-month & 36-month discounted margin-weighted expected value)
    - **Sales Time-Series Forecasting** (damped multiplicative Ridge + Fourier seasonality with 95% confidence bands & backtest MAPE/RMSE/R²)
    - **Product Demand Forecasting & Inventory Risk** (30/60/90-day SKU projections, days of supply, Stockout/Overstock flags & suggested PO quantities)
    - **Hybrid Recommendation Engine** (item-item collaborative filtering cosine similarity + content affinity + popularity)
    - **Action Queue Generator** (converts findings into human-reviewed recommendations)
  - `copilot.py` — live SQLite-grounded AI Q&A Copilot answering every Section 6 business question.
  - `main.py` — REST API + static SPA hosting on `http://127.0.0.1:8000`.
- **Frontend (`frontend/`)**: React + TypeScript + Vite + Tailwind CSS + Recharts + Lucide Icons.

## Quick Start

```powershell
# 1. Install backend dependencies
pip install -r requirements.txt

# 2. Build the React frontend
cd frontend
npm install
npm run build
cd ..

# 3. Run the server (or double-click start.bat)
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open **http://127.0.0.1:8000** in your browser.

## Coverage Against Problem Statement Document

| Requirement | Module |
|---|---|
| Integrate 8 data sources & clean raw data | Data Hub (`etl.py`, CSV upload & audit logs) |
| Centralized SQL database & ad-hoc queries | Data Hub SQL Explorer (`db.py`, read-only SQLite) |
| Sales, regional, seasonal & product profitability | Executive Overview + Sales & Revenue |
| RFM segmentation, K-Means clusters & CLV | Customers & RFM |
| Customer churn prediction with ML | Churn Prediction |
| Sales forecasting & SKU demand planning | Sales & Demand Forecast (with What-If simulator) |
| Review AI/NLP sentiment & complaint analysis | Review AI & Sentiment (with live text analyzer) |
| Personalized product recommendations | Recommendations (Hybrid CF + Content-Based) |
| Section 6 Expected Business Questions | AI Copilot Drawer + SQL Explorer presets |
| Human-in-the-loop (no automated execution) | Action Center (`Approve / Defer / Dismiss`) |
