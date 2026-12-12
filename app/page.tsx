"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  GraduationCap,
  Lock,
  Radar,
  ShieldCheck,
  Terminal,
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
  const [previewTab, setPreviewTab] = useState<"diff" | "grill">("diff");
  const importRef = useRef<HTMLInputElement>(null);

  async function loadDashboard() {
    try {
      const rawVault = localStorage.getItem("proofos_resume_vault");
      if (rawVault) {
        const parsed = JSON.parse(rawVault);
        setVaultCount(Array.isArray(parsed) ? parsed.length : 0);
      } else if (localStorage.getItem("proofos_latest_resume")) {
        setVaultCount(1);
      } else {
        setVaultCount(0);
      }

      const totalPrep = PREP_TRACKS.reduce((acc, t) => acc + t.items.length, 0);
      const prepRaw = localStorage.getItem("proofos_prep_progress");
      if (prepRaw && totalPrep > 0) {
        const done = Object.values(
          JSON.parse(prepRaw) as Record<string, boolean>
        ).filter(Boolean).length;
        setPrepPercent(Math.round((done / totalPrep) * 100));
      } else {
        setPrepPercent(0);
      }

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
      setBackupMessage(`Restored ${count} workspace sections from backup.`);
      await loadDashboard();
    } catch (err) {
      setBackupMessage(
        err instanceof Error ? err.message : "Failed to import backup."
      );
    } finally {
      if (importRef.current) importRef.current.value = "";
      setTimeout(() => setBackupMessage(""), 4000);
    }
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-6 space-y-16">
      {/* 1. Focused SaaS Hero + Floating Glass Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
        <div className="lg:col-span-6 space-y-6 animate-fade-up">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/95 border border-[#BFDBFE] text-[#1D4ED8] text-xs font-semibold shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Zero-Login Student Engineering OS
          </div>

          <h1 className="text-4xl sm:text-[56px] font-extrabold tracking-[-0.035em] text-[#0F172A] leading-[1.04]">
            Turn real projects into{" "}
            <span className="text-[#1D4ED8]">verifiable proof.</span>
          </h1>

          <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-lg">
            Track quality-filtered hackathons, eliminate AI resume fluff,
            rehearse 60-second GitHub code defenses, and protect your semester
            attendance—all stored privately in your browser.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/resume"
              className="group inline-flex items-center gap-2 px-5 py-3 rounded-full text-sm font-semibold bg-[#1D4ED8] hover:bg-[#0F172A] text-white shadow-[0_8px_20px_-6px_rgba(29,78,216,0.45)] hover:shadow-[0_10px_24px_-6px_rgba(15,23,42,0.4)] transition-all duration-200 hover:-translate-y-0.5"
            >
              Open Resume Studio
              <ArrowRight
                className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
            <Link
              href="/radar"
              className="inline-flex items-center gap-1.5 px-5 py-3 rounded-full text-sm font-semibold bg-white/95 hover:bg-white text-[#0F172A] border border-[#DBEAFE] hover:border-[#93C5FD] shadow-2xs transition-all duration-200 hover:-translate-y-0.5"
            >
              Explore Radar
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              No sign-up wall
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
              Server-side PII scrubbing
            </span>
            <span className="font-mono text-[11px] text-slate-500">
              100% open source
            </span>
          </div>
        </div>

        {/* Right: Glassmorphism 2.0 Floating Product Window */}
        <div className="lg:col-span-6 animate-fade-up-delay-1">
          <div className="animate-float-slow rounded-3xl glass-panel border border-[#BFDBFE]/80 overflow-hidden">
            <div className="px-4 py-3 bg-white/80 border-b border-[#DBEAFE] flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-0.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE]">
                <button
                  type="button"
                  onClick={() => setPreviewTab("diff")}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    previewTab === "diff"
                      ? "bg-[#1D4ED8] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  Anti-Slop Diff
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab("grill")}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    previewTab === "grill"
                      ? "bg-[#0F172A] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  Repo Griller
                </button>
              </div>
              <span className="font-mono text-[11px] text-slate-500">
                {previewTab === "diff" ? "ats-audit.json" : "defense-drill.sh"}
              </span>
            </div>

            {previewTab === "diff" ? (
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0F172A]">
                    Live Rewrite Preview
                  </span>
                  <div className="flex items-center gap-1.5 font-mono text-[11px]">
                    <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                      Slop 82%
                    </span>
                    <span className="text-slate-400">&rarr;</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Clean 11%
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl bg-red-50/75 border border-red-200/70 p-4 space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-mono text-red-700">
                    <span>- FLAGGED BUZZWORDS</span>
                    <span>0 concrete proof</span>
                  </div>
                  <p className="text-xs sm:text-[13px] text-slate-600 line-through decoration-red-400/80 leading-relaxed">
                    Spearheaded a cutting-edge, synergistic AI platform to
                    seamlessly revolutionize student productivity workflows.
                  </p>
                </div>

                <div className="rounded-2xl bg-[#EFF6FF]/90 border border-[#BFDBFE] p-4 space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#1D4ED8]">
                    <span>+ VERIFIABLE ENGINEERING</span>
                    <span>Stack + impact</span>
                  </div>
                  <p className="text-xs sm:text-[13px] text-[#0F172A] font-medium leading-relaxed">
                    Built a browser-first Next.js resume auditor with
                    pdfjs-dist and PII redaction; reduced parse latency under
                    2s across [ADD METRIC: e.g., 50+ test PDFs].
                  </p>
                </div>

                <div className="pt-1 flex items-center justify-between text-xs text-slate-500">
                  <span>Never invents fake metrics — inserts honest placeholders.</span>
                  <Link
                    href="/resume"
                    className="font-semibold text-[#1D4ED8] hover:underline shrink-0 ml-2"
                  >
                    Audit yours &rarr;
                  </Link>
                </div>
              </div>
            ) : (
              <div className="bg-[#0F172A] text-slate-200 p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-[#93C5FD]">
                    <Terminal className="w-3.5 h-3.5" />
                    Senior Engineer Interviewer
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#1D4ED8]/30 text-[#DBEAFE] border border-[#3B82F6]/40">
                    00:48 left
                  </span>
                </div>

                <div className="rounded-2xl bg-slate-900/90 border border-slate-700/80 p-4 space-y-2">
                  <p className="font-mono text-[11px] text-[#93C5FD]">
                    File: app/api/fix-resume/route.ts
                  </p>
                  <p className="text-[13px] text-white leading-relaxed">
                    &ldquo;Your API loops over MODEL_PRIORITY with thinking
                    disabled. If the primary model stalls at 28s, how do you
                    guarantee the fallback finishes inside Vercel&apos;s
                    limit?&rdquo;
                  </p>
                </div>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <span className="text-slate-400">
                    Questions grounded in real files &amp; manifests.
                  </span>
                  <Link
                    href="/prep"
                    className="font-semibold text-[#93C5FD] hover:underline shrink-0 ml-2"
                  >
                    Start drill &rarr;
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Frosted Local Workspace Telemetry Bar */}
      <section aria-label="Local workspace status" className="animate-fade-up-delay-2">
        <div className="rounded-2xl glass-panel border border-[#DBEAFE] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            <Link
              href="/radar"
              className="inline-flex items-center gap-2 text-slate-600 hover:text-[#0F172A] transition-colors"
            >
              <span>Tracked hackathons</span>
              <span className="font-mono font-bold text-[#1D4ED8] bg-[#EFF6FF] px-2 py-0.5 rounded-md border border-[#DBEAFE]">
                {trackedEvents.length}
              </span>
            </Link>

            <Link
              href="/resume"
              className="inline-flex items-center gap-2 text-slate-600 hover:text-[#0F172A] transition-colors"
            >
              <span>Saved resumes</span>
              <span className="font-mono font-bold text-[#1D4ED8] bg-[#EFF6FF] px-2 py-0.5 rounded-md border border-[#DBEAFE]">
                {vaultCount}
              </span>
            </Link>

            <Link
              href="/prep"
              className="inline-flex items-center gap-2 text-slate-600 hover:text-[#0F172A] transition-colors"
            >
              <span>Prep progress</span>
              <span className="font-mono font-bold text-[#0F172A] bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                {prepPercent}%
              </span>
            </Link>

            <Link
              href="/campus"
              className="inline-flex items-center gap-2 text-slate-600 hover:text-[#0F172A] transition-colors"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  attendanceAlerts === 0 ? "bg-emerald-600" : "bg-red-600"
                }`}
              />
              <span className="font-semibold text-[#0F172A]">
                {attendanceAlerts === 0
                  ? "Attendance safe"
                  : `${attendanceAlerts} subject${attendanceAlerts > 1 ? "s" : ""} below target`}
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2">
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
                setBackupMessage("Workspace backup downloaded (.json).");
                setTimeout(() => setBackupMessage(""), 3500);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export
            </button>
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Restore
            </button>
          </div>
        </div>

        {backupMessage && (
          <div className="mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {backupMessage}
          </div>
        )}
      </section>

      {/* 3. Unified Bento Grid with Scannable Color-Coded Module Identities */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              Modular Workspace
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A] mt-1">
              Everything connected in one browser OS
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 max-w-sm">
            Save a hackathon on Radar and tailor your ATS resume for it in a single click.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Bento 1 (7 cols): Anti-Slop Resume Studio — Trust Cobalt */}
          <Link
            href="/resume"
            className="group relative overflow-hidden lg:col-span-7 rounded-3xl bg-white border border-slate-200/90 hover:border-[#3B82F6] p-6 sm:p-7 shadow-[0_4px_20px_-10px_rgba(15,23,42,0.07)] hover:shadow-[0_18px_36px_-16px_rgba(29,78,216,0.2)] transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between gap-6"
          >
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-[#1D4ED8]" />
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="h-10 w-10 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center">
                    <FileCheck2 className="w-5 h-5" />
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE]">
                    ATS &amp; OCR
                  </span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#1D4ED8] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
              </div>
              <h3 className="text-xl font-bold tracking-tight text-[#0F172A]">
                Anti-Slop Resume Studio
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                Browser PDF and photo OCR extraction, AI-slop scoring,
                hackathon or job-description tailoring, local version vault,
                and clean single-column ATS PDF export.
              </p>
            </div>

            <div className="rounded-2xl bg-[#F8FAFF] border border-[#DBEAFE]/90 p-4 grid grid-cols-3 gap-3 text-xs">
              <div>
                <p className="text-slate-500">Formats</p>
                <p className="font-mono font-semibold text-[#0F172A] mt-1">
                  PDF &bull; PNG &bull; TXT
                </p>
              </div>
              <div>
                <p className="text-slate-500">Storage</p>
                <p className="font-mono font-semibold text-[#0F172A] mt-1">
                  Local Vault
                </p>
              </div>
              <div>
                <p className="text-slate-500">PII Guard</p>
                <p className="font-mono font-semibold text-[#1D4ED8] mt-1">
                  Auto-Scrubbed
                </p>
              </div>
            </div>
          </Link>

          {/* Bento 2 (5 cols): Smart Hackathon Radar — Signal Sky */}
          <Link
            href="/radar"
            className="group relative overflow-hidden lg:col-span-5 rounded-3xl bg-white border border-slate-200/90 hover:border-sky-400 p-6 sm:p-7 shadow-[0_4px_20px_-10px_rgba(15,23,42,0.07)] hover:shadow-[0_18px_36px_-16px_rgba(2,132,199,0.2)] transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between gap-6"
          >
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-sky-500" />
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="h-10 w-10 rounded-xl bg-sky-50 border border-sky-200/80 text-sky-700 flex items-center justify-center">
                    <Radar className="w-5 h-5" />
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-sky-50 text-sky-700 border border-sky-200/80">
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-500 animate-pulse" />
                    Live Feed
                  </span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
              </div>
              <h3 className="text-xl font-bold tracking-tight text-[#0F172A]">
                Smart Hackathon Radar
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Filter verified listings by city, degree, study year, and
                resume screening—with War Room notes and calendar (.ics) export.
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-sky-50/55 border border-sky-100">
                <span className="font-semibold text-[#0F172A]">
                  Automated Feed Sync
                </span>
                <span className="font-mono text-[11px] font-semibold text-sky-700 bg-white px-2 py-0.5 rounded-md border border-sky-200/70">
                  Every 12h
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-sky-50/55 border border-sky-100">
                <span className="font-semibold text-[#0F172A]">
                  Skill-Match Scoring
                </span>
                <span className="font-mono text-[11px] text-slate-600">
                  Radar &rarr; Studio
                </span>
              </div>
            </div>
          </Link>

          {/* Bento 3 (5 cols): Campus Survival Kit — Safe Emerald */}
          <Link
            href="/campus"
            className="group relative overflow-hidden lg:col-span-5 rounded-3xl bg-white border border-slate-200/90 hover:border-emerald-400 p-6 sm:p-7 shadow-[0_4px_20px_-10px_rgba(15,23,42,0.07)] hover:shadow-[0_18px_36px_-16px_rgba(5,150,105,0.2)] transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between gap-6"
          >
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-emerald-500" />
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="h-10 w-10 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center">
                    <GraduationCap className="w-5 h-5" />
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                    Semester
                  </span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
              </div>
              <h3 className="text-xl font-bold tracking-tight text-[#0F172A]">
                Campus Survival Kit
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Safe-skip attendance math, SGPA/CGPA planner, exam-vs-hackathon
                clash alerts, and verified student developer perks.
              </p>
            </div>

            <div className="rounded-2xl bg-emerald-50/45 border border-emerald-100 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600">
                  Attendance Margin
                </span>
                <span className="font-mono font-bold text-emerald-700">
                  75%+ Safe Buffer
                </span>
              </div>
              <div className="h-2 rounded-full bg-emerald-100 overflow-hidden">
                <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-500" />
              </div>
            </div>
          </Link>

          {/* Bento 4 (7 cols): Prep Hub & Repo Griller — Deep Slate + Compact Dark Terminal Inset */}
          <Link
            href="/prep"
            className="group relative overflow-hidden lg:col-span-7 rounded-3xl bg-white border border-slate-200/90 hover:border-slate-500 p-6 sm:p-7 shadow-[0_4px_20px_-10px_rgba(15,23,42,0.07)] hover:shadow-[0_18px_36px_-16px_rgba(15,23,42,0.18)] transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between gap-6"
          >
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-[#0F172A]" />
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="h-10 w-10 rounded-xl bg-slate-100 border border-slate-200 text-[#0F172A] flex items-center justify-center">
                    <Terminal className="w-5 h-5" />
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                    Code Defense
                  </span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#0F172A] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
              </div>
              <h3 className="text-xl font-bold tracking-tight text-[#0F172A]">
                Prep Hub &amp; Repo Griller
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                Paste any public GitHub repo. ProofOS inspects your actual
                files and manifests, fires five 60-second Senior Interviewer
                or Hackathon Judge questions, and tracks high-ROI DSA sheets.
              </p>
            </div>

            <div className="rounded-2xl bg-[#0F172A] border border-slate-800 px-4 py-3 font-mono text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-200">
                <span className="text-[#93C5FD]">$</span> proofos grill --mode interviewer --timer 60s
              </span>
              <span className="text-[#93C5FD] font-semibold group-hover:translate-x-0.5 transition-transform">
                Launch drill &rarr;
              </span>
            </div>
          </Link>
        </div>
      </section>

      {/* 4. Tracked Deadlines (Appears When User Saves Events) */}
      {trackedEvents.length > 0 && (
        <section className="rounded-3xl bg-white border border-[#DBEAFE] overflow-hidden shadow-xs">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
              Your Tracked Deadlines
            </h2>
            <Link
              href="/radar"
              className="text-xs font-semibold text-[#1D4ED8] hover:underline"
            >
              Manage all &rarr;
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {trackedEvents.map((ev) => (
              <div
                key={ev.id}
                className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm hover:bg-[#F8FAFF] transition-colors"
              >
                <div>
                  <p className="font-semibold text-[#0F172A]">{ev.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {ev.platform ? `${ev.platform} • ` : ""}
                    {ev.city} &bull;{" "}
                    <span className="font-mono text-slate-700">
                      {ev.deadline}
                    </span>
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-semibold capitalize bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
                  {ev.stage}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5. Crisp Light Security & Privacy Ledger (Alternates cleanly above the Deep Navy Footer) */}
      <section className="rounded-3xl bg-white border border-[#DBEAFE] p-7 sm:p-9 shadow-[0_12px_36px_-18px_rgba(15,23,42,0.12)] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <ShieldCheck className="w-4 h-4" />
              Security &amp; Data Sovereignty
            </span>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#0F172A]">
              Clear boundaries on what stays on your device
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
              No hidden analytics, no mandatory sign-up wall, and strict server-side redaction
              whenever you opt in to AI feedback.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/privacy"
              className="px-4 py-2 rounded-full text-xs font-semibold bg-[#0F172A] text-white hover:bg-[#1D4ED8] transition-colors"
            >
              Privacy Policy
            </Link>
            <Link
              href="/about"
              className="px-4 py-2 rounded-full text-xs font-semibold bg-[#F8FAFF] hover:bg-[#EFF6FF] text-[#0F172A] border border-[#DBEAFE] transition-colors"
            >
              About
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-2xl bg-[#F8FAFF] border border-[#DBEAFE]/90 p-5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-bold text-[#0F172A] text-sm">
                Zero-Login Local Vault
              </p>
              <span className="font-mono text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                Browser
              </span>
            </div>
            <p className="text-slate-600 leading-relaxed">
              Resumes, attendance logs, and saved hackathons remain inside your
              browser with 1-click JSON export and instant wipe.
            </p>
          </div>

          <div className="rounded-2xl bg-[#F8FAFF] border border-[#DBEAFE]/90 p-5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-bold text-[#0F172A] text-sm">
                Server-Side PII Guardrails
              </p>
              <span className="font-mono text-[10px] font-semibold text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 rounded-full">
                /api/*
              </span>
            </div>
            <p className="text-slate-600 leading-relaxed">
              Opt-in AI routes enforce origin checks, 64 KB payload caps, and
              automated email/phone scrubbing before calling NVIDIA NIM.
            </p>
          </div>

          <div className="rounded-2xl bg-[#F8FAFF] border border-[#DBEAFE]/90 p-5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-bold text-[#0F172A] text-sm">
                100% Auditable Source
              </p>
              <span className="font-mono text-[10px] font-semibold text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                OSS
              </span>
            </div>
            <p className="text-slate-600 leading-relaxed">
              Inspect every scraper rule, API route, and browser OCR worker
              directly on{" "}
              <a
                href="https://github.com/akhleshprajapati/proofos"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#1D4ED8] font-semibold underline underline-offset-2 hover:text-[#0F172A]"
              >
                GitHub
              </a>
              .
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
