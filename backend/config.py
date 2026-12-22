from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
RAW_DIR = DATA_DIR / "raw"
DB_PATH = DATA_DIR / "ecommerce_bi.db"
FRONTEND_DIST = BASE_DIR / "frontend" / "dist"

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
