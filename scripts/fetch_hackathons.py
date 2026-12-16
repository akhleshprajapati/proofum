#!/usr/bin/env python3
"""
Proofum Multi-Source Hackathon Syncer (Zero external dependencies)
Fetches real open/upcoming builder hackathons from:
  - Devpost (global sponsor API & AI hackathons)
  - Devfolio (POST /api/search/hackathons)
  - MLH 2027 Season (official events.md Markdown feed)
  - lablab.ai / Starfield Labs (JSON-LD CollectionPage ItemList)
  - Luma (Discover JSON API for Bengaluru, Mumbai, New Delhi, SF, NYC, London, Singapore)
  - Kaggle (optional, enabled when KAGGLE_USERNAME & KAGGLE_KEY are set)

Filters out MCQ/quiz-only contests and expired deadlines, never invents dates,
and writes public/hackathons.json + public/radar-meta.json.
"""

import base64
import html as html_lib
import json
import os
import re
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DATA = ROOT / "public" / "hackathons.json"
OUT_META = ROOT / "public" / "radar-meta.json"
UNCONFIRMED_DEADLINE = "Deadline not confirmed"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json, text/markdown, text/html, text/plain, */*",
    "Accept-Language": "en-US,en;q=0.9",
}

SKILL_PATTERNS = {
    "AI / ML": r"\b(ai|ml|machine learning|deep learning|llm|genai|generative ai|nlp|pytorch|tensorflow|rag|agentic|vision|kaggle|transformer|agent)\b",
    "Web / Full-Stack": r"\b(web|react|next\.?js|node\.?js|frontend|backend|full[- ]?stack|typescript|javascript|saas|api)\b",
    "Python": r"\b(python|django|fastapi|flask|pandas|streamlit)\b",
    "Mobile / Android": r"\b(android|kotlin|flutter|ios|mobile|react native)\b",
    "IoT / Hardware": r"\b(iot|hardware|esp32|arduino|robotics|embedded|sensor|drone)\b",
    "Data Science": r"\b(data science|analytics|data|sql|datathon|kaggle|visualization|forecasting)\b",
    "Web3 / Blockchain": r"\b(web3|blockchain|solidity|crypto|ethereum|solana|defi|smart contract|zk)\b",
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
}

INDIAN_CITIES = [
    "Bengaluru", "Bangalore", "Mumbai", "Navi Mumbai", "Thane", "New Delhi", "Delhi",
    "Greater Noida", "Noida", "Gurugram", "Gurgaon", "Faridabad", "Ghaziabad",
    "Hyderabad", "Pune", "Chennai", "Kolkata", "Ahmedabad", "Vadodara", "Surat",
    "Jaipur", "Indore", "Bhopal", "Jabalpur", "Chandigarh", "Kochi", "Coimbatore",
    "Lucknow", "Kanpur", "Vellore", "Pilani", "Roorkee", "Guwahati", "Mysuru",
    "Nagpur", "Visakhapatnam", "Bhubaneswar", "Patna", "Dehradun", "Manipal",
]

SPAM_QUIZ_RE = re.compile(
    r"\b(mcq|multiple choice|quiz competition|only quiz|typing test|spelling bee|"
    r"poetry|essay writing|paid course|bootcamp|webinar only|seminar only|"
    r"workshop only|networking mixer|happy hour|graduation|pitch days?)\b",
    re.IGNORECASE,
)

BUILD_SIGNAL_RE = re.compile(
    r"\b(hack|hackathon|buildathon|datathon|makeathon|codeathon|ideathon|"
    r"appathon|shipathon|ship\s+day|build\s+day|prototype|kaggle|competition|"
    r"challenge|devpost|devfolio|mlh|lablab|starfieldlabs)\b",
    re.IGNORECASE,
)

LUMA_HACK_TITLE_RE = re.compile(
    r"\b(hack|hackathon|buildathon|makeathon|datathon|codeathon|ideathon|"
    r"shipathon|ship\s+day|build\s+day|build\s*:|build\s+a\b|ai\s+jam|code\s+sprint)\b",
    re.IGNORECASE,
)


def fetch_json(
    url: str,
    timeout: int = 14,
    method: str = "GET",
    payload: dict | None = None,
    extra_headers: dict | None = None,
):
    hdrs = {**HEADERS, **(extra_headers or {})}
    data_bytes = None
    if payload is not None:
        data_bytes = json.dumps(payload).encode("utf-8")
        hdrs.setdefault("Content-Type", "application/json")
    req = urllib.request.Request(url, data=data_bytes, headers=hdrs, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8", errors="ignore"))


def fetch_text(url: str, timeout: int = 14, extra_headers: dict | None = None) -> str:
    hdrs = {**HEADERS, **(extra_headers or {})}
    req = urllib.request.Request(url, headers=hdrs)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def clean_text(raw: str | None, max_len: int = 240) -> str:
    if not raw:
        return ""
    unescaped = html_lib.unescape(re.sub(r"<[^>]+>", " ", str(raw)))
    return re.sub(r"\s+", " ", unescaped).strip()[:max_len]


def is_iso_date(val: str | None) -> bool:
    return bool(val and re.fullmatch(r"\d{4}-\d{2}-\d{2}", val))


def parse_date_any(raw: str | None) -> str:
    if not raw:
        return UNCONFIRMED_DEADLINE
    s = re.sub(r"(\d+)(st|nd|rd|th)\b", r"\1", str(raw).strip(), flags=re.I)

    m_iso = re.findall(r"(\d{4}-\d{2}-\d{2})", s)
    if m_iso:
        return m_iso[-1]

    # Handle same-month ranges like "Jan 15 - 17, 2027" or "February 20–22, 2027"
    m_range = re.search(
        r"([A-Z][a-z]{2,8})\s+\d{1,2}\s*[-–—]\s*(\d{1,2}),?\s+(\d{4})",
        s,
    )
    if m_range:
        candidate = f"{m_range.group(1)} {m_range.group(2)} {m_range.group(3)}"
        for fmt in ("%b %d %Y", "%B %d %Y"):
            try:
                return datetime.strptime(candidate, fmt).date().isoformat()
            except ValueError:
                continue

    # Handle standard "Month Day, Year" dates (pick the last/end date)
    dates_found = re.findall(r"([A-Z][a-z]{2,8}\s+\d{1,2},?\s+\d{4})", s)
    if dates_found:
        target = dates_found[-1].replace(",", "")
        for fmt in ("%b %d %Y", "%B %d %Y"):
            try:
                return datetime.strptime(target, fmt).date().isoformat()
            except ValueError:
                continue

    # Handle "Day Month Year"
    dmy = re.findall(r"(\d{1,2}\s+[A-Z][a-z]{2,8}\s+\d{4})", s)
    if dmy:
        for fmt in ("%d %b %Y", "%d %B %Y"):
            try:
                return datetime.strptime(dmy[-1], fmt).date().isoformat()
            except ValueError:
                continue

    return UNCONFIRMED_DEADLINE


def slugify(text: str, max_len: int = 32) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:max_len] or "event"


def infer_skills(blob: str, extra: list[str] | None = None) -> list[str]:
    text = f"{blob} {' '.join(extra or [])}"
    found = [
        name for name, pat in SKILL_PATTERNS.items()
        if re.search(pat, text, re.IGNORECASE)
    ]
    return found[:4] if found else ["Open Innovation"]


def infer_city_and_mode(blob: str, default_mode: str = "online") -> tuple[str, str]:
    lower = blob.lower()
    has_online = bool(re.search(r"\b(online|virtual|remote|worldwide|global|digital)\b", lower))
    has_hybrid = "hybrid" in lower

    for city in INDIAN_CITIES:
        if re.search(rf"\b{re.escape(city)}\b", blob, re.IGNORECASE):
            normalized = CITY_ALIASES.get(city.lower(), city)
            if has_hybrid or has_online:
                return normalized, "hybrid"
            return normalized, "offline"

    if has_hybrid:
        return "Hybrid / Global", "hybrid"
    if has_online or default_mode == "online":
        return "Online / Remote", "online"
    return "In-Person / Check Page", "offline"


def extract_json_ld_objects(page_html: str) -> list:
    objs = []
    for m in re.finditer(
        r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
        page_html,
        re.S | re.I,
    ):
        raw = m.group(1).strip()
        if not raw:
            continue
        try:
            objs.append(json.loads(raw))
        except Exception:
            continue
    return objs


# ==================== 1. DEVPOST ====================
def fetch_devpost() -> list[dict]:
    items = []
    try:
        data = fetch_json(
            "https://devpost.com/api/hackathons?status[]=open&status[]=upcoming&per_page=30"
        )
        for h in data.get("hackathons", []) or []:
            title = clean_text(h.get("title"), 120)
            url = (h.get("url") or "").strip()
            if not title or not url or SPAM_QUIZ_RE.search(title):
                continue

            period = clean_text(h.get("submission_period_dates"), 80)
            deadline = parse_date_any(period)
            prize_raw = clean_text(h.get("prize_amount"), 80)
            themes = [
                clean_text(t.get("name"), 30)
                for t in (h.get("themes") or [])
                if isinstance(t, dict)
            ]
            loc = clean_text((h.get("displayed_location") or {}).get("location"), 60)
            blob = f"{title} {period} {loc} {' '.join(themes)}"
            city, mode = infer_city_and_mode(blob, "online")
            if loc and loc.lower() not in ("online", "worldwide") and city == "Online / Remote":
                city = loc
                mode = "offline" if "online" not in loc.lower() else "hybrid"

            items.append({
                "id": f"devpost-{h.get('id') or slugify(title)}",
                "title": title,
                "platform": "Devpost",
                "organizer": clean_text(h.get("organization_name"), 80) or "Devpost",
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
                "skills": infer_skills(blob, themes),
                "description": (
                    f"Devpost builder hackathon ({period or 'Open'}). "
                    f"Themes: {', '.join(themes[:4]) or 'Open Track'}."
                ),
            })
    except Exception as exc:
        print(f"[Devpost] skip: {exc}")
    print(f"[Devpost] fetched {len(items)}")
    return items


# ==================== 2. DEVFOLIO (POST SEARCH API) ====================
def fetch_devfolio() -> list[dict]:
    items = []
    try:
        data = fetch_json(
            "https://api.devfolio.co/api/search/hackathons",
            method="POST",
            payload={"type": "application_open", "from": 0, "size": 30},
            extra_headers={
                "Origin": "https://devfolio.co",
                "Referer": "https://devfolio.co/",
            },
        )
        hits = (data.get("hits") or {}).get("hits") or []
        for row in hits:
            src = row.get("_source") or {}
            title = clean_text(src.get("name"), 120)
            slug = str(src.get("slug") or "").strip()
            if not title or not slug or SPAM_QUIZ_RE.search(title):
                continue

            url = f"https://{slug}.devfolio.co"
            is_online = bool(src.get("is_online"))
            raw_city = clean_text(src.get("city") or src.get("location"), 60)
            tagline = clean_text(src.get("tagline"), 180)
            themes = [
                clean_text(t.get("name"), 30) if isinstance(t, dict) else clean_text(t, 30)
                for t in (src.get("themes") or [])
            ]
            themes = [t for t in themes if t]

            settings = src.get("settings") if isinstance(src.get("settings"), dict) else {}
            raw_deadline = (
                settings.get("reg_ends_at")
                or settings.get("application_ends_at")
                or src.get("ends_at")
                or ""
            )
            deadline = parse_date_any(raw_deadline)
            prize = "Cash Prizes & Bounties" if src.get("prizes") else "Prizes & Bounties"

            blob = f"{title} {tagline} {' '.join(themes)} {raw_city} {'online' if is_online else ''}"
            city, mode = infer_city_and_mode(blob, "online" if is_online else "offline")
            if raw_city and not is_online and city in ("In-Person / Check Page", "Online / Remote"):
                city = CITY_ALIASES.get(raw_city.lower(), raw_city)

            requires_resume = bool(
                re.search(r"\b(resume|github|shortlist|application|hiring|intern)\b", blob.lower())
            )
            tags = ["free_entry"]
            if requires_resume:
                tags.append("resume_required")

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
                "prize": prize,
                "degrees": ["All Degrees"],
                "years": ["All Years"],
                "teamSize": "1-4 Members",
                "requiresResume": requires_resume,
                "tags": tags,
                "skills": infer_skills(blob, themes),
                "description": (
                    tagline
                    or f"Devfolio builder hackathon ({city}). Themes: {', '.join(themes[:4]) or 'Open Track'}."
                ),
            })
    except Exception as exc:
        print(f"[Devfolio] skip: {exc}")
    print(f"[Devfolio] fetched {len(items)}")
    return items


# ==================== 3. MLH 2027 SEASON (OFFICIAL EVENTS.MD) ====================
def fetch_mlh() -> list[dict]:
    items = []
    season_used = "2027"
    md = ""
    for season in ("2027", "2026"):
        try:
            candidate = fetch_text(f"https://www.mlh.com/seasons/{season}/events.md")
            if len(candidate) > 300:
                md = candidate
                season_used = season
                break
        except Exception:
            continue

    if not md:
        print("[MLH] fetched 0 (events.md unreachable)")
        return items

    seen_urls = set()

    def add_mlh_event(title: str, url: str, context: str):
        title = clean_text(title, 120)
        url = url.strip().rstrip(").,;")
        if not title or not url.startswith("http") or url in seen_urls:
            return
        if "mlh.com/seasons" in url.lower() or "mlh.io/seasons" in url.lower():
            return
        if SPAM_QUIZ_RE.search(title):
            return
        seen_urls.add(url)

        deadline = parse_date_any(context)
        if not is_iso_date(deadline):
            # MLH season markdown sometimes omits the year (e.g. "Jan 15 - 17")
            m_noyear = re.search(
                r"\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}(?:\s*[-–—]\s*(?:[A-Za-z]+\s+)?\d{1,2})?",
                context,
                re.I,
            )
            if m_noyear:
                deadline = parse_date_any(f"{m_noyear.group(0)}, {season_used}")

        loc_m = re.search(r"(?:Location|City|Where)\s*:\s*([^\n|]+)", context, re.I)
        fmt_m = re.search(r"(?:Format|Mode|Type)\s*:\s*([^\n|]+)", context, re.I)
        loc_txt = clean_text(loc_m.group(1), 70) if loc_m else ""
        fmt_txt = clean_text(fmt_m.group(1), 40) if fmt_m else ""
        blob = f"{title} {loc_txt} {fmt_txt} {context[:220]}"

        city, mode = infer_city_and_mode(blob, "offline")
        if re.search(r"\b(digital|online|virtual|everywhere)\b", f"{loc_txt} {fmt_txt}", re.I):
            mode = "online"
            city = "Online / Remote"
        elif "hybrid" in fmt_txt.lower():
            mode = "hybrid"
            if loc_txt:
                city = loc_txt
        elif loc_txt and city == "In-Person / Check Page":
            city = loc_txt

        items.append({
            "id": f"mlh-{season_used}-{slugify(title)}",
            "title": title,
            "platform": "MLH",
            "organizer": f"Major League Hacking ({season_used} Season)",
            "url": url,
            "mode": mode,
            "city": city,
            "deadline": deadline,
            "deadlineConfirmed": is_iso_date(deadline),
            "prize": "MLH Swag & Track Prizes",
            "degrees": ["All Degrees"],
            "years": ["All Years"],
            "teamSize": "1-4 Members",
            "requiresResume": False,
            "tags": ["free_entry", "beginner"],
            "skills": infer_skills(blob),
            "description": f"Official MLH {season_used} student hackathon ({loc_txt or city}). Free student entry.",
        })

    # Strategy A: Section blocks starting with ## or ###
    blocks = re.split(r"(?m)^#{2,4}\s+", md)
    for block in blocks[1:]:
        lines = [ln.strip() for ln in block.splitlines() if ln.strip()]
        if not lines:
            continue
        header = lines[0]
        rest = "\n".join(lines[1:])
        m_link = re.search(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", header)
        if m_link:
            add_mlh_event(m_link.group(1), m_link.group(2), rest)
            continue
        m_url = re.search(r"(https?://[^\s)\]>]+)", rest)
        if m_url and not header.lower().startswith(("upcoming", "past", "season", "footer")):
            add_mlh_event(header, m_url.group(1), rest)

    # Strategy B: Bullet or table rows with markdown links [Title](https://...)
    if not items:
        for ln in md.splitlines():
            m_link = re.search(r"\[([^\]]{3,100})\]\((https?://[^)\s]+)\)", ln)
            if m_link:
                add_mlh_event(m_link.group(1), m_link.group(2), ln)

    if not items:
        preview = [ln for ln in md.splitlines() if ln.strip()][:12]
        print(f"[MLH {season_used}] fetched 0. events.md preview:")
        for ln in preview:
            print("  ", ln[:120])
    else:
        print(f"[MLH {season_used}] fetched {len(items)}")
    return items


# ==================== 4. LABLAB.AI / STARFIELD LABS ====================
def fetch_lablab() -> list[dict]:
    items = []
    try:
        page_html = fetch_text("https://lablab.ai/event")
        seen_urls = set()

        for obj in extract_json_ld_objects(page_html):
            def walk_ld(node):
                if isinstance(node, dict):
                    t = str(node.get("@type") or "").lower()
                    # Handle CollectionPage -> mainEntity -> ItemList -> ListItem
                    if t == "listitem" and node.get("name") and node.get("url"):
                        title = clean_text(node.get("name"), 120)
                        raw_url = str(node.get("url")).strip()
                        if raw_url.startswith("/"):
                            raw_url = f"https://starfieldlabs.ai{raw_url}"
                        if title and raw_url not in seen_urls and not SPAM_QUIZ_RE.search(title):
                            seen_urls.add(raw_url)
                            slug = raw_url.rstrip("/").split("/")[-1]
                            items.append({
                                "id": f"lablab-{slugify(slug or title)}",
                                "title": title,
                                "platform": "lablab.ai",
                                "organizer": "lablab.ai / Starfield Labs",
                                "url": raw_url,
                                "mode": "online",
                                "city": "Online / Remote",
                                "deadline": UNCONFIRMED_DEADLINE,
                                "deadlineConfirmed": False,
                                "prize": "AI Hackathon Cash & API Credits",
                                "degrees": ["All Degrees"],
                                "years": ["All Years"],
                                "teamSize": "1-6 Members",
                                "requiresResume": False,
                                "tags": ["free_entry"],
                                "skills": infer_skills(f"AI LLM {title}"),
                                "description": "Global online AI & LLM builder hackathon from lablab.ai / Starfield Labs.",
                            })
                    elif "event" in t and node.get("name") and node.get("url"):
                        title = clean_text(node.get("name"), 120)
                        raw_url = str(node.get("url")).strip()
                        if title and raw_url not in seen_urls and not SPAM_QUIZ_RE.search(title):
                            seen_urls.add(raw_url)
                            deadline = parse_date_any(node.get("endDate") or node.get("startDate"))
                            desc = clean_text(node.get("description"), 200)
                            slug = raw_url.rstrip("/").split("/")[-1]
                            items.append({
                                "id": f"lablab-{slugify(slug or title)}",
                                "title": title,
                                "platform": "lablab.ai",
                                "organizer": "lablab.ai / Starfield Labs",
                                "url": raw_url,
                                "mode": "online",
                                "city": "Online / Remote",
                                "deadline": deadline,
                                "deadlineConfirmed": is_iso_date(deadline),
                                "prize": "AI Hackathon Cash & API Credits",
                                "degrees": ["All Degrees"],
                                "years": ["All Years"],
                                "teamSize": "1-6 Members",
                                "requiresResume": False,
                                "tags": ["free_entry"],
                                "skills": infer_skills(f"AI LLM {title} {desc}"),
                                "description": desc or "Global online AI & LLM builder hackathon.",
                            })
                    for v in node.values():
                        walk_ld(v)
                elif isinstance(node, list):
                    for v in node:
                        walk_ld(v)

            walk_ld(obj)
    except Exception as exc:
        print(f"[lablab.ai] skip: {exc}")
    print(f"[lablab.ai] fetched {len(items)}")
    return items


# ==================== 5. LUMA (DIRECT DISCOVER JSON API) ====================
def fetch_luma() -> list[dict]:
    items = []
    discovery_slugs = [
        ("bengaluru", "Bengaluru"),
        ("mumbai", "Mumbai"),
        ("new-delhi", "New Delhi"),
        ("sf", "San Francisco"),
        ("nyc", "New York"),
        ("london", "London"),
        ("singapore", "Singapore"),
    ]
    seen_urls = set()

    for slug, fallback_city in discovery_slugs:
        try:
            data = fetch_json(
                f"https://api.lu.ma/discover/get-paginated-events?slug={slug}&pagination_limit=50"
            )
            entries = data.get("entries") or []
            for entry in entries:
                if not isinstance(entry, dict):
                    continue
                ev = entry.get("event") if isinstance(entry.get("event"), dict) else entry
                title = clean_text(ev.get("name"), 120)
                if not title or SPAM_QUIZ_RE.search(title):
                    continue
                if not LUMA_HACK_TITLE_RE.search(title):
                    continue

                raw_url = str(ev.get("url") or entry.get("url") or "").strip()
                if not raw_url:
                    continue
                full_url = (
                    raw_url
                    if raw_url.startswith("http")
                    else f"https://lu.ma/{raw_url.lstrip('/')}"
                )
                if full_url in seen_urls:
                    continue
                seen_urls.add(full_url)

                deadline = parse_date_any(
                    ev.get("end_at") or ev.get("start_at") or entry.get("start_at")
                )
                geo = ev.get("geo_address_info") if isinstance(ev.get("geo_address_info"), dict) else {}
                city_str = clean_text(geo.get("city") or geo.get("city_state") or fallback_city, 50)
                is_online = ev.get("location_type") == "online"
                mode = "online" if is_online else "offline"
                city = (
                    "Online / Remote"
                    if is_online
                    else CITY_ALIASES.get(city_str.lower(), city_str)
                )

                hosts = entry.get("hosts") or []
                organizer = (
                    clean_text(hosts[0].get("name"), 70)
                    if hosts and isinstance(hosts[0], dict) and hosts[0].get("name")
                    else "Luma Builder Community"
                )

                items.append({
                    "id": f"luma-{slugify(raw_url.split('/')[-1] or title)}",
                    "title": title,
                    "platform": "Luma",
                    "organizer": organizer,
                    "url": full_url,
                    "mode": mode,
                    "city": city,
                    "deadline": deadline,
                    "deadlineConfirmed": is_iso_date(deadline),
                    "prize": "Builder Prizes & Swag",
                    "degrees": ["All Degrees"],
                    "years": ["All Years"],
                    "teamSize": "1-4 Members",
                    "requiresResume": False,
                    "tags": ["free_entry", "no_ppt"],
                    "skills": infer_skills(f"{title} {city} {slug}"),
                    "description": f"Builder hackathon hosted by {organizer} on Luma ({city}).",
                })
        except urllib.error.HTTPError as exc:
            if exc.code not in (400, 404):
                print(f"[Luma:{slug}] skip: HTTP {exc.code}")
        except Exception as exc:
            print(f"[Luma:{slug}] skip: {exc}")

    print(f"[Luma] fetched {len(items)}")
    return items


def load_local_env():
    env_file = ROOT / ".env.local"
    if not env_file.exists():
        return
    for raw_line in env_file.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


# ==================== 6. KAGGLE (API TOKEN OR LEGACY CREDENTIALS) ====================
def fetch_kaggle() -> list[dict]:
    items = []
    load_local_env()
    api_token = os.environ.get("KAGGLE_API_TOKEN", "").strip()
    username = os.environ.get("KAGGLE_USERNAME", "").strip()
    key = os.environ.get("KAGGLE_KEY", "").strip()

    if api_token:
        auth_header = f"Bearer {api_token}"
    elif username and key:
        b64 = base64.b64encode(f"{username}:{key}".encode("utf-8")).decode("ascii")
        auth_header = f"Basic {b64}"
    else:
        print("[Kaggle] skipped (set KAGGLE_API_TOKEN or KAGGLE_USERNAME+KAGGLE_KEY)")
        return items

    try:
        data = fetch_json(
            "https://www.kaggle.com/api/v1/competitions/list?sortBy=latestDeadline&page=1",
            extra_headers={"Authorization": auth_header},
        )
        rows = data if isinstance(data, list) else (data.get("competitions") or [])
        for c in rows[:25]:
            if not isinstance(c, dict):
                continue
            title = clean_text(c.get("title"), 120)
            ref = str(c.get("url") or c.get("ref") or "").strip()
            if not title or not ref:
                continue
            category = str(c.get("category") or "").lower()
            if category in ("getting started", "playground"):
                continue

            url = (
                ref
                if ref.startswith("http")
                else f"https://www.kaggle.com/competitions/{ref.lstrip('/')}"
            )
            deadline = parse_date_any(c.get("deadline"))
            reward = clean_text(c.get("reward"), 60) or "Kaggle Medals & Prizes"
            desc = clean_text(c.get("description"), 200)
            org = clean_text(c.get("organizationName"), 80) or "Kaggle"
            max_team = c.get("maxTeamSize")
            team_size = (
                f"1-{max_team} Members"
                if isinstance(max_team, int) and max_team > 1
                else "1-5 Members"
            )

            items.append({
                "id": f"kaggle-{slugify(url.rstrip('/').split('/')[-1] or title)}",
                "title": title,
                "platform": "Kaggle",
                "organizer": org,
                "url": url,
                "mode": "online",
                "city": "Online / Remote",
                "deadline": deadline,
                "deadlineConfirmed": is_iso_date(deadline),
                "prize": reward,
                "degrees": ["All Degrees"],
                "years": ["All Years"],
                "teamSize": team_size,
                "requiresResume": False,
                "tags": ["free_entry", "no_ppt"],
                "skills": infer_skills(f"AI ML Data Science Python {title} {desc}"),
                "description": desc or f"Active Kaggle ML & Data Science competition hosted by {org}.",
            })
    except Exception as exc:
        print(f"[Kaggle] skip: {exc}")
    print(f"[Kaggle] fetched {len(items)}")
    return items



def main():
    today_iso = datetime.now(timezone.utc).date().isoformat()
    raw_all = (
        fetch_devpost()
        + fetch_devfolio()
        + fetch_mlh()
        + fetch_lablab()
        + fetch_luma()
        + fetch_kaggle()
    )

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
