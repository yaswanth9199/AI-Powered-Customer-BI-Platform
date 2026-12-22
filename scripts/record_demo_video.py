"""Generate a Full HD (1920x1080) narrated walkthrough MP4 video of the live
AI-Powered Customer & Business Intelligence Platform.

Pipeline:
1. Capture real 1920x1080 screenshots of every dashboard page + AI Copilot via Playwright (local Chrome)
2. Render a polished Intro and Outro title card via Pillow
3. Generate natural neural voiceover MP3s for every scene via edge-tts (with gTTS fallback)
4. Compose smooth crossfaded H.264 MP4 with clean lower-third captions using imageio-ffmpeg's ffmpeg
"""

from __future__ import annotations

import asyncio
import json
import subprocess
import sys
import textwrap
from pathlib import Path

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

BASE_DIR = Path(__file__).resolve().parent.parent
OUT_DIR = BASE_DIR / "demo_video_assets"
FRAMES_DIR = OUT_DIR / "frames"
AUDIO_DIR = OUT_DIR / "audio"
OUTPUT_MP4 = BASE_DIR / "AI_Powered_Customer_BI_Platform_Demo.mp4"

APP_URL = "http://127.0.0.1:8000"
CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
EDGE_PATH = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
WIDTH, HEIGHT = 1920, 1080
VOICE = "en-US-AndrewMultilingualNeural"

