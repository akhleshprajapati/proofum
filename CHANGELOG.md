# Changelog

All notable updates to **ProofOS** are documented here.

## v1.4 — Sprint 5 (2026-12-12)
- **Repo Studio (`/prep`):** Display uninspected source files in the Inspection Receipt (clickable for 1-click file deep dive) and added a **5-Slide Pitch Outline** export.
- **Resume Studio (`/resume`):** Added a live **Pre-Export ATS Sanity Check** (5 checks) and explicit summary of removed buzzwords.
- **Dashboard (`/`):** Added a local-first **Weekly Builder Checklist** (`proofos_weekly_mission`, auto-resetting every ISO week) and linked the public **Changelog**.

## v1.3 — Sprint 4 (2026-12-12)
- **Resume Studio (`/resume`):** Renamed heuristic to **Resume Fluff Indicator** with disclaimer, added collapsible **Before vs. After Rewrite** diff, inline AI privacy notice, and print guard for unresolved `[ADD METRIC]` placeholders.
- **Campus Kit (`/campus`):** Clarified **Deadline Collision Alerts** and added `costModel`, eligibility, renewal terms, and `lastVerified` dates to all Student Perks.

## v1.2 — Sprint 3 (2026-12-12)
- **Prep Hub & Repo Studio (`/prep`):** Added **Repository Inspection Receipt** (inspected files, manifests, README status, total files), `Source:` grounding badges, short category pills, always-visible Voice Defense button with Firefox notice, **Copy Case Study (.md)**, and 1-click **Send to Resume Studio** bridge.

## v1.1 — Sprint 2 (2026-12-12)
- **Hackathon Scraper (`scripts/fetch_hackathons.py`):** Stopped inventing `+21 day` deadlines, removed Devfolio's forced `"All Years"` and `starts_at` deadline fallback, filtered non-hackathon exam entries, and cleaned venue noise from city extraction.
- **Hackathon Radar (`/radar`):** Implemented 3-state eligibility filtering (`Confirmed Fit`, `Verify Eligibility`, `Not Eligible`), separate feed error state with Retry, local **Student Fit Profile**, unconfirmed deadline guards, and 1-click **Report** GitHub Issue links.

## v1.0 — Sprint 1 (2026-12-12)
- Added **MIT License**, updated `README.md` with live production link and accurate module structure, and redesigned `/` with a goal-first hero, labeled **Sample Preview**, and **Quick Start** workspace bar.
