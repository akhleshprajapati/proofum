import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, History } from "lucide-react";

const RELEASES = [
  {
    version: "v1.4",
    date: "2026-12-12",
    title: "Pre-Export ATS Check, Pitch Outline & Weekly Builder Checklist",
    items: [
      "Repo Studio (/prep): Shows unsampled source files in the Inspection Receipt (clickable to deep-dive) and exports a 5-Slide Pitch Outline.",
      "Resume Studio (/resume): Live 5-point Pre-Export ATS Sanity Check plus a clear summary of buzzwords removed.",
      "Dashboard (/): Local-first Weekly Builder Checklist (auto-resets every Monday, included in JSON backups) and public Changelog page.",
    ],
  },
  {
    version: "v1.3",
    date: "2026-12-12",
    title: "Resume Honesty Diff & Verified Campus Perks",
    items: [
      "Resume Studio (/resume): Renamed to Resume Fluff Indicator with heuristic disclaimer, collapsible Before vs. After diff, and unresolved [ADD METRIC] print confirmation.",
      "Campus Survival Kit (/campus): Clarified Deadline Collision Alerts and added cost models, region/age eligibility, renewal terms, and verification dates to Freebies Vault.",
    ],
  },
  {
    version: "v1.2",
    date: "2026-12-12",
    title: "Connected Repo-to-Resume Proof Pipeline",
    items: [
      "Prep Hub (/prep): Added Repository Inspection Receipts, per-question Source grounding tags, clean single-word category pills, and always-visible Voice Defense button with Firefox browser notice.",
      "Added 1-click Send to Resume Studio bridge and Copy Case Study (.md) export.",
    ],
  },
  {
    version: "v1.1",
    date: "2026-12-12",
    title: "Hackathon Radar Reliability & Student Fit Profile",
    items: [
      "Hardened hackathon scraper: eliminated invented +21 day deadlines, fixed Devfolio year/deadline parsing, removed non-hackathon exam entries, and cleaned venue noise from city names.",
      "Added 3-state eligibility filtering (Confirmed Fit / Verify Eligibility / Not Eligible), Retry error state, local Student Fit Profile, and 1-click Report Listing links.",
    ],
  },
  {
    version: "v1.0",
    date: "2026-12-12",
    title: "Credibility & Goal-First Homepage",
    items: [
      "Updated README with live production link, and redesigned the homepage around 4 clickable student goals, a labeled Sample Preview, and a first-time Quick Start bar.",
    ],
  },
];

export const metadata: Metadata = {
  title: "Changelog — Proofum",
  description:
    "Product updates, security hardening milestones, and new student tools shipped in Proofum.",
  alternates: {
    canonical: "/changelog",
  },
};

export default function ChangelogPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Dashboard
        </Link>
        <div className="flex items-center gap-2.5">
          <span className="h-10 w-10 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center">
            <History className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]">
              Proofum Changelog
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              Transparent record of fixes, accuracy upgrades, and local-first improvements.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {RELEASES.map((rel) => (
          <article
            key={rel.version}
            className="rounded-2xl bg-white border border-[#DBEAFE] p-5 sm:p-6 shadow-2xs space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full font-mono text-xs font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
                  {rel.version}
                </span>
                <h2 className="text-base font-bold text-[#0F172A]">{rel.title}</h2>
              </div>
              <span className="font-mono text-xs text-slate-500">{rel.date}</span>
            </div>

            <ul className="space-y-2 text-xs sm:text-sm text-slate-600">
              {rel.items.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </main>
  );
}