SCENES = [
    {
        "id": "00_intro",
        "kind": "intro",
        "badge": "LIVE APPLICATION WALKTHROUGH",
        "title": "AI-Powered Customer &\nBusiness Intelligence Platform",
        "subtitle": "Unified Analytics · Machine Learning · NLP Sentiment · Forecasting · Personalized Recommendations",
        "narration": (
            "Welcome to the AI-Powered Customer and Business Intelligence Platform. "
            "This unified application transforms fragmented e-commerce data into actionable insights, "
            "accurate predictions, and personalized recommendations in one interactive workspace."
        ),
    },
    {
        "id": "01_overview_top",
        "kind": "page",
        "nav": "Executive Overview",
        "scroll": 0,
        "badge": "01 · EXECUTIVE OVERVIEW",
        "title": "Executive Overview & Key Business Questions",
        "narration": (
            "Starting on the Executive Overview, managers see business health at a glance: "
            "over eight hundred thousand dollars in revenue, a forty-eight percent profit margin, "
            "active customer counts, and next month's forecast, paired with plain-English takeaways "
            "and instant answer cards for the four core business questions."
        ),
    },
    {
        "id": "02_overview_charts",
        "kind": "page",
        "nav": "Executive Overview",
        "scroll": 620,
        "badge": "02 · TRENDS & REGIONS",
        "title": "Forecast Trajectory, Regional Rankings & Product Profit",
        "narration": (
            "Scrolling down, teams can filter everything by region, compare actual historical revenue "
            "against the six-month AI forecast, inspect regional sales rankings, and compare "
            "top-performing versus lowest-profit products."
        ),
    },
    {
        "id": "03_sales",
        "kind": "page",
        "nav": "Sales & Revenue",
        "scroll": 0,
        "badge": "03 · SALES & REVENUE",
        "title": "Growth Rates, Seasonality & Channel Mix",
        "narration": (
            "The Sales and Revenue module tracks month-over-month growth, highlights Q4 seasonal peaks, "
            "breaks down ordering channels and the clickstream conversion funnel, and includes a "
            "regional by category heatmap plus a sortable product profitability table."
        ),
    },
    {
        "id": "04_customers",
        "kind": "page",
        "nav": "Customers & RFM",
        "scroll": 0,
        "badge": "04 · CUSTOMERS & RFM",
        "title": "RFM Segmentation, K-Means Clusters & CLV",
        "narration": (
            "Customers and RFM groups every buyer by recency, frequency, and monetary spend, "
            "alongside K-Means behavioral clusters and twelve-month Customer Lifetime Value tiers, "
            "so marketing teams know exactly who their Champions are and which accounts are slipping."
        ),
    },
    {
        "id": "05_churn",
        "kind": "page",
        "nav": "Churn Prediction",
        "scroll": 0,
        "badge": "05 · CHURN PREDICTION",
        "title": "ML Churn Risk Engine & Explainable Drivers",
        "narration": (
            "Our Churn Prediction engine combines Random Forest and Logistic Regression to spot "
            "customers likely to stop buying before they leave. It shows the top warning signals, "
            "risk tiers, holdout accuracy scorecard, and an explainable queue telling you who to contact first."
        ),
    },
    {
        "id": "06_forecasting",
        "kind": "page",
        "nav": "Demand & Forecast",
        "scroll": 0,
        "badge": "06 · DEMAND & FORECAST",
        "title": "6-Month Sales Forecast & Inventory Planning",
        "narration": (
            "Demand and Forecast predicts six months of revenue with a ninety-five percent confidence range "
            "and an interactive What-If lift slider. Below, SKU-level demand forecasting flags stockout "
            "and overstock risks with suggested reorder quantities."
        ),
    },
    {
        "id": "07_reviews",
        "kind": "page",
        "nav": "Review Sentiment",
        "scroll": 0,
        "badge": "07 · REVIEW AI & NLP",
        "title": "Sentiment Analysis & Complaint Aspect Mining",
        "narration": (
            "Review Sentiment uses NLP and aspect mining to analyze over two thousand customer reviews "
            "automatically. It highlights overall satisfaction, compares complaints versus praise by topic, "
            "tracks carrier delivery delays, and includes a live review sentiment checker."
        ),
    },
    {
        "id": "08_personalization",
        "kind": "page",
        "nav": "Recommendations",
        "scroll": 0,
        "badge": "08 · PERSONALIZATION",
        "title": "Hybrid Product Recommendation Engine",
        "narration": (
            "Under Recommendations, a hybrid AI engine blends collaborative filtering, category and price "
            "affinity, and top-rated trends to suggest personalized products for every individual customer, "
            "complete with match scores and clear reasons behind each pick."
        ),
    },
    {
        "id": "09_actions",
        "kind": "page",
        "nav": "Action Center",
        "scroll": 0,
        "badge": "09 · GOVERNANCE",
        "title": "Human-in-the-Loop Action Center",
        "narration": (
            "The Action Center turns every insight into prioritized recommendations for retention, inventory, "
            "logistics, and growth. Respecting platform governance, managers review the evidence and "
            "explicitly approve, defer, or dismiss each item — no decisions execute automatically."
        ),
    },
    {
        "id": "10_datahub",
        "kind": "page",
        "nav": "Data Hub & SQL",
        "scroll": 0,
        "badge": "10 · DATA HUB & SQL",
        "title": "Centralized SQLite Warehouse, ETL & SQL Explorer",
        "narration": (
            "Behind the scenes, the Data Hub integrates all nine e-commerce tables into SQLite, "
            "runs an auditable cleaning and deduplication pipeline, supports custom CSV uploads and model "
            "retraining, and gives analysts a safe read-only SQL Explorer with preset business queries."
        ),
    },
    {
        "id": "11_copilot",
        "kind": "copilot",
        "badge": "11 · AI COPILOT",
        "title": "Live Database-Grounded AI Business Copilot",
        "narration": (
            "Finally, the AI Business Copilot is available from every screen. Managers can ask plain-English "
            "questions about revenue, churn, forecasts, or complaints and receive live answers queried "
            "directly from the database. Thank you for watching this walkthrough!"
        ),
    },
    {
        "id": "12_outro",
        "kind": "outro",
        "badge": "READY FOR DATA-DRIVEN DECISIONS",
        "title": "AI-Powered Customer &\nBusiness Intelligence Platform",
        "subtitle": "FastAPI · SQLite · scikit-learn · React · TypeScript · Recharts · http://127.0.0.1:8000",
        "narration": (
            "Explore the live platform at localhost port 8000, upload your own CSV datasets, "
            "and start turning customer and business data into smarter decisions."
        ),
    },
]


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = (
        [
            r"C:\Windows\Fonts\segoeuib.ttf",
            r"C:\Windows\Fonts\arialbd.ttf",
            r"C:\Windows\Fonts\calibrib.ttf",
        ]
        if bold
        else [
            r"C:\Windows\Fonts\segoeui.ttf",
            r"C:\Windows\Fonts\arial.ttf",
            r"C:\Windows\Fonts\calibri.ttf",
        ]
    )
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def make_gradient_bg(w: int, h: int) -> Image.Image:
    base = Image.new("RGB", (w, h), (15, 23, 42))
    draw = ImageDraw.Draw(base)
    # Subtle diagonal indigo/slate gradient
    for y in range(h):
        t = y / h
        r = int(12 + 28 * t)
        g = int(18 + 20 * t)
        b = int(42 + 48 * t)
        draw.line([(0, y), (w, y)], fill=(r, g, b))
    # Decorative glow ellipses
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    od.ellipse([w - 760, -240, w + 180, 680], fill=(79, 70, 229, 65))
    od.ellipse([-260, h - 560, 560, h + 260], fill=(6, 182, 212, 48))
    return Image.alpha_composite(base.convert("RGBA"), overlay).convert("RGB")


