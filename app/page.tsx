"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Compass,
  Download,
  FileCheck2,
  GraduationCap,
  Lock,
  Radar,
  ShieldCheck,
  Sparkles,
  Terminal,
  CheckSquare,
  History,
  Square,
  Upload,
} from "lucide-react";
import {
  type AttendanceSubject,
  calculateAttendanceStats,
  exportWorkspaceBackup,
  importWorkspaceBackup,
} from "@/lib/campus-helpers";
import { PREP_TRACKS, type PrepTrack } from "@/lib/prep-sheets";

interface HackathonSummary {
  id: string;
  title: string;
  deadline: string;
  city: string;
  platform?: string;
}

const GOAL_TILES = [
  {
    href: "/radar",
    title: "Find opportunities",
    desc: "Student-friendly hackathons & deadlines.",
    icon: Radar,
    accent: "text-sky-700 bg-sky-50 border-sky-200/80",
  },
  {
    href: "/resume",
    title: "Build your resume",
    desc: "Cut fluff & show concrete project proof.",
    icon: FileCheck2,
    accent: "text-[#1D4ED8] bg-[#EFF6FF] border-[#DBEAFE]",
  },
  {
    href: "/prep",
    title: "Defend your projects",
    desc: "Explain repos & practice 60s code vivas.",
    icon: Terminal,
    accent: "text-[#0F172A] bg-slate-100 border-slate-200",
  },
  {
    href: "/campus",
    title: "Manage college",
    desc: "Attendance buffer, SGPA & clash alerts.",
    icon: GraduationCap,
    accent: "text-emerald-700 bg-emerald-50 border-emerald-200/80",
  },
];

const WEEKLY_MISSIONS = [
  {
    id: "radar",
    label: "Shortlist 1 student-fit hackathon on Radar",
    href: "/radar",
  },
  {
    id: "resume",
    label: "Cut fluff & verify real metrics in Resume Studio",
    href: "/resume",
  },
  {
    id: "prep",
    label: "Inspect 1 GitHub repo & pass a 60s code defense",
    href: "/prep",
  },
  {
    id: "campus",
    label: "Verify attendance buffer & exam deadlines",
    href: "/campus",
  },
];

