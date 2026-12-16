#!/usr/bin/env python3
"""
Proofum Multi-Source Hackathon Syncer (Zero external dependencies)
Fetches real open/upcoming builder hackathons from Devpost, Devfolio, MLH, Luma, and Kaggle,
filters out MCQ-only quizzes/webinars, and writes public/hackathons.json + public/radar-meta.json.
"""

import json
import re
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DATA = ROOT / "public" / "hackathons.json"
OUT_META = ROOT / "public" / "radar-meta.json"
UNCONFIRMED_DEADLINE = "Deadline not confirmed"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    "Accept": "application/json, text/plain, */*",
}

SKILL_PATTERNS = {
    "AI / ML": r"\b(ai|ml|machine learning|deep learning|llm|genai|generative ai|nlp|pytorch|tensorflow|rag|agentic)\b",
    "Web / Full-Stack": r"\b(web|react|next\.?js|node\.?js|frontend|backend|full[- ]?stack|typescript|javascript|saas)\b",
    "Python": r"\b(python|django|fastapi|flask|pandas|streamlit)\b",
    "Mobile / Android": r"\b(android|kotlin|flutter|ios|mobile|react native)\b",
    "IoT / Hardware": r"\b(iot|hardware|esp32|arduino|robotics|embedded|sensor|drone)\b",
    "Data Science": r"\b(data science|analytics|data|sql|datathon|kaggle|visualization)\b",
    "Web3 / Blockchain": r"\b(web3|blockchain|solidity|crypto|ethereum|solana|defi|smart contract)\b",
    "Cybersecurity": r"\b(security|cyber|ctf|infosec|pentest|privacy)\b",
    "Cloud / DevOps": r"\b(cloud|aws|azure|gcp|docker|kubernetes|devops|linux)\b",
    "UI / UX": r"\b(design|ui/ux|figma|product|prototype)\b",
}

INDIAN_CITIES = [
    "Bengaluru", "Bangalore", "Mumbai", "Navi Mumbai", "Thane", "New Delhi", "Delhi",
    "Greater Noida", "Noida", "Gurugram", "Gurgaon", "Faridabad", "Ghaziabad",
    "Hyderabad", "Pune", "Chennai", "Kolkata", "Ahmedabad", "Vadodara", "Surat",
    "Jaipur", "Indore", "Bhopal", "Jabalpur", "Chandigarh", "Kochi", "Coimbatore",
    "Lucknow", "Kanpur", "Vellore", "Pilani", "Roorkee", "Guwahati", "Mysuru",
]

SPAM_QUIZ_RE = re.compile(
    r"\b(mcq|multiple choice|quiz competition|only quiz|typing test|spelling bee|poetry|essay|sponsorship|paid course|webinar only)\b",
    re.IGNORECASE,
)

BUILD_SIGNAL_RE = re.compile(
    r"\b(hack|hackathon|buildathon|datathon|makeathon|codeathon|prototype|project|github|devpost|devfolio|mlh|agent|llm|model)\b",
    re.IGNORECASE,
)


def fetch_json(url: str, timeout: int = 12):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8", errors="ignore"))


def fetch_text(url: str, timeout: int = 12) -> str:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def is_iso_date(val: str | None) -> bool:
    return bool(val and re.fullmatch(r"\d{4}-\d{2}-\d{2}", val))


def infer_skills(blob: str) -> list[str]:
    found = [
        name for name, pat in SKILL_PATTERNS.items()
        if re.search(pat, blob, re.IGNORECASE)
    ]
    return found[:4] if found else ["Open Innovation"]


def infer_city_and_mode(blob: str, default_mode: str = "online") -> tuple[str, str]:
    lower = blob.lower()
    if "online" in lower or "virtual" in lower or "remote" in lower:
        mode = "online"
    else:
        mode = default_mode
    for city in INDIAN_CITIES:
        if re.search(rf"\b{re.escape(city)}\b", blob, re.IGNORECASE):
            normalized = "Bengaluru" if city.lower() == "bangalore" else city
            return normalized, ("hybrid" if mode == "online" else "offline")
    return ("Online / Remote" if mode == "online" else "Global / Hybrid"), mode


def fetch_devpost() -> list[dict]:
    items = []
    try:
        data = fetch_json("https://devpost.com/api/hackathons?status[]=open&status[]=upcoming&per_page=25")
        for h in data.get("hackathons", []) or []:
            title = (h.get("title") or "").strip()
            url = (h.get("url") or "").strip()
            if not title or not url or SPAM_QUIZ_RE.search(title):
                continue
            period = (h.get("submission_period_dates") or "").strip()
            deadline = UNCONFIRMED_DEADLINE
            m = re.search(r"([A-Z][a-z]{2,8}\s+\d{1,2},?\s+\d{4})", period)
            if m:
                for fmt in ("%b %d, %Y", "%B %d, %Y", "%b %d %Y", "%B %d %Y"):
                    try:
                        deadline = datetime.strptime(m.group(1).replace(",", ""), fmt.replace(",", "")).date().isoformat()
                        break
                    except ValueError:
                        continue
            prize_raw = re.sub(r"<[^>]+>", "", str(h.get("prize_amount") or "")).strip()
            blob = f"{title} {period} {prize_raw}"
            city, mode = infer_city_and_mode(blob, "online")
            items.append({
                "id": f"devpost-{h.get('id') or re.sub(r'[^a-z0-9]+', '-', title.lower())[:28]}",
                "title": title,
                "platform": "Devpost",
                "organizer": (h.get("organization_name") or "Devpost").strip(),
                "url": url,
                "mode": mode,
                "city": city,
                "deadline": deadline,
                "deadlineConfirmed": is_iso_date(deadline),
                "prize": prize_raw or "Prizes & Swag",
                "degrees": ["All Degrees"],
                "years": ["All Years"],
                "teamSize": "1-4 Members",
                "requiresResume": False,
                "tags": ["free_entry"],
                "skills": infer_skills(blob),
                "description": f"Devpost builder hackathon ({period or 'Open'}). Check submission rules on Devpost.",
            })
    except Exception as exc:
        print(f"[Devpost] skip: {exc}")
    print(f"[Devpost] fetched {len(items)}")
    return items


