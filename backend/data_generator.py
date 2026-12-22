"""Generate realistic, rich e-commerce datasets across all 8 business sources.

Raw CSVs intentionally include real-world messiness (duplicates, missing values,
inconsistent casing/whitespace, minor outliers) so the ETL cleaning pipeline
demonstrates genuine data preprocessing and quality auditing.
"""

from __future__ import annotations

import datetime as dt
import random
from pathlib import Path

import numpy as np
import pandas as pd

from backend.config import (
    CARRIERS,
    CHANNELS,
    DEFAULT_REFERENCE_DATE,
    DEVICES,
    PAYMENT_METHODS,
    RAW_DIR,
    REGIONS,
    RETURN_REASONS,
)

FIRST_NAMES = [
    "Aarav", "Priya", "Rohan", "Ananya", "Vikram", "Sneha", "Karthik", "Divya",
    "Arjun", "Meera", "Siddharth", "Neha", "Rahul", "Kavya", "Aditya", "Pooja",
    "Nikhil", "Ishita", "Suresh", "Ritu", "Manish", "Tanvi", "Varun", "Shruti",
    "Deepak", "Aditi", "Gaurav", "Nandini", "Pranav", "Maya", "Liam", "Olivia",
    "Noah", "Emma", "Ethan", "Sophia", "Lucas", "Mia", "Daniel", "Amelia",
    "Elena", "Marcus", "Hannah", "Omar", "Chloe", "Zain", "Aria", "Leo",
]

LAST_NAMES = [
    "Sharma", "Patel", "Reddy", "Nair", "Kumar", "Gupta", "Verma", "Iyer",
    "Mehta", "Singh", "Rao", "Joshi", "Malhotra", "Bhat", "Desai", "Chopra",
    "Menon", "Das", "Kapoor", "Bansal", "Carter", "Bennett", "Brooks", "Hayes",
    "Rivera", "Kim", "Foster", "Reed", "Morgan", "Collins", "Wright", "Lopez",
]

REGION_CITIES = {
    "North": ["Delhi", "Chandigarh", "Jaipur", "Lucknow"],
    "South": ["Bengaluru", "Hyderabad", "Chennai", "Kochi"],
    "East": ["Kolkata", "Bhubaneswar", "Guwahati", "Patna"],
    "West": ["Mumbai", "Pune", "Ahmedabad", "Surat"],
    "Central": ["Indore", "Bhopal", "Nagpur", "Raipur"],
}

