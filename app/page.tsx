"use client";

import { useEffect, useRef, useState } from "react";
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
  Download,
  Upload,
} from "lucide-react";
import {
  type AttendanceSubject,
  calculateAttendanceStats,
  exportWorkspaceBackup,
  importWorkspaceBackup,
} from "@/lib/campus-helpers";
import { PREP_TRACKS } from "@/lib/prep-sheets";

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
  const [prepPercent, setPrepPercent] = useState(0);
  const [attendanceAlerts, setAttendanceAlerts] = useState(0);
  const [backupMessage, setBackupMessage] = useState("");
  const importRef = useRef<HTMLInputElement>(null);

  async function loadDashboard() {
    try {
      // 1. Resume Vault
      const rawVault = localStorage.getItem("proofos_resume_vault");
      if (rawVault) {
        const parsed = JSON.parse(rawVault);
        setVaultCount(Array.isArray(parsed) ? parsed.length : 0);
      } else if (localStorage.getItem("proofos_latest_resume")) {
        setVaultCount(1);
      } else {
        setVaultCount(0);
      }

      // 2. Prep Sheet Progress
      const totalPrep = PREP_TRACKS.reduce((acc, t) => acc + t.items.length, 0);
      const prepRaw = localStorage.getItem("proofos_prep_progress");
      if (prepRaw && totalPrep > 0) {
        const done = Object.values(JSON.parse(prepRaw) as Record<string, boolean>).filter(Boolean).length;
        setPrepPercent(Math.round((done / totalPrep) * 100));
      } else {
        setPrepPercent(0);
      }

      // 3. Attendance Risk Count
      const attRaw = localStorage.getItem("proofos_campus_attendance");
      if (attRaw) {
        const subs: AttendanceSubject[] = JSON.parse(attRaw);
        const risky = subs.filter(
          (s) => !calculateAttendanceStats(s.attended, s.total, s.target).isSafe
        ).length;
        setAttendanceAlerts(risky);
      } else {
        setAttendanceAlerts(0);
      }

      // 4. Tracked Hackathons
      const stored = localStorage.getItem("proofos_saved_hackathons");
      if (!stored) {
        setTrackedEvents([]);
        return;
      }
      const map: Record<string, string> = JSON.parse(stored);
      if (Object.keys(map).length === 0) {
        setTrackedEvents([]);
        return;
      }

      const customRaw = localStorage.getItem("proofos_custom_hackathons");
      const customList: HackathonSummary[] = customRaw ? JSON.parse(customRaw) : [];
      const res = await fetch("/hackathons.json");
      const liveList: HackathonSummary[] = res.ok ? await res.json() : [];

      const combined = [...customList, ...liveList];
      setTrackedEvents(
        combined
          .filter((ev) => map[ev.id])
          .map((ev) => ({ ...ev, stage: map[ev.id] }))
      );
    } catch (err) {
      console.error("Dashboard load error:", err);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const count = await importWorkspaceBackup(file);
      setBackupMessage(`Restored ${count} workspace sections successfully!`);
      await loadDashboard();
    } catch (err) {
      setBackupMessage(err instanceof Error ? err.message : "Failed to import backup.");
    } finally {
      if (importRef.current) importRef.current.value = "";
      setTimeout(() => setBackupMessage(""), 4000);
    }
  }

  return (
    <main className="max-w-6xl mx-auto px-4 py-12">
      {/* Hero + Backup Toolbar */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/30 text-violet-300 text-xs font-medium mb-4">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Zero Login • Local-First Browser OS • 100% Free
          </div>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            One workspace to find hackathons,{" "}
            <span className="bg-gradient-to-r from-violet-400 to-emerald-400 bg-clip-text text-transparent">
              prove your work, and win.
            </span>
          </h1>
          <p className="text-zinc-400 text-base mt-3">
            Live quality-filtered hackathons, anti-slop ATS resume tailoring, 60-second GitHub repo defense drills, and semester survival calculators.
          </p>
        </div>

        {/* 1-Click JSON Backup & Restore */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={importRef}
            type="file"
            accept=".json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => {
              exportWorkspaceBackup();
              setBackupMessage("Workspace backup downloaded (.json)!");
              setTimeout(() => setBackupMessage(""), 3500);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            Export Backup
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-violet-400" />
            Restore JSON
          </button>
        </div>
      </section>

      {backupMessage && (
        <div className="mb-6 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium">
          {backupMessage}
        </div>
      )}

      {/* 4 Live Status Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wider text-zinc-400">Tracked Hackathons</p>
          <p className="text-3xl font-black text-emerald-400 mt-1">{trackedEvents.length}</p>
          <Link href="/radar" className="text-xs text-violet-300 hover:underline mt-2 inline-block">
            Open Live Radar →
          </Link>
        </div>

        <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wider text-zinc-400">Resume Vault</p>
          <p className="text-3xl font-black text-violet-400 mt-1">{vaultCount}</p>
          <Link href="/resume" className="text-xs text-emerald-300 hover:underline mt-2 inline-block">
            {vaultCount > 0 ? "Manage ATS Versions →" : "Build First ATS Resume →"}
          </Link>
        </div>

        <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wider text-zinc-400">Prep Sheet Progress</p>
          <p className="text-3xl font-black text-white mt-1">{prepPercent}%</p>
          <Link href="/prep" className="text-xs text-violet-300 hover:underline mt-2 inline-block">
            Launch Repo Griller →
          </Link>
        </div>

        <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wider text-zinc-400">Attendance Status</p>
          <p className="text-lg font-bold text-white mt-2 flex items-center gap-2">
            <CheckCircle2
              className={`w-5 h-5 ${attendanceAlerts === 0 ? "text-emerald-400" : "text-red-400"}`}
            />
            {attendanceAlerts === 0
              ? "All Subjects Safe"
              : `${attendanceAlerts} Subject${attendanceAlerts > 1 ? "s" : ""} At Risk`}
          </p>
          <Link href="/campus" className="text-xs text-emerald-300 hover:underline mt-2 inline-block">
            Open Campus Kit →
          </Link>
        </div>
      </section>

      {/* 4 Live Core Pillars */}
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
            Filter live hackathons by city, degree, study year, resume screening, and skill match. Includes War Room notes, `.ics` export, and 1-click resume tailoring.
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
            PDF &amp; photo OCR extraction, AI-slop roaster, hackathon/JD tailoring, before-vs-after PNG scorecards, multi-version vault, and vector ATS PDF export.
          </p>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 mt-4">
            Open Resume Studio <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>

        <Link
          href="/prep"
          className="group bg-zinc-900/75 border border-zinc-800 hover:border-violet-400/50 rounded-2xl p-6 transition"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="p-2.5 rounded-xl bg-violet-500/15 text-violet-300">
              <Terminal className="w-5 h-5" />
            </span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-semibold">
              Live
            </span>
          </div>
          <h2 className="text-xl font-bold text-white group-hover:text-violet-300 transition">
            Prep Hub &amp; Repo Griller
          </h2>
          <p className="text-sm text-zinc-400 mt-1.5">
            Live GitHub repo inspection, 60-second Senior Interviewer &amp; Hackathon Judge defense drills with AI grading, plus high-ROI DSA and Core CS checklists.
          </p>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 mt-4">
            Open Prep Hub <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>

        <Link
          href="/campus"
          className="group bg-zinc-900/75 border border-zinc-800 hover:border-emerald-400/50 rounded-2xl p-6 transition"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="p-2.5 rounded-xl bg-emerald-400/15 text-emerald-300">
              <GraduationCap className="w-5 h-5" />
            </span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-semibold">
              Live
            </span>
          </div>
          <h2 className="text-xl font-bold text-white group-hover:text-emerald-300 transition">
            Campus Survival Kit
          </h2>
          <p className="text-sm text-zinc-400 mt-1.5">
            Attendance safe-skip calculator, SGPA/CGPA predictor, automatic exam-vs-hackathon collision warnings, and verified Student Freebies Vault.
          </p>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 mt-4">
            Open Campus Kit <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>
      </section>

      {/* Tracked Hackathons Quick List */}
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

      {/* Trust, Privacy & Open-Source Architecture */}
      <section className="rounded-2xl bg-zinc-900/60 border border-zinc-800 p-6 sm:p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800/80 pb-5">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Security &amp; Transparency
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-white">
              Built for Privacy, Speed, and Real Proof of Work
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">
              No hidden trackers, no mandatory sign-up wall, and clear boundaries between local browser
              storage and opt-in AI processing.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/privacy"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition"
            >
              Privacy Policy
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/about"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-zinc-950 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 transition"
            >
              About &amp; Disclaimers
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-xl bg-zinc-950/75 border border-zinc-800/90 p-4 space-y-1.5">
            <p className="font-bold text-zinc-100 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              Zero-Login Local Storage
            </p>
            <p className="text-zinc-400 leading-relaxed">
              Campus logs, saved hackathons, and resume drafts stay inside your browser with
              one-click JSON backup and instant local wipe.
            </p>
          </div>

          <div className="rounded-xl bg-zinc-950/75 border border-zinc-800/90 p-4 space-y-1.5">
            <p className="font-bold text-zinc-100 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              Server-Side AI Guardrails
            </p>
            <p className="text-zinc-400 leading-relaxed">
              Opt-in AI routes enforce origin checks, 64 KB payload caps, and automated email/phone
              redaction before calling NVIDIA NIM.
            </p>
          </div>

          <div className="rounded-xl bg-zinc-950/75 border border-zinc-800/90 p-4 space-y-1.5">
            <p className="font-bold text-zinc-100 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              Open-Source &amp; Auditable
            </p>
            <p className="text-zinc-400 leading-relaxed">
              Every scraper tag rule, API handler, and PDF/OCR browser worker is public on{" "}
              <a
                href="https://github.com/akhleshprajapati/proofos"
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-400 underline hover:text-emerald-300"
              >
                GitHub
              </a>{" "}
              for anyone to verify.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
