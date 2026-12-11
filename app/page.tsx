"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Radar,
  FileCheck2,
  Terminal,
  GraduationCap,
  ArrowRight,
  ShieldCheck,
  Clock,
  CheckCircle2,
} from "lucide-react";

interface HackathonSummary {
  id: string;
  title: string;
  deadline: string;
  city: string;
  platform?: string;
}

export default function DashboardHome() {
  const [trackedEvents, setTrackedEvents] = useState<
    (HackathonSummary & { stage: string })[]
  >([]);
  const [vaultCount, setVaultCount] = useState(0);

  useEffect(() => {
    async function loadDashboard() {
      try {
        const rawVault = localStorage.getItem("proofos_resume_vault");
        if (rawVault) {
          const parsed = JSON.parse(rawVault);
          setVaultCount(Array.isArray(parsed) ? parsed.length : 0);
        } else if (localStorage.getItem("proofos_latest_resume")) {
          setVaultCount(1);
        }

        const stored = localStorage.getItem("proofos_saved_hackathons");
        if (!stored) return;
        const map: Record<string, string> = JSON.parse(stored);
        if (Object.keys(map).length === 0) return;

        const customRaw = localStorage.getItem("proofos_custom_hackathons");
        const customList: HackathonSummary[] = customRaw ? JSON.parse(customRaw) : [];

        const res = await fetch("/hackathons.json");
        const liveList: HackathonSummary[] = res.ok ? await res.json() : [];

        const combined = [...customList, ...liveList];
        const matched = combined
          .filter((ev) => map[ev.id])
          .map((ev) => ({ ...ev, stage: map[ev.id] }));
        setTrackedEvents(matched);
      } catch (err) {
        console.error("Dashboard load error:", err);
      }
    }
    loadDashboard();
  }, []);

  return (
    <main className="max-w-6xl mx-auto px-4 py-12">
      <section className="max-w-3xl mb-12">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/30 text-violet-300 text-xs font-medium mb-4">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          Zero Login • Local-First Browser Storage • Built for Student Builders
        </div>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
          One workspace to find hackathons,{" "}
          <span className="bg-gradient-to-r from-violet-400 to-emerald-400 bg-clip-text text-transparent">
            prove your work, and win.
          </span>
        </h1>
        <p className="text-zinc-400 text-base sm:text-lg mt-4">
          Stop juggling six tabs. Discover live quality-filtered hackathons, tailor
          anti-slop ATS resumes for any event, defend your GitHub repos, and track campus life.
        </p>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
        <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wider text-zinc-400">Tracked Hackathons</p>
          <p className="text-3xl font-black text-emerald-400 mt-1">{trackedEvents.length}</p>
          <Link href="/radar" className="text-xs text-violet-300 hover:underline mt-2 inline-block">
            Browse Live Radar →
          </Link>
        </div>

        <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wider text-zinc-400">Browser Resume Vault</p>
          <p className="text-lg font-bold text-white mt-2 flex items-center gap-2">
            <CheckCircle2
              className={`w-5 h-5 ${vaultCount > 0 ? "text-emerald-400" : "text-zinc-600"}`}
            />
            {vaultCount > 0
              ? `${vaultCount} Saved ATS Version${vaultCount > 1 ? "s" : ""}`
              : "No Saved Resume Yet"}
          </p>
          <Link href="/resume" className="text-xs text-violet-300 hover:underline mt-2 inline-block">
            Open Resume Studio →
          </Link>
        </div>

        <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wider text-zinc-400">Next Modules (M3)</p>
          <p className="text-lg font-bold text-white mt-2">Repo Griller + Campus Kit</p>
          <p className="text-xs text-zinc-400 mt-1">
            60-sec GitHub defense &amp; safe-skip calculator
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-10">
        <Link
          href="/radar"
          className="group bg-zinc-900/75 border border-zinc-800 hover:border-emerald-400/50 rounded-2xl p-6 transition"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="p-2.5 rounded-xl bg-emerald-400/15 text-emerald-300">
              <Radar className="w-5 h-5" />
            </span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-semibold">
              Live Feed
            </span>
          </div>
          <h2 className="text-xl font-bold text-white group-hover:text-emerald-300 transition">
            Smart Hackathon Radar
          </h2>
          <p className="text-sm text-zinc-400 mt-1.5">
            Filter live events by city, degree, study year, resume screening, and skill match.
            Includes War Room notes, `.ics` calendar export, and 1-click resume tailoring.
          </p>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 mt-4">
            Open Radar <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>

        <Link
          href="/resume"
          className="group bg-zinc-900/75 border border-zinc-800 hover:border-violet-400/50 rounded-2xl p-6 transition"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="p-2.5 rounded-xl bg-violet-500/15 text-violet-300">
              <FileCheck2 className="w-5 h-5" />
            </span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-semibold">
              Live
            </span>
          </div>
          <h2 className="text-xl font-bold text-white group-hover:text-violet-300 transition">
            Anti-Slop Resume Studio
          </h2>
          <p className="text-sm text-zinc-400 mt-1.5">
            Upload PDF/photos, roast clichés, tailor resumes for specific hackathons or JDs,
            download scorecards, and save multiple versions locally.
          </p>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 mt-4">
            Open Resume Studio <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>

        <Link
          href="/prep"
          className="group bg-zinc-900/50 border border-zinc-800/80 hover:border-zinc-700 rounded-2xl p-6 transition"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="p-2.5 rounded-xl bg-zinc-800 text-zinc-300">
              <Terminal className="w-5 h-5" />
            </span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-zinc-800 text-zinc-400 font-semibold">
              Milestone 3
            </span>
          </div>
          <h2 className="text-xl font-bold text-zinc-200">Prep Hub &amp; Repo Griller</h2>
          <p className="text-sm text-zinc-400 mt-1.5">
            60-second GitHub project cross-examination, AI Hackathon Judge Simulator,
            and structured DSA/Core CS sheets.
          </p>
        </Link>

        <Link
          href="/campus"
          className="group bg-zinc-900/50 border border-zinc-800/80 hover:border-zinc-700 rounded-2xl p-6 transition"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="p-2.5 rounded-xl bg-zinc-800 text-zinc-300">
              <GraduationCap className="w-5 h-5" />
            </span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-zinc-800 text-zinc-400 font-semibold">
              Milestone 3
            </span>
          </div>
          <h2 className="text-xl font-bold text-zinc-200">Campus Survival Kit</h2>
          <p className="text-sm text-zinc-400 mt-1.5">
            Attendance safe-skip calculator, SGPA/CGPA predictor, exam collision alerts,
            and the Student Freebies Vault.
          </p>
        </Link>
      </section>

      {trackedEvents.length > 0 && (
        <section className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-6">
          <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-400" />
            Your Tracked Deadlines
          </h2>
          <div className="space-y-2.5">
            {trackedEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm"
              >
                <div>
                  <p className="font-semibold text-zinc-100">{ev.title}</p>
                  <p className="text-xs text-zinc-400">
                    {ev.platform ? `${ev.platform} • ` : ""}
                    {ev.city} • Deadline: {ev.deadline}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg text-xs font-semibold capitalize bg-violet-500/20 text-violet-200 border border-violet-500/30">
                  {ev.stage}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