PRODUCT_CATALOG = [
    # Electronics
    ("Wireless Noise-Cancelling Headphones", "Electronics", "Audio", "SoundWave", 189.0, 96.0, 0.95),
    ("True Wireless Earbuds Pro", "Electronics", "Audio", "SoundWave", 119.0, 52.0, 1.30),
    ("UltraHD 27-inch Monitor", "Electronics", "Displays", "OptiView", 349.0, 215.0, 0.65),
    ("Mechanical Gaming Keyboard", "Electronics", "Peripherals", "KeyCraft", 95.0, 44.0, 1.05),
    ("Ergonomic Wireless Mouse", "Electronics", "Peripherals", "KeyCraft", 49.0, 19.0, 1.45),
    ("Smart Fitness Watch X2", "Electronics", "Wearables", "PulseFit", 165.0, 78.0, 1.25),
    ("Portable Bluetooth Speaker", "Electronics", "Audio", "BeatBox", 69.0, 31.0, 1.15),
    ("USB-C 10-in-1 Docking Hub", "Electronics", "Accessories", "VoltLink", 58.0, 24.0, 1.00),
    ("Fast Charge Power Bank 20K", "Electronics", "Accessories", "VoltLink", 45.0, 18.0, 1.50),
    ("4K Streaming Webcam", "Electronics", "Peripherals", "OptiView", 84.0, 41.0, 0.72),
    # Apparel
    ("Classic Slim-Fit Denim Jeans", "Apparel", "Bottoms", "UrbanThread", 64.0, 28.0, 1.20),
    ("Organic Cotton Crewneck Tee", "Apparel", "Tops", "UrbanThread", 26.0, 9.0, 1.65),
    ("All-Weather Hooded Jacket", "Apparel", "Outerwear", "NorthPeak", 129.0, 62.0, 0.85),
    ("Performance Running Shoes", "Apparel", "Footwear", "StrideMax", 114.0, 51.0, 1.15),
    ("Breathable Linen Shirt", "Apparel", "Tops", "CoastalWear", 52.0, 22.0, 0.90),
    ("Merino Wool Winter Sweater", "Apparel", "Outerwear", "NorthPeak", 98.0, 49.0, 0.60),
    ("Everyday Leather Loafers", "Apparel", "Footwear", "StrideMax", 89.0, 42.0, 0.68),
    ("Active Stretch Joggers", "Apparel", "Bottoms", "PulseFit", 54.0, 21.0, 1.10),
    # Home & Kitchen
    ("Stainless Steel Air Fryer 5L", "Home & Kitchen", "Appliances", "ChefMate", 138.0, 74.0, 1.10),
    ("Espresso Pod Coffee Maker", "Home & Kitchen", "Appliances", "BrewCraft", 179.0, 94.0, 0.80),
    ("Non-Stick Ceramic Cookware Set", "Home & Kitchen", "Cookware", "ChefMate", 149.0, 78.0, 0.72),
    ("Smart LED Ambient Desk Lamp", "Home & Kitchen", "Lighting", "LumaHome", 44.0, 17.0, 1.05),
    ("Memory Foam Orthopedic Pillow", "Home & Kitchen", "Bedding", "CloudRest", 42.0, 16.0, 1.35),
    ("Insulated Vacuum Flask 1L", "Home & Kitchen", "Drinkware", "HydroPeak", 32.0, 11.0, 1.55),
    ("Robotic Vacuum Cleaner Mini", "Home & Kitchen", "Appliances", "CleanEase", 229.0, 134.0, 0.55),
    ("Bamboo Organizer Tray Set", "Home & Kitchen", "Storage", "LumaHome", 29.0, 12.0, 0.75),
    # Beauty & Personal Care
    ("Vitamin C Glow Serum 30ml", "Beauty & Care", "Skincare", "DermaPure", 38.0, 11.0, 1.45),
    ("Hydrating Gel Moisturizer", "Beauty & Care", "Skincare", "DermaPure", 34.0, 10.5, 1.30),
    ("Ionic Hair Dryer Pro", "Beauty & Care", "Haircare", "SilkLine", 88.0, 43.0, 0.78),
    ("Botanical Shampoo & Conditioner", "Beauty & Care", "Haircare", "SilkLine", 31.0, 11.0, 1.25),
    ("Precision Beard Trimmer Kit", "Beauty & Care", "Grooming", "EdgePro", 56.0, 24.0, 0.95),
    ("Mineral Sunscreen SPF 50", "Beauty & Care", "Skincare", "DermaPure", 24.0, 8.0, 1.20),
    # Sports & Outdoors
    ("Eco-Grip Yoga Mat 6mm", "Sports & Outdoors", "Fitness", "ZenActive", 39.0, 14.0, 1.15),
    ("Adjustable Dumbbell Set 20kg", "Sports & Outdoors", "Fitness", "IronCore", 159.0, 89.0, 0.58),
    ("Waterproof Trekking Backpack 35L", "Sports & Outdoors", "Outdoor Gear", "NorthPeak", 78.0, 34.0, 0.88),
    ("Resistance Band Workout Kit", "Sports & Outdoors", "Fitness", "ZenActive", 28.0, 9.5, 1.25),
    ("Lightweight Camping Tent 2P", "Sports & Outdoors", "Outdoor Gear", "TrailBase", 145.0, 82.0, 0.48),
    ("Smart Jump Rope Counter", "Sports & Outdoors", "Fitness", "PulseFit", 31.0, 12.0, 0.92),
    # Books & Stationery
    ("Data Science Strategy Playbook", "Books & Office", "Books", "ApexPress", 36.0, 14.0, 0.85),
    ("Hardcover Dotted Productivity Journal", "Books & Office", "Stationery", "NoteCraft", 22.0, 7.0, 1.18),
    ("Aluminum Laptop Stand", "Books & Office", "Office Gear", "VoltLink", 46.0, 19.0, 1.12),
    ("Noise-Dampening Desk Mat", "Books & Office", "Office Gear", "NoteCraft", 27.0, 10.0, 0.95),
    ("Executive Fountain Pen Gift Set", "Books & Office", "Stationery", "NoteCraft", 62.0, 28.0, 0.44),
    ("Ergonomic Lumbar Support Cushion", "Books & Office", "Office Gear", "CloudRest", 54.0, 23.0, 0.78),
]

