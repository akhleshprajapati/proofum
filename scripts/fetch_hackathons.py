#!/usr/bin/env python3
"""
ProofOS Live Hackathon Scraper (Zero external dependencies)
Fetches real open/upcoming hackathons from Unstop, Devpost, and Devfolio,
normalizes eligibility (city, degree, year, resume screening, skills),
never invents deadlines or eligibility, and writes public/hackathons.json + public/radar-meta.json.
"""

import json
import re
import urllib.request
import urllib.error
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

CITY_ALIASES = {
    "bangalore": "Bengaluru",
    "gurgaon": "Gurugram",
    "trivandrum": "Thiruvananthapuram",
    "mangalore": "Mangaluru",
    "trichy": "Tiruchirappalli",
    "new delhi": "New Delhi",
}

INDIAN_CITIES = [
    "Bengaluru", "Bangalore", "Mumbai", "Navi Mumbai", "Thane", "New Delhi", "Delhi",
    "Greater Noida", "Noida", "Gurugram", "Gurgaon", "Faridabad", "Ghaziabad",
    "Hyderabad", "Pune", "Chennai", "Kolkata", "Ahmedabad", "Vadodara", "Surat",
    "Jaipur", "Indore", "Bhopal", "Jabalpur", "Chandigarh", "Kochi", "Coimbatore",
    "Lucknow", "Kanpur", "Vellore", "Pilani", "Roorkee", "Guwahati", "Mysuru",
    "Nagpur", "Visakhapatnam", "Bhubaneswar", "Patna", "Dehradun", "Thiruvananthapuram",
    "Trivandrum", "Mangaluru", "Mangalore", "Kharagpur", "Warangal", "Manipal",
    "Surathkal", "Tiruchirappalli", "Trichy", "Ranchi", "Raipur",
]

VENUE_NOISE = re.compile(
    r"\b(campus|college|university|institute|auditorium|hall|block|room|school|academy|center|centre|hotel|resort|park|road|street|sector|phase|floor|building|tower|iit|nit|iiit|bits|vit|srm|premises|complex)\b",
    re.IGNORECASE,
)

HACKATHON_KEEP = re.compile(
    r"\b(hack|hackathon|ideathon|datathon|makeathon|buildathon|codeathon|designathon|appathon)\b",
    re.IGNORECASE,
)

NON_HACKATHON_EXCLUDE = re.compile(
    r"\b(re-?exam|training\s+exam|mock\s+test|entrance\s+exam|semester\s+exam|certification\s+exam|re-?test|assessment\s+test|course\s+enrollment|bootcamp\s+enrollment|webinar\s+only|training\s+program)\b",
    re.IGNORECASE,
)


def strip_html(text: str) -> str:
    clean = re.sub(r"<[^>]+>", " ", str(text or ""))
    return re.sub(r"\s+", " ", clean).strip()


def is_iso_date(val: str) -> bool:
    return bool(re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(val or "").strip()))


def is_non_hackathon(title: str) -> bool:
    return bool(NON_HACKATHON_EXCLUDE.search(title) and not HACKATHON_KEEP.search(title))


