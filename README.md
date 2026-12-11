# ProofOS — Student Builder OS

> **One zero-login, local-first workspace to find live hackathons, eliminate AI resume slop, defend your GitHub projects, and survive the semester.**

![Next.js](https://img.shields.io/badge/Next.js-16_App_Router-000000?style=flat-square&logo=nextdotjs)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4_Turbopack-38BDF8?style=flat-square&logo=tailwindcss)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript)
![NVIDIA NIM](https://img.shields.io/badge/AI-NVIDIA_NIM-76B900?style=flat-square&logo=nvidia)
![Privacy](https://img.shields.io/badge/Storage-Local--First-10B981?style=flat-square)

**Live Demo:** _Coming soon (deploying on Vercel)_

---

## Why ProofOS?

Students juggle six different tabs to track hackathons, rewrite generic resumes, prep for technical cross-examinations, and calculate attendance or SGPA—usually behind paywalls or mandatory sign-ups. **ProofOS** bundles all four workflows into a fast, installable PWA with **zero accounts, zero database lock-in, and full browser-side ownership**.

---

## Core Modules

### 1. Smart Hackathon Radar (`/radar`)
* **Automated Live Feed:** Pulls active hackathons from Unstop, Devpost, and Devfolio via a Python scraper (`scripts/fetch_hackathons.py`) refreshed every 12 hours through GitHub Actions.
* **Requirement Filtering:** Filter by city, mode (`online` / `offline` / `hybrid`), eligible degree, study year, platform, and quality tags (`Free Entry`, `Resume Screening`, `No PPT Round`, `Hiring / PPI`).
* **Auto Skill-Match %:** Compares hackathon tracks against the tech stack in your saved resume.
* **Hackathon War Room & `.ics` Export:** Per-event scratchpad for team roles, pitch notes, repo links, submission checklists, custom campus event creation, and one-click `.ics` calendar reminders.
* **1-Click Resume Bridge:** Send any hackathon's requirements directly into Resume Studio to tailor your resume for that exact event.

### 2. Anti-Slop Resume Studio (`/resume`)
* **PDF & Photo OCR Input:** Upload existing resumes or paste raw text directly.
* **AI-Slop Scorer & Recruiter Roast:** Flags generic buzzwords locally, then runs an NVIDIA NIM critique and structured ATS rewrite.
* **Hackathon & JD Tailoring:** Re-ranks projects and keywords against a target job description or selected hackathon.
* **Multi-Version Browser Vault:** Save, switch, and compare tailored resume versions locally with a `[ADD METRIC]` quality gate, Before/After PNG scorecard export, and clean vector ATS PDF printing.

### 3. Prep Hub & GitHub-to-Griller (`/prep`)
* **Live Repo Inspection:** Paste any public GitHub repository URL to inspect its real root files, languages, and `README.md`.
* **60-Second Defense Drills:** Practice under a countdown timer in either **Senior Engineer Interviewer** or **Hackathon Judge Simulator** mode with brutally honest AI grading and model answers.
* **Anti-Bloat Prep Checklists:** High-ROI trackers for 12 core DSA patterns, Core CS/Linux fundamentals, and a 24-hour hackathon execution playbook.

### 4. Campus Survival Kit (`/campus`)
* **Attendance Safe-Skip Calculator:** Calculates exact consecutive classes you can safely skip—or must attend to recover—for any custom target percentage.
* **SGPA & CGPA Predictor:** Instant 10-point semester SGPA and cumulative CGPA forecasting.
* **Exam–Hackathon Collision Detector:** Cross-checks logged exam/quiz dates against tracked `/radar` hackathons and flags clashes within ±3 days.
* **Student Freebies Vault:** Curated student developer perks (GitHub Student Pack, JetBrains, Azure, NVIDIA NIM, Figma, Notion, Vercel) with a local claimed tracker.

---

## Privacy & Security Architecture

* **Local-First & Portable:** All resumes, war-room notes, checklists, and academic logs live in `localStorage`. Export or restore your entire workspace as a single `.json` file (capped at 1 MB) from the Home Dashboard, or erase everything in one click using **Wipe Local Data** in the footer on shared lab computers.
* **PII Scrubbing:** Email addresses and phone numbers are stripped before sending resume text to AI endpoints.
* **Server-Side Secrets & Guardrails:** `NVIDIA_API_KEY` stays strictly on server routes protected by IP rate limiting (`lib/api-guard.ts`), `AbortController` 20-second timeouts, `maxDuration = 60`, URL scheme sanitization (`http/https` only), and HTTP security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`).

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 16 (App Router, Turbopack), React, TypeScript |
| **Styling & UI** | Tailwind CSS 4 (`@tailwindcss/turbopack`), Lucide Icons |
| **AI Inference** | NVIDIA NIM (`nemotron-3-ultra-550b-a55b` with `qwen3-next-80b-a3b-instruct` fallback) |
| **Data & Automation** | Python 3 scraper (`scripts/fetch_hackathons.py`) + GitHub Actions (12h cron) |
| **Storage & PWA** | Browser `localStorage` JSON Vault + Web App Manifest (`app/manifest.ts`) |

---

## Local Setup

### 1. Clone and install dependencies
```bash
git clone [https://github.com/akhleshprajapati/proofos.git](https://github.com/akhleshprajapati/proofos.git)
cd proofos
npm install
```

### 2. Configure environment variables
Create a `.env.local` file in the project root with your free API key from [build.nvidia.com](https://build.nvidia.com):
```env
NVIDIA_API_KEY=nvapi-your-key-here
# Optional: raises GitHub API rate limit in /prep from 60/hr to 5,000/hr
GITHUB_TOKEN=ghp_your_readonly_token_here
```

### 3. Refresh live hackathon data (optional)
```bash
python3 scripts/fetch_hackathons.py
```

### 4. Start the development server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Project Structure

```text
proofos/
├── app/
│   ├── api/
│   │   ├── roast/route.ts        # AI resume roast endpoint
│   │   ├── fix-resume/route.ts   # Structured ATS rewrite & tailoring
│   │   └── grill/route.ts        # GitHub repo fetcher & 60s defense grader
│   ├── radar/page.tsx            # Smart Hackathon Radar + War Room
│   ├── resume/page.tsx           # Anti-Slop Resume Studio + Vault
│   ├── prep/page.tsx             # GitHub-to-Griller + Prep Sheets
│   ├── campus/page.tsx           # Attendance, SGPA, Collisions & Perks
│   ├── manifest.ts               # PWA manifest
│   └── page.tsx                  # Dashboard + JSON Backup/Restore
├── components/                   # Navbar & Privacy Footer
├── lib/                          # Guardrails, resume, radar, prep & campus helpers
├── scripts/fetch_hackathons.py   # Live hackathon aggregator
└── public/hackathons.json        # Auto-synced hackathon feed
```

---

## Built By

**Akhlesh Prajapati** — [@akhleshprajapati](https://github.com/akhleshprajapati)