def render_title_card(scene: dict, out_path: Path) -> None:
    img = make_gradient_bg(WIDTH, HEIGHT)
    draw = ImageDraw.Draw(img)

    f_badge = load_font(22, bold=True)
    f_title = load_font(76, bold=True)
    f_sub = load_font(28, bold=False)
    f_chip = load_font(22, bold=True)

    # Top accent pill
    badge_text = scene["badge"]
    bw = draw.textlength(badge_text, font=f_badge) + 48
    bx = (WIDTH - bw) / 2
    by = 290
    draw.rounded_rectangle([bx, by, bx + bw, by + 50], radius=25, fill=(79, 70, 229), outline=(129, 140, 248), width=2)
    draw.text((bx + 24, by + 11), badge_text, font=f_badge, fill=(255, 255, 255))

    # Main title centered
    y = 385
    for line in scene["title"].split("\n"):
        lw = draw.textlength(line, font=f_title)
        draw.text(((WIDTH - lw) / 2, y), line, font=f_title, fill=(255, 255, 255))
        y += 96

    # Subtitle
    sub = scene["subtitle"]
    sw = draw.textlength(sub, font=f_sub)
    draw.text(((WIDTH - sw) / 2, y + 36), sub, font=f_sub, fill=(199, 210, 254))

    # Feature chips row on intro
    if scene["kind"] == "intro":
        chips = ["9 Data Sources", "ML Churn Engine", "6m Sales Forecast", "NLP Sentiment", "Hybrid Recommender", "SQL & AI Copilot"]
    else:
        chips = ["Sales Analytics", "Customer RFM & CLV", "Churn Prevention", "Demand Planning", "Human-in-the-Loop"]

    total_w = sum(draw.textlength(c, font=f_chip) + 40 for c in chips) + 18 * (len(chips) - 1)
    cx = (WIDTH - total_w) / 2
    cy = y + 125
    for c in chips:
        cw = draw.textlength(c, font=f_chip) + 40
        draw.rounded_rectangle([cx, cy, cx + cw, cy + 50], radius=14, fill=(30, 41, 59), outline=(71, 85, 105), width=1)
        draw.text((cx + 20, cy + 12), c, font=f_chip, fill=(226, 232, 240))
        cx += cw + 18

    img.save(out_path, "PNG")