POSITIVE_REVIEWS = [
    "Absolutely love this product! Build quality is outstanding and delivery was super fast.",
    "Exceeded my expectations. Great value for the price and works flawlessly every day.",
    "Fantastic quality and sleek design. Packaging was neat and it arrived a day early.",
    "Very comfortable and durable. Easily one of the best purchases I have made this year.",
    "Works like a charm! Customer support was helpful when I had a quick setup question.",
    "Highly recommend this item. Premium feel, accurate description, and quick shipping.",
    "Third time buying from this brand and it never disappoints. Excellent performance!",
    "Super happy with the fit and finish. Worth every penny and arrived well protected.",
]

NEUTRAL_REVIEWS = [
    "Decent product for the price. Does the job, though nothing extraordinary.",
    "Okay overall. Delivery took a couple of extra days but the item works fine.",
    "Good quality mostly, but the packaging could be improved slightly.",
    "Meets basic expectations. Sizing is slightly loose, otherwise fine.",
    "Fair value. Setup instructions were a bit confusing at first.",
    "Average experience. Product looks nice, performance is acceptable.",
]

NEGATIVE_REVIEWS = [
    "Terrible delivery delay! Arrived 6 days late and the outer box was badly damaged.",
    "Very disappointed with product quality. Stopped working after just two weeks of use.",
    "Defective item right out of the box. Waiting way too long for customer support refund.",
    "Wrong item delivered and the return process was frustrating and slow.",
    "Overpriced for what you get. Feels cheap and nowhere near as described in the photos.",
    "Poor sizing and uncomfortable fit. Had to initiate a return immediately.",
    "Damaged packaging caused scratches on the product. Really unacceptable shipping care.",
    "Battery life is awful and the device overheats quickly. Would not recommend.",
    "Late shipping ruined a birthday gift. Support was unresponsive to my complaint.",
]


def _pick_review_text(rating: int, rng: random.Random, product_name: str, category: str) -> str:
    if rating >= 4:
        base = rng.choice(POSITIVE_REVIEWS)
    elif rating == 3:
        base = rng.choice(NEUTRAL_REVIEWS)
    else:
        base = rng.choice(NEGATIVE_REVIEWS)
    # Add occasional specific aspect details
    if rating <= 2 and category == "Apparel" and rng.random() < 0.45:
        base += " The size runs much smaller than the chart."
    elif rating <= 2 and category == "Electronics" and rng.random() < 0.45:
        base += " Definitely a defect with the hardware."
    elif rating >= 4 and rng.random() < 0.35:
        base += f" Loving my {product_name.split()[0].lower()} purchase."
    return base