def fetch_json(url: str, method: str = "GET", payload: dict | None = None, extra_headers: dict | None = None):
    hdrs = dict(HEADERS)
    if extra_headers:
        hdrs.update(extra_headers)
    data = None
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        hdrs["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=hdrs, method=method)
    with urllib.request.urlopen(req, timeout=18) as resp:
        return json.loads(resp.read().decode("utf-8", errors="replace"))


def infer_skills(text: str, extra_tags: list[str] | None = None) -> list[str]:
    blob = f"{text} {' '.join(extra_tags or [])}".lower()
    found = [label for label, pat in SKILL_PATTERNS.items() if re.search(pat, blob)]
    if extra_tags:
        for t in extra_tags:
            t_clean = strip_html(t)
            if 2 <= len(t_clean) <= 22 and t_clean not in found and len(found) < 6:
                found.append(t_clean)
    return found[:6] or ["Open Innovation"]


def infer_degrees(text: str) -> list[str]:
    low = text.lower()
    degrees = []
    if re.search(r"\b(b\.?\s?tech|b\.?\s?e\.?|engineering)\b", low):
        degrees.append("B.Tech / B.E.")
    if re.search(r"\b(b\.?\s?sc|bca|computer applications|bachelor of science)\b", low):
        degrees.append("B.Sc / BCA")
    if re.search(r"\b(m\.?\s?tech|mca|m\.?\s?sc|postgraduate|pg|masters)\b", low):
        degrees.append("M.Tech / MCA")
    if re.search(r"\b(mba|management|b-school|business)\b", low):
        degrees.append("MBA / Management")
    if re.search(r"\b(high school|school student|11th|12th)\b", low):
        degrees.append("High School")

    if re.search(r"\b(open to all|anyone|all students|all degrees|everyone)\b", low):
        if "All Degrees" not in degrees:
            degrees.insert(0, "All Degrees")
    return degrees or ["Check Eligibility"]


def infer_years(text: str) -> list[str]:
    low = text.lower()
    years = []
    if re.search(r"\b(1st year|first year|freshman|freshers|2029|2030)\b", low):
        years.append("1st Year")
    if re.search(r"\b(2nd year|second year|sophomore|2028)\b", low):
        years.append("2nd Year")
    if re.search(r"\b(3rd year|third year|pre-final|junior|2027)\b", low):
        years.append("3rd Year")
    if re.search(r"\b(4th year|final year|senior|2026)\b", low):
        years.append("Final Year")
    if re.search(r"\b(graduate|working professional|alumni)\b", low):
        years.append("Graduates / Pros")

    if re.search(r"\b(all years|all students|open to all|any year)\b", low):
        if "All Years" not in years:
            years.insert(0, "All Years")
    return years or ["Check Eligibility"]


def match_known_city(text: str) -> str | None:
    if not text:
        return None
    for known in INDIAN_CITIES:
        if re.search(rf"\b{re.escape(known)}\b", text, re.IGNORECASE):
            return CITY_ALIASES.get(known.lower(), known)
    return None


def infer_city(raw_city: str, mode: str, fallback_text: str = "") -> str:
    city = strip_html(raw_city)

    # 1. Prefer a verified city match inside raw_city (prevents venue names leaking in)
    known_in_raw = match_known_city(city)
    if known_in_raw:
        return known_in_raw

    # 2. Check fallback text for a verified Indian city
    known_in_fallback = match_known_city(fallback_text)
    if known_in_fallback:
        return known_in_fallback

    if mode == "online":
        return "Online / Remote"

    # 3. For non-Indian or unlisted cities, only accept clean non-venue city tokens
    generic = {"online", "remote", "global", "india", "n/a", "none", "tba", "tbd", "virtual"}
    if city and city.lower() not in generic:
        for part in [p.strip() for p in city.split(",")]:
            low = part.lower()
            if (
                2 <= len(part) <= 32
                and low not in generic
                and not VENUE_NOISE.search(part)
                and not re.search(r"\d", part)
            ):
                return part

    return "India / TBA"


def infer_tags(text: str, prize: str, requires_resume: bool, is_free: bool | None = None) -> list[str]:
    low = f"{text} {prize}".lower()
    tags = []
    if is_free is True or re.search(r"\b(free entry|no registration fee|free to enter|free of cost)\b", low):
        tags.append("free_entry")
    if requires_resume:
        tags.append("resume_required")
    if re.search(r"\b(ppi|ppo|hiring|internship|job offer|recruitment|placement)\b", low):
        tags.append("ppi_hiring")
    if re.search(r"\b(beginner|first-time|newbie|beginners welcome)\b", low):
        tags.append("beginner")
    if re.search(r"\b(travel|stipend|reimbursement|accommodation)\b", low):
        tags.append("travel_covered")
    if re.search(r"\b(no ppt|without ppt|no pitch deck|direct coding|direct prototype|build-only)\b", low):
        tags.append("no_ppt")
    return list(dict.fromkeys(tags))


def parse_deadline_text(date_str: str) -> str:
    today = datetime.now(timezone.utc).date()
    s = strip_html(date_str)
    if not s:
        return UNCONFIRMED_DEADLINE

    # ISO format check: YYYY-MM-DD
    iso = re.search(r"(\d{4}-\d{2}-\d{2})", s)
    if iso:
        return iso.group(1)

    # Relative text check: "14 days left" / "2 months left"
    m_days = re.search(r"(\d+)\s+day", s.lower())
    if m_days:
        return (today + timedelta(days=int(m_days.group(1)))).isoformat()
    m_months = re.search(r"(\d+)\s+month", s.lower())
    if m_months:
        return (today + timedelta(days=int(m_months.group(1)) * 30)).isoformat()

    # Devpost range e.g. "Nov 10 - Dec 25, 2026" or "Dec 01, 2026 - Jan 15, 2027"
    parts = re.split(r"\s*[-–]\s*", s)
    target = parts[-1].strip() if parts else s
    for fmt in ("%b %d, %Y", "%B %d, %Y", "%d %b %Y", "%d %B %Y"):
        try:
            return datetime.strptime(target, fmt).date().isoformat()
        except ValueError:
            pass

    # Never invent a deadline
    return UNCONFIRMED_DEADLINE


def fetch_devpost() -> list[dict]:
    items = []
    for page in (1, 2):
        url = f"https://devpost.com/api/hackathons?status[]=open&status[]=upcoming&order_by=deadline&page={page}"
        try:
            data = fetch_json(url)
        except Exception as exc:
            print(f"[Devpost page {page}] skipped: {exc}")
            continue

        for h in data.get("hackathons", []):
            title = strip_html(h.get("title", ""))
            link = h.get("url", "")
            if not title or not link or is_non_hackathon(title):
                continue

            loc_obj = h.get("displayed_location") or {}
            loc_str = strip_html(loc_obj.get("location", "Online"))
            mode = "online" if "online" in loc_str.lower() else "offline"
            city = "Online / Global" if mode == "online" else infer_city(loc_str, mode, title)

            themes = [strip_html(t.get("name", "")) for t in (h.get("themes") or []) if t.get("name")]
            prize = strip_html(h.get("prize_amount", "")) or "Prizes & Swag"
            deadline = parse_deadline_text(
                h.get("submission_period_dates") or h.get("time_left_to_submission") or ""
            )
            org = strip_html(h.get("organization_name", "Devpost Community"))
            blob = f"{title} {org} {' '.join(themes)} {loc_str}"
            requires_resume = bool(re.search(r"\b(hiring|career|intern|resume|recruit)\b", blob.lower()))

            items.append({
                "id": f"devpost-{h.get('id', re.sub(r'[^a-z0-9]+', '-', title.lower())[:28])}",
                "title": title,
                "platform": "Devpost",
                "organizer": org,
                "url": link,
                "mode": mode,
                "city": city,
                "deadline": deadline,
                "deadlineConfirmed": is_iso_date(deadline),
                "prize": prize,
                "degrees": infer_degrees(blob),
                "years": infer_years(blob),
                "teamSize": "Solo / Team",
                "requiresResume": requires_resume,
                "tags": infer_tags(blob, prize, requires_resume, is_free=None),
                "skills": infer_skills(blob, themes),
                "description": f"Hosted by {org}. Themes: {', '.join(themes) or 'Open Innovation'}.",
            })
    print(f"[Devpost] fetched {len(items)} hackathons")
    return items


def fetch_unstop() -> list[dict]:
    items = []
    url = "https://unstop.com/api/public/opportunity/search-new?opportunity=hackathons&per_page=35&oppstatus=open"
    try:
        data = fetch_json(url, extra_headers={"Referer": "https://unstop.com/hackathons"})
    except Exception as exc:
        print(f"[Unstop] skipped: {exc}")
        return items

    rows = (data.get("data") or {}).get("data") or []
    for h in rows:
        title = strip_html(h.get("title", ""))
        raw_url = h.get("public_url") or h.get("seo_url") or ""
        if not title or not raw_url or is_non_hackathon(title):
            continue
        link = raw_url if raw_url.startswith("http") else f"https://unstop.com/{raw_url.lstrip('/')}"

        region = str(h.get("region") or "").lower()
        mode = "online" if region == "online" else ("hybrid" if "hybrid" in region else "offline")

        org = strip_html((h.get("organisation") or {}).get("name") or "Unstop Host")
        filters = [strip_html(f.get("name", "")) for f in (h.get("filters") or []) if isinstance(f, dict) and f.get("name")]

        # Registration deadline
        reg_req = h.get("regnRequirements") or {}
        deadline = parse_deadline_text(
            reg_req.get("end_regn_dt") or h.get("end_date") or ""
        )

        # Prize summary
        prize_parts = []
        for p in (h.get("prizes") or [])[:2]:
            if isinstance(p, dict):
                cash = p.get("cash")
                if cash:
                    prize_parts.append(f"₹{cash:,}" if isinstance(cash, (int, float)) else str(cash))
        prize = " + ".join(prize_parts) if prize_parts else "Cash / Certificates / Goodies"

        raw_paid = h.get("isPaid")
        is_free_flag = True if raw_paid is False else (False if raw_paid is True else None)
        min_team = reg_req.get("min_team_size")
        max_team = reg_req.get("max_team_size")
        if min_team and max_team:
            team_size = "Solo" if max_team == 1 else f"{min_team}-{max_team} Members"
        else:
            team_size = "1-4 Members"

        raw_city = h.get("city") or (h.get("address_with_country_logo") or {}).get("city") or ""
        blob = f"{title} {org} {' '.join(filters)} {raw_city}"
        city = "Online / Remote (India)" if mode == "online" else infer_city(raw_city, mode, blob)
        requires_resume = bool(
            re.search(r"\b(resume|cv|shortlist|hiring|ppi|ppo|internship|placement|recruitment|challenge)\b", blob.lower())
        )

        items.append({
            "id": f"unstop-{h.get('id', re.sub(r'[^a-z0-9]+', '-', title.lower())[:28])}",
            "title": title,
            "platform": "Unstop",
            "organizer": org,
            "url": link,
            "mode": mode,
            "city": city,
            "deadline": deadline,
            "deadlineConfirmed": is_iso_date(deadline),
            "prize": prize,
            "degrees": infer_degrees(blob),
            "years": infer_years(blob),
            "teamSize": team_size,
            "requiresResume": requires_resume,
            "tags": infer_tags(blob, prize, requires_resume, is_free=is_free_flag),
            "skills": infer_skills(blob, filters),
            "description": f"Organized by {org}. Eligibility & tags: {', '.join(filters[:6]) or 'Check official page'}.",
        })

    print(f"[Unstop] fetched {len(items)} hackathons")
    return items


def fetch_devfolio() -> list[dict]:
    items = []
    url = "https://api.devfolio.co/api/search/hackathons"
    payload = {"type": "application_open", "from": 0, "size": 25}
    try:
        data = fetch_json(
            url,
            method="POST",
            payload=payload,
            extra_headers={"Origin": "https://devfolio.co", "Referer": "https://devfolio.co/"},
        )
    except Exception as exc:
        print(f"[Devfolio] skipped: {exc}")
        return items

    hits = (data.get("hits") or {}).get("hits") or []
    for row in hits:
        src = row.get("_source") or {}
        title = strip_html(src.get("name", ""))
        slug = src.get("slug", "")
        if not title or not slug or is_non_hackathon(title):
            continue

        link = f"https://{slug}.devfolio.co"
        is_online = bool(src.get("is_online"))
        mode = "online" if is_online else "offline"
        raw_city = src.get("city") or src.get("location") or ""
        tagline = strip_html(src.get("tagline", ""))
        themes = [strip_html(t.get("name", "")) if isinstance(t, dict) else strip_html(t) for t in (src.get("themes") or [])]

        # Never treat starts_at as an application deadline
        settings = src.get("settings") if isinstance(src.get("settings"), dict) else {}
        raw_deadline = (
            settings.get("reg_ends_at")
            or settings.get("application_ends_at")
            or src.get("ends_at")
            or ""
        )
        deadline = parse_deadline_text(raw_deadline)

        prize = "Prizes & Bounties"
        if src.get("prizes"):
            prize = "Cash Prizes & Bounties"

        blob = f"{title} {tagline} {' '.join(themes)} {raw_city}"
        city = "Online / Remote" if mode == "online" else infer_city(raw_city, mode, blob)
        requires_resume = bool(re.search(r"\b(resume|github|shortlist|application|hiring|intern)\b", blob.lower()))

        items.append({
            "id": f"devfolio-{slug}",
            "title": title,
            "platform": "Devfolio",
            "organizer": title,
            "url": link,
            "mode": mode,
            "city": city,
            "deadline": deadline,
            "deadlineConfirmed": is_iso_date(deadline),
            "prize": prize,
            "degrees": infer_degrees(blob),
            "years": infer_years(blob),
            "teamSize": "1-4 Members",
            "requiresResume": requires_resume,
            "tags": infer_tags(blob, prize, requires_resume, is_free=None),
            "skills": infer_skills(blob, themes),
            "description": tagline or f"Devfolio builder hackathon ({city}). Themes: {', '.join(themes) or 'Open Track'}.",
        })

    print(f"[Devfolio] fetched {len(items)} hackathons")
    return items


def main():
    today_iso = datetime.now(timezone.utc).date().isoformat()
    raw_all = fetch_unstop() + fetch_devpost() + fetch_devfolio()

    seen_urls = set()
    cleaned = []
    platform_counts: dict[str, int] = {}

    for ev in raw_all:
        norm_url = ev["url"].rstrip("/").lower()
        if norm_url in seen_urls:
            continue
        if is_iso_date(ev["deadline"]) and ev["deadline"] < today_iso:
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
    print(f"SUCCESS: Saved {len(cleaned)} real hackathons to {OUT_DATA} ({platform_counts})")


if __name__ == "__main__":
    main()