def add_lower_third(src_png: Path, dst_png: Path, badge: str, title: str, subtitle_text: str) -> None:
    img = Image.open(src_png).convert("RGBA")
    if img.size != (WIDTH, HEIGHT):
        img = img.resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)

    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)

    # Subtle bottom gradient bar for crisp legibility
    bar_h = 112
    bar_y = HEIGHT - bar_h
    od.rectangle([0, bar_y, WIDTH, HEIGHT], fill=(15, 23, 42, 224))
    od.rectangle([0, bar_y, WIDTH, bar_y + 3], fill=(99, 102, 241, 255))

    f_badge = load_font(16, bold=True)
    f_title = load_font(26, bold=True)
    f_cap = load_font(19, bold=False)

    # Badge pill
    bw = od.textlength(badge, font=f_badge) + 26
    od.rounded_rectangle([40, bar_y + 18, 40 + bw, bar_y + 46], radius=14, fill=(79, 70, 229, 255))
    od.text((53, bar_y + 22), badge, font=f_badge, fill=(255, 255, 255, 255))

    # Scene title next to badge
    od.text((56 + bw, bar_y + 16), title, font=f_title, fill=(255, 255, 255, 255))

    # Concise caption line
    short_cap = textwrap.shorten(subtitle_text, width=135, placeholder="…")
    od.text((40, bar_y + 62), short_cap, font=f_cap, fill=(203, 213, 225, 255))

    # Brand mark right side
    brand = "AI-Powered Customer & BI Platform"
    brw = od.textlength(brand, font=f_badge)
    od.text((WIDTH - brw - 40, bar_y + 22), brand, font=f_badge, fill=(148, 163, 184, 255))

    out = Image.alpha_composite(img, overlay).convert("RGB")
    out.save(dst_png, "PNG")


def capture_screenshots() -> None:
    FRAMES_DIR.mkdir(parents=True, exist_ok=True)
    exe = CHROME_PATH if Path(CHROME_PATH).exists() else EDGE_PATH
    print(f"Using browser: {exe}")

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=exe, headless=True)
        context = browser.new_context(viewport={"width": WIDTH, "height": HEIGHT}, device_scale_factor=1)
        page = context.new_page()
        page.goto(APP_URL, wait_until="networkidle", timeout=30000)
        page.wait_for_timeout(1200)

        for scene in SCENES:
            raw_path = FRAMES_DIR / f"{scene['id']}_raw.png"
            final_path = FRAMES_DIR / f"{scene['id']}.png"

            if final_path.exists() and scene["id"] != "00_intro":
                print(f"  Skipping existing: {final_path.name}")
                continue

            if scene["kind"] in ("intro", "outro"):
                render_title_card(scene, final_path)
                print(f"  Rendered card: {final_path.name}")
                continue

            if scene["kind"] == "page":
                # Click sidebar nav button (exact=False because some nav items include badge counts)
                nav_btn = page.locator("aside nav").get_by_role("button", name=scene["nav"]).first
                nav_btn.click()
                page.wait_for_timeout(900)
                if scene.get("scroll", 0) > 0:
                    page.evaluate(f"window.scrollTo(0, {scene['scroll']})")
                else:
                    page.evaluate("window.scrollTo(0, 0)")
                page.wait_for_timeout(450)
                page.screenshot(path=str(raw_path), full_page=False)
                add_lower_third(raw_path, final_path, scene["badge"], scene["title"], scene["narration"])
                print(f"  Captured page: {final_path.name}")

            elif scene["kind"] == "copilot":
                # Switch to Executive Overview then open Copilot & ask churn question
                page.get_by_role("button", name="Executive Overview", exact=True).click()
                page.evaluate("window.scrollTo(0, 0)")
                page.wait_for_timeout(500)
                page.get_by_role("button", name="Ask AI Copilot").click()
                page.wait_for_timeout(450)
                page.get_by_role("button", name="Which customers are likely to churn?").click()
                page.wait_for_timeout(1100)
                page.screenshot(path=str(raw_path), full_page=False)
                add_lower_third(raw_path, final_path, scene["badge"], scene["title"], scene["narration"])
                print(f"  Captured copilot: {final_path.name}")

        browser.close()


async def generate_audio_edge_tts() -> None:
    import edge_tts

    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    for scene in SCENES:
        mp3_path = AUDIO_DIR / f"{scene['id']}.mp3"
        comm = edge_tts.Communicate(scene["narration"], voice=VOICE, rate="+4%")
        await comm.save(str(mp3_path))
        print(f"  Generated voiceover (edge-tts): {mp3_path.name}")