def generate_raw_datasets(out_dir: Path = RAW_DIR, seed: int = 42) -> dict[str, int]:
    """Generate 8 realistic raw CSV files with controlled real-world imperfections."""
    out_dir.mkdir(parents=True, exist_ok=True)
    rng = random.Random(seed)
    np_rng = np.random.default_rng(seed)

    ref_date = dt.date.fromisoformat(DEFAULT_REFERENCE_DATE)
    start_date = ref_date - dt.timedelta(days=730)  # 24 months of rich history

    # 1. Products (44 SKUs)
    products = []
    # Designate a few problem SKUs (low margin/high returns/stockouts/overstock)
    high_return_idxs = {12, 16, 24, 36}
    stockout_idxs = {1, 4, 8, 11, 22, 26, 33}
    overstock_idxs = {9, 25, 34, 42}

    for idx, (name, cat, subcat, brand, price, cost, demand_wt) in enumerate(PRODUCT_CATALOG, start=1):
        pid = f"P{idx:03d}"
        base_stock = int(demand_wt * rng.randint(55, 115))
        if (idx - 1) in stockout_idxs:
            stock = rng.randint(3, 18)
        elif (idx - 1) in overstock_idxs:
            stock = rng.randint(280, 460)
        else:
            stock = base_stock
        reorder_pt = max(15, int(demand_wt * 42))
        products.append({
            "product_id": pid,
            "product_name": name,
            "category": cat,
            "subcategory": subcat,
            "brand": brand,
            "unit_price": price,
            "unit_cost": cost,
            "stock_level": stock,
            "reorder_point": reorder_pt,
            "supplier_lead_days": rng.randint(4, 18),
            "_weight": demand_wt,
        })
    products_df = pd.DataFrame(products)
    weights = products_df["_weight"].to_numpy()
    weights = weights / weights.sum()

    # 2. Customers (900 customers with latent archetypes for realistic churn & RFM)
    num_customers = 900
    region_probs = [0.24, 0.27, 0.14, 0.23, 0.12]  # South & North strong, East & Central growing
    customers = []
    cust_profiles = {}

    for i in range(1, num_customers + 1):
        cid = f"C{i:04d}"
        first = rng.choice(FIRST_NAMES)
        last = rng.choice(LAST_NAMES)
        region = rng.choices(REGIONS, weights=region_probs, k=1)[0]
        city = rng.choice(REGION_CITIES[region])
        signup_offset = int(np_rng.uniform(30, 725))
        signup_dt = ref_date - dt.timedelta(days=signup_offset)
        acq = rng.choices(
            ["Organic Search", "Paid Ads", "Referral", "Social Media", "Email Campaign"],
            weights=[0.28, 0.26, 0.17, 0.18, 0.11],
            k=1,
        )[0]
        # Latent behavior archetype
        archetype = rng.choices(
            ["champion", "loyal", "regular", "at_risk", "churned", "new"],
            weights=[0.14, 0.20, 0.28, 0.16, 0.14, 0.08],
            k=1,
        )[0]
        if archetype == "new":
            signup_dt = ref_date - dt.timedelta(days=rng.randint(5, 55))

        fav_cats = rng.sample(
            ["Electronics", "Apparel", "Home & Kitchen", "Beauty & Care", "Sports & Outdoors", "Books & Office"],
            k=2,
        )
        cust_profiles[cid] = {
            "archetype": archetype,
            "region": region,
            "signup_dt": signup_dt,
            "fav_cats": fav_cats,
        }
        tier = (
            "Platinum" if archetype == "champion"
            else "Gold" if archetype == "loyal"
            else "Silver" if archetype in ("regular", "at_risk")
            else "Bronze"
        )
        customers.append({
            "customer_id": cid,
            "full_name": f"{first} {last}",
            "email": f"{first.lower()}.{last.lower()}{i}@shoppulse.example",
            "region": region,
            "city": city,
            "age": int(np.clip(np_rng.normal(33, 9.5), 18, 68)),
            "gender": rng.choices(["Female", "Male", "Non-binary"], weights=[0.49, 0.48, 0.03])[0],
            "acquisition_channel": acq,
            "signup_date": signup_dt.isoformat(),
            "loyalty_tier": tier,
        })
    customers_df = pd.DataFrame(customers)

    # 3. Orders, Order Items, Payments, Deliveries, Returns, Reviews, Web Events
    orders, order_items, payments, deliveries, returns, reviews, web_events = [], [], [], [], [], [], []
    oid_counter = 1
    iid_counter = 1
    pay_counter = 1
    del_counter = 1
    ret_counter = 1
    rev_counter = 1
    evt_counter = 1

    month_seasonality = {
        1: 0.86, 2: 0.82, 3: 0.94, 4: 0.98, 5: 1.03, 6: 0.97,
        7: 1.01, 8: 1.06, 9: 1.12, 10: 1.32, 11: 1.48, 12: 1.42,
    }

    prod_records = products_df.to_dict("records")
    cat_to_indices = {}
    for p_i, p in enumerate(prod_records):
        cat_to_indices.setdefault(p["category"], []).append(p_i)

    for cust in customers:
        cid = cust["customer_id"]
        prof = cust_profiles[cid]
        arch = prof["archetype"]
        signup_dt = prof["signup_dt"]
        span_days = max(1, (ref_date - signup_dt).days)

        # Determine number of orders and active window per archetype
        if arch == "champion":
            n_orders = rng.randint(8, 15)
            max_recency = 42
        elif arch == "loyal":
            n_orders = rng.randint(5, 9)
            max_recency = 70
        elif arch == "regular":
            n_orders = rng.randint(2, 5)
            max_recency = 125
        elif arch == "at_risk":
            n_orders = rng.randint(2, 5)
            min_r = min(span_days - 1, 95)
            max_recency = min(span_days, 230)
        elif arch == "churned":
            n_orders = rng.randint(1, 3)
            min_r = min(span_days - 1, 165)
            max_recency = span_days
        else:  # new
            n_orders = rng.randint(1, 2)
            max_recency = min(span_days, 40)

        order_dates = []
        for k in range(n_orders):
            if arch in ("at_risk", "churned"):
                low = max(1, min_r if arch == "churned" else int(min_r * 0.85))
                high = max(low, max_recency)
                d_ago = rng.randint(low, high)
            else:
                if k == 0:
                    d_ago = rng.randint(1, max(2, min(span_days, max_recency)))
                else:
                    d_ago = rng.randint(1, max(2, span_days))
            od = ref_date - dt.timedelta(days=d_ago)
            if od < start_date:
                od = start_date
            # Mild seasonal nudge toward Q4
            if rng.random() < 0.25 and od.month < 10 and (od + dt.timedelta(days=75)) <= ref_date:
                od = od + dt.timedelta(days=rng.randint(30, 75))
            order_dates.append(od)
        order_dates.sort()

        for od in order_dates:
            oid = f"O{oid_counter:05d}"
            oid_counter += 1
            channel = rng.choices(CHANNELS, weights=[0.36, 0.34, 0.20, 0.10])[0]
            region = prof["region"]

            n_items = rng.choices([1, 2, 3, 4], weights=[0.42, 0.33, 0.17, 0.08])[0]
            chosen_indices = set()
            items_for_order = []
            gross = 0.0

            for _ in range(n_items):
                if rng.random() < 0.62:
                    fav_cat = rng.choice(prof["fav_cats"])
                    p_i = rng.choice(cat_to_indices[fav_cat])
                else:
                    p_i = int(np_rng.choice(len(prod_records), p=weights))
                if p_i in chosen_indices:
                    continue
                chosen_indices.add(p_i)
                prod = prod_records[p_i]
                qty = rng.choices([1, 2, 3], weights=[0.74, 0.20, 0.06])[0]
                if arch == "champion" and rng.random() < 0.35:
                    qty = min(4, qty + 1)
                lt = round(prod["unit_price"] * qty, 2)
                pf = round((prod["unit_price"] - prod["unit_cost"]) * qty, 2)
                gross += lt
                items_for_order.append((prod, p_i, qty, lt, pf))

            if not items_for_order:
                continue

            disc_rate = 0.0
            if rng.random() < 0.38:
                disc_rate = rng.choice([0.05, 0.10, 0.15, 0.20])
            if od.month in (10, 11, 12) and rng.random() < 0.55:
                disc_rate = max(disc_rate, rng.choice([0.10, 0.15, 0.25]))
            discount = round(gross * disc_rate, 2)
            total = round(max(1.0, gross - discount), 2)

            # Determine return/cancellation likelihood
            has_problem_sku = any(p_i in high_return_idxs for _, p_i, _, _, _ in items_for_order)
            base_return_prob = 0.05 if arch in ("champion", "loyal") else 0.11 if arch == "regular" else 0.22
            if has_problem_sku:
                base_return_prob += 0.18
            is_returned = rng.random() < base_return_prob
            is_cancelled = (not is_returned) and (rng.random() < (0.025 if arch in ("champion", "loyal") else 0.065))

            status = "Cancelled" if is_cancelled else "Returned" if is_returned else "Delivered"
            if status == "Delivered" and (ref_date - od).days <= 3:
                status = "In Transit"

            orders.append({
                "order_id": oid,
                "customer_id": cid,
                "order_date": od.isoformat(),
                "status": status,
                "channel": channel,
                "region": region,
                "discount_amount": discount,
                "total_amount": total,
            })

            for prod, _, qty, lt, pf in items_for_order:
                order_items.append({
                    "item_id": f"OI{iid_counter:06d}",
                    "order_id": oid,
                    "product_id": prod["product_id"],
                    "quantity": qty,
                    "unit_price": prod["unit_price"],
                    "unit_cost": prod["unit_cost"],
                    "line_total": lt,
                    "profit": round(pf - (discount * (lt / max(gross, 1e-6))), 2),
                })
                iid_counter += 1

            # Payment
            pm = rng.choices(PAYMENT_METHODS, weights=[0.30, 0.18, 0.34, 0.10, 0.08])[0]
            pay_status = "Refunded" if is_returned else "Failed" if is_cancelled and rng.random() < 0.5 else "Cancelled" if is_cancelled else "Paid"
            payments.append({
                "payment_id": f"PAY{pay_counter:05d}",
                "order_id": oid,
                "payment_method": pm,
                "payment_status": pay_status,
                "amount": total,
                "paid_at": f"{od.isoformat()}T{rng.randint(8,22):02d}:{rng.randint(0,59):02d}:00",
            })
            pay_counter += 1

            # Delivery
            if not is_cancelled:
                carrier = rng.choices(CARRIERS, weights=[0.30, 0.28, 0.22, 0.20])[0]
                ship_dt = od + dt.timedelta(days=rng.randint(0, 2))
                promised_days = rng.randint(3, 6)
                promised_dt = ship_dt + dt.timedelta(days=promised_days)
                delay_chance = 0.34 if carrier == "MetroShip" else 0.24 if region in ("East", "Central") else 0.11
                if arch in ("at_risk", "churned"):
                    delay_chance += 0.16
                delay_days = rng.randint(1, 7) if rng.random() < delay_chance else 0
                del_dt = promised_dt + dt.timedelta(days=delay_days)
                del_status = "Delayed" if delay_days > 0 else "On Time"
                if status == "In Transit":
                    del_status = "In Transit"
                    del_dt_str = ""
                else:
                    del_dt_str = del_dt.isoformat()
                ship_cost = round(rng.uniform(3.5, 11.5) + (2.5 if region in ("East", "Central") else 0.0), 2)
                deliveries.append({
                    "delivery_id": f"DEL{del_counter:05d}",
                    "order_id": oid,
                    "carrier": carrier,
                    "region": region,
                    "shipped_date": ship_dt.isoformat(),
                    "promised_date": promised_dt.isoformat(),
                    "delivered_date": del_dt_str,
                    "delivery_status": del_status,
                    "shipping_cost": ship_cost,
                    "delay_days": delay_days if status != "In Transit" else 0,
                })
                del_counter += 1
            else:
                delay_days = 0

            # Returns
            if is_returned:
                ret_prod, ret_p_i, _, ret_lt, _ = rng.choice(items_for_order)
                if delay_days >= 3:
                    reason = "Late delivery"
                elif ret_p_i in high_return_idxs:
                    reason = rng.choice(["Defective product", "Size or fit issue", "Not as described"])
                else:
                    reason = rng.choice(RETURN_REASONS)
                ret_dt = od + dt.timedelta(days=rng.randint(5, 22))
                if ret_dt > ref_date:
                    ret_dt = ref_date
                returns.append({
                    "return_id": f"RET{ret_counter:05d}",
                    "order_id": oid,
                    "product_id": ret_prod["product_id"],
                    "reason": reason,
                    "refund_amount": round(ret_lt * (1 - disc_rate), 2),
                    "return_date": ret_dt.isoformat(),
                    "status": rng.choices(["Refunded", "Pending Inspection", "Approved"], weights=[0.72, 0.14, 0.14])[0],
                })
                ret_counter += 1

            # Reviews (~52% of delivered/returned orders)
            if not is_cancelled and rng.random() < 0.52:
                rev_prod, rev_p_i, _, _, _ = rng.choice(items_for_order)
                if is_returned or delay_days >= 3:
                    rating = rng.choices([1, 2, 3], weights=[0.48, 0.37, 0.15])[0]
                elif arch in ("champion", "loyal"):
                    rating = rng.choices([3, 4, 5], weights=[0.08, 0.32, 0.60])[0]
                elif rev_p_i in high_return_idxs:
                    rating = rng.choices([1, 2, 3, 4, 5], weights=[0.20, 0.25, 0.25, 0.18, 0.12])[0]
                else:
                    rating = rng.choices([1, 2, 3, 4, 5], weights=[0.05, 0.08, 0.16, 0.33, 0.38])[0]

                rev_dt = od + dt.timedelta(days=rng.randint(4, 24))
                if rev_dt > ref_date:
                    rev_dt = ref_date
                reviews.append({
                    "review_id": f"REV{rev_counter:05d}",
                    "order_id": oid,
                    "product_id": rev_prod["product_id"],
                    "customer_id": cid,
                    "rating": rating,
                    "review_text": _pick_review_text(rating, rng, rev_prod["product_name"], rev_prod["category"]),
                    "review_date": rev_dt.isoformat(),
                })
                rev_counter += 1

            # Web interaction events for this purchase session
            sess_id = f"S{oid_counter:05d}{rng.randint(10,99)}"
            dev = rng.choices(DEVICES, weights=[0.56, 0.34, 0.10])[0]
            first_prod = items_for_order[0][0]["product_id"]
            for et in ["page_view", "product_view", "add_to_cart", "checkout_start", "purchase"]:
                web_events.append({
                    "event_id": f"EVT{evt_counter:06d}",
                    "customer_id": cid,
                    "session_id": sess_id,
                    "product_id": first_prod,
                    "event_type": et,
                    "device": dev,
                    "event_timestamp": f"{od.isoformat()}T{rng.randint(8,22):02d}:{rng.randint(0,59):02d}:00",
                })
                evt_counter += 1

        # Add browsing / abandoned cart sessions for funnel realism
        browse_sessions = rng.randint(2, 6) if arch in ("champion", "loyal") else rng.randint(1, 4)
        for bs in range(browse_sessions):
            sess_id = f"SB{cid}{bs}"
            dev = rng.choices(DEVICES, weights=[0.60, 0.30, 0.10])[0]
            b_days = rng.randint(1, max(2, span_days))
            bd = ref_date - dt.timedelta(days=b_days)
            fav_cat = rng.choice(prof["fav_cats"])
            p_i = rng.choice(cat_to_indices[fav_cat])
            pid = prod_records[p_i]["product_id"]
            steps = ["page_view", "product_view"]
            if rng.random() < 0.55:
                steps.append("add_to_cart")
                if rng.random() < 0.30:
                    steps.append("checkout_start")
            for et in steps:
                web_events.append({
                    "event_id": f"EVT{evt_counter:06d}",
                    "customer_id": cid,
                    "session_id": sess_id,
                    "product_id": pid,
                    "event_type": et,
                    "device": dev,
                    "event_timestamp": f"{bd.isoformat()}T{rng.randint(7,23):02d}:{rng.randint(0,59):02d}:00",
                })
                evt_counter += 1

    # Build clean DataFrames
    products_out = products_df.drop(columns=["_weight"]).copy()
    orders_df = pd.DataFrame(orders)
    items_df = pd.DataFrame(order_items)
    payments_df = pd.DataFrame(payments)
    deliveries_df = pd.DataFrame(deliveries)
    returns_df = pd.DataFrame(returns)
    reviews_df = pd.DataFrame(reviews)
    events_df = pd.DataFrame(web_events)

    # Inject controlled real-world messiness so the ETL pipeline genuinely cleans it!
    # A) Duplicate rows
    customers_dirty = pd.concat([customers_df, customers_df.sample(18, random_state=seed)], ignore_index=True)
    orders_dirty = pd.concat([orders_df, orders_df.sample(28, random_state=seed)], ignore_index=True)
    reviews_dirty = pd.concat([reviews_df, reviews_df.sample(14, random_state=seed)], ignore_index=True)

    # B) Inconsistent region / category casing & whitespace
    c_idx = customers_dirty.sample(35, random_state=seed).index
    customers_dirty.loc[c_idx[:18], "region"] = customers_dirty.loc[c_idx[:18], "region"].str.lower().apply(lambda x: f"  {x} ")
    customers_dirty.loc[c_idx[18:], "region"] = customers_dirty.loc[c_idx[18:], "region"].str.upper()

    # C) Missing values
    cust_null_idx = customers_dirty.sample(16, random_state=seed + 1).index
    customers_dirty.loc[cust_null_idx[:8], "age"] = np.nan
    customers_dirty.loc[cust_null_idx[8:], "city"] = np.nan

    prod_dirty = products_out.copy()
    prod_dirty.loc[[3, 19], "supplier_lead_days"] = np.nan
    prod_dirty.loc[[7], "brand"] = "  voltlink "

    ord_null_idx = orders_dirty.sample(15, random_state=seed + 2).index
    orders_dirty.loc[ord_null_idx, "discount_amount"] = np.nan

    # D) Negative/anomaly values to fix
    orders_dirty.loc[orders_dirty.index[5], "discount_amount"] = -12.5
    items_dirty = items_df.copy()
    items_dirty.loc[items_dirty.index[10], "quantity"] = 0

    # Save raw CSV files
    datasets = {
        "customers.csv": customers_dirty,
        "products.csv": prod_dirty,
        "orders.csv": orders_dirty,
        "order_items.csv": items_dirty,
        "payments.csv": payments_df,
        "web_events.csv": events_df,
        "reviews.csv": reviews_dirty,
        "returns.csv": returns_df,
        "deliveries.csv": deliveries_df,
    }
    row_counts = {}
    for fname, df in datasets.items():
        df.to_csv(out_dir / fname, index=False)
        row_counts[fname] = len(df)

    # Suppress unused var warning
    _ = month_seasonality
    return row_counts