function getCurrentIsoWeekKey(): string {
  const now = new Date();
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export default function DashboardHome() {
  const [trackedEvents, setTrackedEvents] = useState<
    (HackathonSummary & { stage: string })[]
  >([]);
  const [vaultCount, setVaultCount] = useState(0);
  const [prepPercent, setPrepPercent] = useState(0);
  const [attendanceAlerts, setAttendanceAlerts] = useState(0);
  const [hasAttendanceData, setHasAttendanceData] = useState(false);
  const [backupMessage, setBackupMessage] = useState("");
  const [previewTab, setPreviewTab] = useState<"diff" | "grill">("diff");
  const [missionWeek, setMissionWeek] = useState("");
  const [missionDone, setMissionDone] = useState<Record<string, boolean>>({});

  function toggleMissionItem(id: string) {
    setMissionDone((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      const activeWeek = missionWeek || getCurrentIsoWeekKey();
      if (!missionWeek) setMissionWeek(activeWeek);
      localStorage.setItem(
        "proofos_weekly_mission",
        JSON.stringify({ week: activeWeek, done: next })
      );
      return next;
    });
  }
  const importRef = useRef<HTMLInputElement>(null);

  async function loadDashboard() {
    try {
      const currentWeek = getCurrentIsoWeekKey();
      setMissionWeek(currentWeek);
      const missionRaw = localStorage.getItem("proofos_weekly_mission");
      if (missionRaw) {
        const parsedMission = JSON.parse(missionRaw);
        if (parsedMission?.week === currentWeek && parsedMission?.done) {
          setMissionDone(parsedMission.done);
        } else {
          setMissionDone({});
        }
      } else {
        setMissionDone({});
      }

      const rawVault = localStorage.getItem("proofos_resume_vault");
      if (rawVault) {
        const parsed = JSON.parse(rawVault);
        setVaultCount(Array.isArray(parsed) ? parsed.length : 0);
      } else if (localStorage.getItem("proofos_latest_resume")) {
        setVaultCount(1);
      } else {
        setVaultCount(0);
      }

      const customTracksRaw = localStorage.getItem("proofos_custom_prep_tracks");
      const customTracks: PrepTrack[] = customTracksRaw ? JSON.parse(customTracksRaw) : [];
      const allTracks = [...PREP_TRACKS, ...(Array.isArray(customTracks) ? customTracks : [])];
      const totalPrep = allTracks.reduce((acc, t) => acc + t.items.length, 0);
      const prepRaw = localStorage.getItem("proofos_prep_progress");
      if (prepRaw && totalPrep > 0) {
        const done = Object.values(
          JSON.parse(prepRaw) as Record<string, boolean>
        ).filter(Boolean).length;
        setPrepPercent(Math.min(100, Math.round((done / totalPrep) * 100)));
      } else {
        setPrepPercent(0);
      }

      const attRaw = localStorage.getItem("proofos_campus_attendance");
      if (attRaw) {
        const subs: AttendanceSubject[] = JSON.parse(attRaw);
        setHasAttendanceData(Array.isArray(subs) && subs.length > 0);
        const risky = subs.filter(
          (s) => !calculateAttendanceStats(s.attended, s.total, s.target).isSafe
        ).length;
        setAttendanceAlerts(risky);
      } else {
        setHasAttendanceData(false);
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

  const hasWorkspaceActivity =
    trackedEvents.length > 0 || vaultCount > 0 || prepPercent > 0 || hasAttendanceData;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-6 space-y-14">
      {/* 1. 5-Second Value Hero + 4 Clickable Goal Entry Points */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
        <div className="lg:col-span-6 space-y-5 animate-fade-up">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/95 border border-[#BFDBFE] text-[#1D4ED8] text-xs font-semibold shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Free &middot; No signup &middot; Local-first
          </div>

          <h1 className="text-4xl sm:text-[52px] font-extrabold tracking-[-0.035em] text-[#0F172A] leading-[1.06]">
            Stop collecting certificates.{" "}
            <span className="text-[#1D4ED8]">Start building proof.</span>
          </h1>

          <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-lg">
            Find opportunities, sharpen your resume with real project evidence,
            practice defending your GitHub code, and manage semester deadlines—all
            saved privately in your browser.
          </p>

          {/* 4 Goal Entry Tiles so first-time visitors pick their starting point */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/radar"
              className="group inline-flex items-center gap-2 px-5 py-3 rounded-full text-sm font-semibold bg-[#1D4ED8] hover:bg-[#0F172A] text-white shadow-[0_8px_20px_-6px_rgba(29,78,216,0.45)] transition-all duration-200 hover:-translate-y-0.5"
            >
              Explore Opportunities
              <ArrowRight
                className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
            <Link
              href="/prep"
              className="inline-flex items-center gap-1.5 px-5 py-3 rounded-full text-sm font-semibold bg-white/95 hover:bg-white text-[#0F172A] border border-[#DBEAFE] hover:border-[#93C5FD] shadow-2xs transition-all duration-200 hover:-translate-y-0.5"
            >
              <Compass className="w-4 h-4 text-[#1D4ED8]" />
              Inspect a GitHub Repo
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {GOAL_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <Link
                  key={tile.href}
                  href={tile.href}
                  className="group rounded-2xl bg-white/95 hover:bg-white border border-[#DBEAFE] hover:border-[#3B82F6] p-3.5 shadow-2xs hover:shadow-sm transition-all flex items-start gap-3"
                >
                  <span
                    className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 ${tile.accent}`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F172A] group-hover:text-[#1D4ED8] flex items-center gap-1">
                      {tile.title}
                      <ArrowUpRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 transition" />
                    </p>
                    <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                      {tile.desc}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              Zero sign-up wall
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
              Email/phone scrubbed before AI calls
            </span>
            <a
              href="https://github.com/akhleshprajapati/proofos/blob/main/LICENSE"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[11px] text-slate-500 hover:text-[#1D4ED8] underline underline-offset-2"
            >
              All Rights Reserved
            </a>
          </div>
        </div>

        {/* Right: Clearly Labeled Sample Output Preview */}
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
                  Resume Fluff Diff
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
                  Project Defense
                </button>
              </div>
              <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold uppercase bg-slate-100 text-slate-600 border border-slate-200">
                Sample Preview
              </span>
            </div>

            {previewTab === "diff" ? (
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0F172A]">
                    Example Rewrite (Illustrative)
                  </span>
                  <div className="flex items-center gap-1.5 font-mono text-[11px]">
                    <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                      Fluff 82%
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
                    <span>Stack + honest placeholder</span>
                  </div>
                  <p className="text-xs sm:text-[13px] text-[#0F172A] font-medium leading-relaxed">
                    Built a browser-first Next.js resume auditor with
                    pdfjs-dist and PII redaction; reduced parse latency under
                    2s across [ADD METRIC: e.g., 50+ test PDFs].
                  </p>
                </div>

                <div className="pt-1 flex items-center justify-between text-xs text-slate-500">
                  <span>Illustrative scores &mdash; never invents fake metrics.</span>
                  <Link
                    href="/resume"
                    className="font-semibold text-[#1D4ED8] hover:underline shrink-0 ml-2"
                  >
                    Try on yours &rarr;
                  </Link>
                </div>
              </div>
            ) : (
              <div className="bg-[#0F172A] text-slate-200 p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-[#93C5FD]">
                    <Terminal className="w-3.5 h-3.5" />
                    Sample Senior Defense Question
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#1D4ED8]/30 text-[#DBEAFE] border border-[#3B82F6]/40">
                    00:48 left
                  </span>
                </div>

                <div className="rounded-2xl bg-slate-900/90 border border-slate-700/80 p-4 space-y-2">
                  <p className="font-mono text-[11px] text-[#93C5FD]">
                    Inspected: app/api/fix-resume/route.ts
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
                    4-axis rubric + downloadable PNG Proof Card.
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

      {/* 2. Local Workspace Bar */}
      <section aria-label="Local workspace status" className="animate-fade-up-delay-2">
        <div className="rounded-2xl glass-panel border border-[#DBEAFE] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          {hasWorkspaceActivity ? (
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
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <Sparkles className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              <span className="font-semibold text-[#0F172A]">Quick Start:</span>
              <span>
                Save a hackathon on{" "}
                <Link href="/radar" className="text-[#1D4ED8] font-semibold hover:underline">
                  Radar
                </Link>
                , audit a resume in{" "}
                <Link href="/resume" className="text-[#1D4ED8] font-semibold hover:underline">
                  Studio
                </Link>
                , or paste a repo in{" "}
                <Link href="/prep" className="text-[#1D4ED8] font-semibold hover:underline">
                  Repo Studio
                </Link>{" "}
                to populate your local dashboard.
              </span>
            </div>
          )}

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

      {/* 2B. Weekly Builder Checklist (Local-First, Auto-Resets Weekly) */}
      <section className="rounded-2xl bg-white border border-[#DBEAFE] p-5 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              Weekly Builder Checklist
            </span>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
              {missionWeek || "This week"}
            </span>
          </div>
          <span className="font-mono text-xs font-bold text-[#0F172A]">
            {WEEKLY_MISSIONS.filter((m) => missionDone[m.id]).length} / {WEEKLY_MISSIONS.length} done
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {WEEKLY_MISSIONS.map((item) => {
            const done = Boolean(missionDone[item.id]);
            return (
              <div
                key={item.id}
                className={`rounded-xl border p-3 flex items-start justify-between gap-2 transition ${
                  done
                    ? "bg-emerald-50/70 border-emerald-200"
                    : "bg-[#F8FAFF] border-[#DBEAFE]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleMissionItem(item.id)}
                  className="flex items-start gap-2 text-left text-xs cursor-pointer flex-1"
                >
                  {done ? (
                    <CheckSquare className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  )}
                  <span
                    className={
                      done
                        ? "line-through text-slate-500 leading-snug"
                        : "text-[#0F172A] font-medium leading-snug"
                    }
                  >
                    {item.label}
                  </span>
                </button>
                <Link
                  href={item.href}
                  title="Open module"
                  className="text-slate-400 hover:text-[#1D4ED8] shrink-0 mt-0.5"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Unified Bento Grid */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              Connected Student Workflow
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A] mt-1">
              From finding hackathons to proving your skills
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 max-w-sm">
            Every module saves locally in your browser—jump in anywhere with zero setup.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Bento 1 (7 cols): Anti-Slop Resume Studio */}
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
                    Fluff Check &amp; OCR
                  </span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#1D4ED8] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
              </div>
              <h3 className="text-xl font-bold tracking-tight text-[#0F172A]">
                Anti-Slop Resume Studio
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                Upload a PDF or screenshot, spot generic buzzwords with our Resume
                Fluff Indicator, tailor bullets to a target role without invented
                metrics, and export a clean single-column PDF.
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

          {/* Bento 2 (5 cols): Smart Hackathon Radar */}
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
                Filter student hackathons by city, degree, study year, and format—with
                a local War Room tracker and .ics calendar reminders.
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
                  Resume Tailoring Bridge
                </span>
                <span className="font-mono text-[11px] text-slate-600">
                  Radar &rarr; Studio
                </span>
              </div>
            </div>
          </Link>

          {/* Bento 3 (5 cols): Campus Survival Kit */}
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
                Safe-skip attendance math, credit-weighted SGPA/CGPA planner,
                exam-vs-deadline collision alerts, and student developer perks.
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

          {/* Bento 4 (7 cols): Prep Hub & Repo Studio */}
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
                    Project Defense Practice
                  </span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#0F172A] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
              </div>
              <h3 className="text-xl font-bold tracking-tight text-[#0F172A]">
                Prep Hub &amp; Repo Studio
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                Understand any public GitHub repo file-by-file, rehearse 60-second
                typed or voice code defenses across 3 difficulty levels, export a
                PNG Proof Card, and build custom study checklists.
              </p>
            </div>

            <div className="rounded-2xl bg-[#0F172A] border border-slate-800 px-4 py-3 font-mono text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-200">
                <span className="text-[#93C5FD]">$</span> proofos repo --explain --grill 60s --proof-card
              </span>
              <span className="text-[#93C5FD] font-semibold group-hover:translate-x-0.5 transition-transform">
                Open studio &rarr;
              </span>
            </div>
          </Link>
        </div>
      </section>

      {/* 4. Tracked Deadlines */}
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

      {/* 5. Security & Privacy Ledger */}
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
              Workspace data stays in your browser. Opt-in AI actions send submitted text to
              NVIDIA NIM after automated email/phone scrubbing—remove any other sensitive
              details before submitting.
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
              href="/changelog"
              className="inline-flex items-center gap-1 px-4 py-2 rounded-full text-xs font-semibold bg-[#F8FAFF] hover:bg-[#EFF6FF] text-[#0F172A] border border-[#DBEAFE] transition-colors"
            >
              <History className="w-3.5 h-3.5 text-[#1D4ED8]" />
              Changelog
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
              Resumes, attendance logs, custom prep sheets, and saved hackathons remain
              inside your browser with 1-click JSON export and instant wipe.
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
                All Rights Reserved
              </p>
              <span className="font-mono text-[10px] font-semibold text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                © 2026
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
