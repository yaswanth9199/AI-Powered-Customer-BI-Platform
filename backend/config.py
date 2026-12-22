import os
import shutil
import tempfile
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
SEED_DATA_DIR = BASE_DIR / "data"
FRONTEND_DIST = BASE_DIR / "frontend" / "dist"

IS_VERCEL = bool(os.environ.get("VERCEL"))

if IS_VERCEL:
    # Vercel's deployment filesystem is read-only; copy seed DB & raw CSVs into writable temp dir once per cold start
    DATA_DIR = Path(tempfile.gettempdir()) / "ai_bi_data"
    RAW_DIR = DATA_DIR / "raw"
    DB_PATH = DATA_DIR / "ecommerce_bi.db"
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    RAW_DIR.mkdir(parents=True, exist_ok=True)

    seed_db = SEED_DATA_DIR / "ecommerce_bi.db"
    if seed_db.exists() and not DB_PATH.exists():
        shutil.copy2(seed_db, DB_PATH)

    seed_raw = SEED_DATA_DIR / "raw"
    if seed_raw.exists():
        for csv_file in seed_raw.glob("*.csv"):
            target = RAW_DIR / csv_file.name
            if not target.exists():
                shutil.copy2(csv_file, target)
else:
    DATA_DIR = SEED_DATA_DIR
    RAW_DIR = DATA_DIR / "raw"
    DB_PATH = DATA_DIR / "ecommerce_bi.db"
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    RAW_DIR.mkdir(parents=True, exist_ok=True)

# Reference "as of" date for reproducible historical analytics
# Will be dynamically matched to the max order date when analyzing data
DEFAULT_REFERENCE_DATE = "2026-12-22"

REGIONS = ["North", "South", "East", "West", "Central"]
CHANNELS = ["Web Store", "Mobile App", "Marketplace", "Social Commerce"]
PAYMENT_METHODS = ["Credit Card", "Debit Card", "UPI / Digital Wallet", "Net Banking", "Cash on Delivery"]
CARRIERS = ["SwiftExpress", "BlueDart Logistics", "PrimeFreight", "MetroShip"]
DEVICES = ["Mobile", "Desktop", "Tablet"]
RETURN_REASONS = [
    "Damaged in transit",
    "Defective product",
    "Wrong item delivered",
    "Size or fit issue",
    "Not as described",
    "Late delivery",
    "Changed mind",
]