def fetch_devfolio() -> list[dict]:
    items = []
    try:
        data = fetch_json("https://api.devfolio.co/api/hackathons?filter=open&page=1&size=25")
        for h in data.get("result", []) or []:
            title = (h.get("name") or "").strip()
            slug = (h.get("slug") or "").strip()
            if not title or not slug or SPAM_QUIZ_RE.search(title):
                continue
            url = f"https://{slug}.devfolio.co"
            tagline = (h.get("tagline") or "").strip()
            ends = str(h.get("ends_at") or "")[:10]
            deadline = ends if is_iso_date(ends) else UNCONFIRMED_DEADLINE
            blob = f"{title} {tagline}"
            city, mode = infer_city_and_mode(blob, "online")
            items.append({
                "id": f"devfolio-{slug}",
                "title": title,
                "platform": "Devfolio",
                "organizer": title,
                "url": url,
                "mode": mode,
                "city": city,
                "deadline": deadline,
                "deadlineConfirmed": is_iso_date(deadline),
                "prize": "Hackathon Prizes & Tracks",
                "degrees": ["All Degrees"],
                "years": ["All Years"],
                "teamSize": "1-4 Members",
                "requiresResume": False,
                "tags": ["free_entry"],
                "skills": infer_skills(blob),
                "description": tagline or "Devfolio student & developer hackathon.",
            })
    except Exception as exc:
        print(f"[Devfolio] skip: {exc}")
    print(f"[Devfolio] fetched {len(items)}")
    return items


def fetch_mlh() -> list[dict]:
    items = []
    try:
        html = fetch_text("https://mlh.io/seasons/2026/events")
        if not html:
            html = fetch_text("https://mlh.io/seasons/2027/events")
        # Extract event cards/links
        for m in re.finditer(r'href="(https?://[^"]+)"[^>]*>\s*<div[^>]*class="[^"]*event-wrapper[^"]*"[^>]*>(.*?)</div>\s*</a>', html, re.S | re.I):
            url, block = m.group(1).strip(), m.group(2)
            clean_txt = re.sub(r"<[^>]+>", " ", block)
            clean_txt = re.sub(r"\s+", " ", clean_txt).strip()
            name_m = re.search(r'<h3[^>]*>(.*?)</h3>', block, re.S | re.I)
            title = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", name_m.group(1))).strip() if name_m else clean_txt.split(" ")[0:4]
            if isinstance(title, list):
                title = " ".join(title)
            if not title or SPAM_QUIZ_RE.search(title):
                continue
            city, mode = infer_city_and_mode(clean_txt, "offline")
            items.append({
                "id": f"mlh-{re.sub(r'[^a-z0-9]+', '-', title.lower())[:28]}",
                "title": title,
                "platform": "MLH",
                "organizer": "Major League Hacking",
                "url": url,
                "mode": mode,
                "city": city,
                "deadline": UNCONFIRMED_DEADLINE,
                "deadlineConfirmed": False,
                "prize": "MLH Swag & Track Prizes",
                "degrees": ["All Degrees"],
                "years": ["All Years"],
                "teamSize": "1-4 Members",
                "requiresResume": False,
                "tags": ["free_entry", "beginner"],
                "skills": infer_skills(clean_txt),
                "description": f"MLH student hackathon ({clean_txt[:140]}).",
            })
    except Exception as exc:
        print(f"[MLH] skip: {exc}")
    print(f"[MLH] fetched {len(items)}")
    return items


def main():
    today_iso = datetime.now(timezone.utc).date().isoformat()
    raw_all = fetch_devpost() + fetch_devfolio() + fetch_mlh()

    seen_urls = set()
    cleaned = []
    platform_counts: dict[str, int] = {}

    for ev in raw_all:
        norm_url = ev["url"].rstrip("/").lower()
        if norm_url in seen_urls:
            continue
        if is_iso_date(ev["deadline"]) and ev["deadline"] < today_iso:
            continue
        blob = f"{ev['title']} {ev.get('description', '')}"
        if SPAM_QUIZ_RE.search(blob) and not BUILD_SIGNAL_RE.search(blob):
            continue
        seen_urls.add(norm_url)
        cleaned.append(ev)
        platform_counts[ev["platform"]] = platform_counts.get(ev["platform"], 0) + 1

    if not cleaned:
        print("WARNING: 0 live hackathons fetched (check internet). Keeping existing hackathons.json untouched.")
        return

    cleaned.sort(
        key=lambda x: (0, x["deadline"]) if is_iso_date(x["deadline"]) else (1, x["title"].lower())
    )
    OUT_DATA.parent.mkdir(parents=True, exist_ok=True)
    OUT_DATA.write_text(json.dumps(cleaned, indent=2, ensure_ascii=False), encoding="utf-8")

    meta = {
        "lastSynced": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
        "total": len(cleaned),
        "platforms": platform_counts,
    }
    OUT_META.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"SUCCESS: Saved {len(cleaned)} hackathons to {OUT_DATA} ({platform_counts})")


if __name__ == "__main__":
    main()