def generate_audio_gtts_fallback() -> None:
    from gtts import gTTS

    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    for scene in SCENES:
        mp3_path = AUDIO_DIR / f"{scene['id']}.mp3"
        tts = gTTS(text=scene["narration"], lang="en", slow=False)
        tts.save(str(mp3_path))
        print(f"  Generated voiceover (gTTS fallback): {mp3_path.name}")


def probe_duration_seconds(ffmpeg: str, media_path: Path) -> float:
    proc = subprocess.run(
        [ffmpeg, "-i", str(media_path)],
        capture_output=True,
        text=True,
    )
    # Parse Duration: HH:MM:SS.xx from stderr
    for line in proc.stderr.splitlines():
        if "Duration:" in line:
            part = line.split("Duration:")[1].split(",")[0].strip()
            h, m, s = part.split(":")
            return int(h) * 3600 + int(m) * 60 + float(s)
    return 8.0


def build_video() -> None:
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    segments_dir = OUT_DIR / "segments"
    segments_dir.mkdir(parents=True, exist_ok=True)
    seg_paths: list[Path] = []
    total_dur = 0.0

    for scene in SCENES:
        img_path = FRAMES_DIR / f"{scene['id']}.png"
        audio_path = AUDIO_DIR / f"{scene['id']}.mp3"
        seg_path = segments_dir / f"{scene['id']}.mp4"
        dur = probe_duration_seconds(ffmpeg, audio_path) + 0.55  # brief breathing pause
        total_dur += dur

        fade_out_start = max(0.2, dur - 0.35)
        vf = f"fade=t=in:st=0:d=0.35,fade=t=out:st={fade_out_start:.2f}:d=0.35,format=yuv420p"
        cmd = [
            ffmpeg, "-y",
            "-loop", "1", "-framerate", "30", "-t", f"{dur:.3f}", "-i", str(img_path),
            "-i", str(audio_path),
            "-filter_complex", f"[0:v]{vf}[v];[1:a]apad=pad_dur=0.55,atrim=0:{dur:.3f}[a]",
            "-map", "[v]", "-map", "[a]",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-r", "30",
            "-c:a", "aac", "-b:a", "160k", "-ar", "44100", "-ac", "2",
            "-shortest",
            str(seg_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0:
            raise RuntimeError(f"ffmpeg failed on {scene['id']}:\n{res.stderr[-800:]}")
        seg_paths.append(seg_path)
        print(f"  Encoded segment {seg_path.name} ({dur:.1f}s)")

    concat_list = OUT_DIR / "concat.txt"
    concat_list.write_text(
        "\n".join(f"file '{p.as_posix()}'" for p in seg_paths),
        encoding="utf-8",
    )
    cmd = [
        ffmpeg, "-y",
        "-f", "concat", "-safe", "0", "-i", str(concat_list),
        "-c", "copy",
        "-movflags", "+faststart",
        str(OUTPUT_MP4),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Concat failed:\n{res.stderr[-800:]}")

    final_dur = probe_duration_seconds(ffmpeg, OUTPUT_MP4)
    size_mb = OUTPUT_MP4.stat().st_size / (1024 * 1024)
    print(f"\nDONE! Saved: {OUTPUT_MP4}")
    print(f"Duration: {final_dur:.1f}s ({final_dur/60:.2f} min) | Size: {size_mb:.2f} MB")


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    mode = sys.argv[1] if len(sys.argv) > 1 else "all"
    if mode in ("all", "capture"):
        print("[1/3] Capturing 1920x1080 screenshots...")
        capture_screenshots()
    if mode in ("all", "audio"):
        print("[2/3] Generating voiceover narration...")
        try:
            asyncio.run(generate_audio_edge_tts())
        except Exception as exc:
            print(f"edge-tts failed ({exc}), falling back to gTTS...")
            generate_audio_gtts_fallback()
    if mode in ("all", "encode"):
        print("[3/3] Encoding narrated MP4 video...")
        build_video()


if __name__ == "__main__":
    main()
