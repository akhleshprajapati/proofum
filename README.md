# ProofOS

**Stop collecting certificates. Start building proof.**

ProofOS is a free, zero-login, local-first student builder workspace built with Next.js (App Router), TypeScript, Tailwind CSS, and NVIDIA NIM. Every workspace record stays in your browser (`localStorage`) with 1-click JSON export and instant wipe.

- **Live App:** https://proofos-xi.vercel.app/
- **License:** [All Rights Reserved](./LICENSE)

---

## Core Modules

1. **Smart Hackathon Radar (`/radar`)**
   Filter student hackathons by city, degree, study year, and format, track applications in a local War Room, and export `.ics` calendar reminders.
2. **Anti-Slop Resume Studio (`/resume`)**
   In-browser PDF & image OCR extraction, Resume Fluff Indicator, role/hackathon tailoring with honest metric placeholders, local version vault, and ATS-clean single-column PDF export.
3. **Prep Hub & Repo Studio (`/prep`)**
   - **Repo Explorer & Deep Dive:** Paste any public GitHub URL for a plain-English overview, stack breakdown, data flow, and on-demand file explanations.
   - **60s Project Defense Griller:** Practices Senior Interviewer or Hackathon Judge Q&A across 3 difficulty levels (`Fresher`, `SDE-1`, `Brutal Senior`), 4-axis rubric scoring, browser Voice-Defense mode (Chrome/Edge/Brave), and downloadable PNG Proof Cards.
   - **Customizable Prep Sheets:** Toggle built-in tracks (`24-Hr Hackathon`, `DSA Patterns`, `Core CS & Linux`) or generate custom study checklists for any topic.
4. **Campus Survival Kit (`/campus`)**
   Safe-skip attendance calculator, credit-weighted SGPA/CGPA planner, exam/deadline clash alerts, and student developer perks.

---

## Privacy & Data Boundaries

- **Local-First Storage:** Saved hackathons, resume drafts, prep checklists, rubrics, and attendance logs stay in your browser (`proofos_*` keys in `localStorage`).
- **Opt-In AI Actions:** Only explicit AI actions send submitted text to NVIDIA NIM (with server-side email/phone scrubbing, origin checks, and payload limits) and public repo URLs to the GitHub REST API.

---

## Local Setup

### 1. Clone and install dependencies
```bash
git clone https://github.com/akhleshprajapati/proofos.git
cd proofos
npm install
```

### 2. Configure environment variables
Create a `.env.local` file in the project root with your API key from [build.nvidia.com](https://build.nvidia.com):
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
│   │   ├── roast/route.ts          # AI resume critique endpoint
│   │   ├── fix-resume/route.ts     # Structured rewrite & role tailoring
│   │   ├── grill/route.ts          # 60s project defense & 4-axis rubric grader
│   │   ├── repo-explain/route.ts   # GitHub repo overview & file deep-dive
│   │   └── prep-sheet/route.ts     # Custom topic checklist generator
│   ├── radar/page.tsx              # Smart Hackathon Radar + War Room
│   ├── resume/page.tsx             # Anti-Slop Resume Studio + Vault
│   ├── prep/page.tsx               # Repo Explorer, Defense Griller & Prep Sheets
│   ├── campus/page.tsx             # Attendance, SGPA, Alerts & Perks
│   ├── manifest.ts                 # PWA manifest
│   └── page.tsx                    # Goal-first Dashboard + JSON Backup/Restore
├── components/                     # Navbar & Privacy Footer
├── lib/                            # Guardrails, GitHub reader, Proof Card, helpers
├── scripts/fetch_hackathons.py     # Automated hackathon aggregator
├── public/hackathons.json          # Auto-synced hackathon feed
└── LICENSE                         # All Rights Reserved
```

---

## Built By

**Akhlesh Prajapati** — [@akhleshprajapati](https://github.com/akhleshprajapati)
