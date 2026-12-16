"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Download,
  FileCheck2,
  GraduationCap,
  LayoutDashboard,
  Radar,
  ShieldAlert,
  Terminal,
  Zap,
} from "lucide-react";
import { safeStorage } from "@/lib/safe-storage";
import {
  AttendanceSubject,
  CampusExam,
  exportWorkspaceBackup,
} from "@/lib/campus-helpers";
import { HackathonEvent } from "@/lib/radar-helpers";
import {
  FixedResume,
  SavedResumeVersion,
  resumeToPlainText,
} from "@/lib/resume-helpers";
import { PREP_TRACKS, PrepTrack } from "@/lib/prep-sheets";

interface TimelineItem {
  id: string;
  title: string;
  dateLabel: string;
  daysLeft: number;
  ts: number;
  tag: string;
  href: string;
}

interface AttendanceAlert {
  id: string;
  name: string;
  pct: number;
  target: number;
  safeSkips: number;
  needToAttend: number;
  isDanger: boolean;
}

interface NextAction {
  label: string;
  detail: string;
  href: string;
  urgent: boolean;
}

interface DashboardState {
  loaded: boolean;
  hasAnyData: boolean;
  nextAction: NextAction;
  deadlineCount: number;
  clashCount: number;
  upcomingTimeline: TimelineItem[];
  resumeCount: number;
  activeResumeLabel: string | null;
  clicheCount: number;
  metricLines: number;
  prepDone: number;
  prepTotal: number;
  prepPercent: number;
  grillSessions: number;
  subjectCount: number;
  attendanceAlerts: AttendanceAlert[];
}

const CLICHE_WORDS = [
  "spearheaded",
  "orchestrated",
  "leveraged",
  "cutting-edge",
  "synergy",
  "passionate",
  "results-driven",
  "dynamic",
  "robust",
  "seamless",
  "innovative",
  "utilized",
  "game-changer",
  "detail-oriented",
  "fast-paced",
  "fostered",
];

const METRIC_PATTERN =
  /\b\d+(\.\d+)?(%|x|\+|k|m|ms|kb|mb|gb|s\b|sec|hrs?|hours?|days?|users?|reqs?|requests?)/i;

const DEFAULT_NEXT_ACTION: NextAction = {
  label: "Pick a hackathon & tailor your resume",
  detail: "Start with Radar to save a deadline, or roast your current resume in 10 seconds.",
  href: "/radar",
  urgent: false,
};

const INITIAL_STATE: DashboardState = {
  loaded: false,
  hasAnyData: false,
  nextAction: DEFAULT_NEXT_ACTION,
  deadlineCount: 0,
  clashCount: 0,
  upcomingTimeline: [],
  resumeCount: 0,
  activeResumeLabel: null,
  clicheCount: 0,
  metricLines: 0,
  prepDone: 0,
  prepTotal: 0,
  prepPercent: 0,
  grillSessions: 0,
  subjectCount: 0,
  attendanceAlerts: [],
};

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function parseDeadlineTs(dateStr: string): number | null {
  if (!dateStr) return null;
  const isoDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim());
  const parsed = Date.parse(isoDateOnly ? `${dateStr.trim()}T23:59:59` : dateStr);
  return Number.isNaN(parsed) ? null : parsed;
}

function formatShortDate(ts: number): string {
  return new Date(ts).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function computeAttendanceAlert(sub: AttendanceSubject): AttendanceAlert {
  const target = Math.max(50, Math.min(100, sub.target || 75));
  const total = Math.max(0, sub.total || 0);
  const attended = Math.max(0, Math.min(total, sub.attended || 0));
  const pct = total > 0 ? (attended / total) * 100 : 100;

  const safeSkips =
    total > 0 ? Math.max(0, Math.floor((100 * attended) / target - total)) : 0;

  let needToAttend = 0;
  if (total > 0 && pct < target) {
    needToAttend =
      target >= 100
        ? total - attended
        : Math.max(1, Math.ceil((target * total - 100 * attended) / (100 - target)));
  }

  return {
    id: sub.id,
    name: sub.name,
    pct,
    target,
    safeSkips,
    needToAttend,
    isDanger: total > 0 && pct < target,
  };
}

function pickPriorityAction(params: {
  upcomingTimeline: TimelineItem[];
  clashCount: number;
  attendanceAlerts: AttendanceAlert[];
  activeResumeLabel: string | null;
  clicheCount: number;
  prepDone: number;
  prepTotal: number;
}): NextAction {
  const {
    upcomingTimeline,
    clashCount,
    attendanceAlerts,
    activeResumeLabel,
    clicheCount,
    prepDone,
    prepTotal,
  } = params;

  const dangerSub = attendanceAlerts.find((a) => a.isDanger);
  if (dangerSub) {
    return {
      label: `Recover ${dangerSub.name} attendance (${dangerSub.pct.toFixed(0)}%)`,
      detail: `Attend the next ${dangerSub.needToAttend} class${dangerSub.needToAttend > 1 ? "es" : ""} to get back to ${dangerSub.target}%.`,
      href: "/campus",
      urgent: true,
    };
  }

  if (clashCount > 0) {
    return {
      label: `Resolve ${clashCount} exam vs. hackathon clash${clashCount > 1 ? "es" : ""}`,
      detail: "Two deadlines fall within 48 hours of each other—plan your sprint buffer now.",
      href: "/campus",
      urgent: true,
    };
  }

  const urgentItem = upcomingTimeline.find((i) => i.daysLeft <= 3);
  if (urgentItem) {
    return {
      label: `${urgentItem.title} due in ${urgentItem.daysLeft === 0 ? "today" : `${urgentItem.daysLeft}d`}`,
      detail:
        urgentItem.href === "/radar"
          ? "Lock your pitch and tailor your resume for this submission."
          : "Review key topics before exam day.",
      href: urgentItem.href,
      urgent: true,
    };
  }

  if (activeResumeLabel && clicheCount > 0) {
    return {
      label: `Cut ${clicheCount} cliché word${clicheCount > 1 ? "s" : ""} from ${activeResumeLabel}`,
      detail: "Swap generic buzzwords for concrete stack and metric-backed bullets.",
      href: "/resume",
      urgent: false,
    };
  }

  if (prepTotal > 0 && prepDone < prepTotal) {
    const nextItem = PREP_TRACKS.flatMap((t) => t.items);
    void nextItem;
    return {
      label: `Continue prep sheet (${prepDone}/${prepTotal} completed)`,
      detail: "Tick off your next high-ROI pattern or run a 60-second Repo Defense drill.",
      href: "/learn",
      urgent: false,
    };
  }

  return DEFAULT_NEXT_ACTION;
}

export default function PersonalBuilderDashboard() {
  const [data, setData] = useState<DashboardState>(INITIAL_STATE);

  const loadWorkspace = useCallback(async () => {
    const now = Date.now();
    const dayMs = 86_400_000;

    const savedHackMap = safeParseJson<Record<string, string>>(
      safeStorage.getItem("proofum_saved_hackathons"),
      {}
    );
    const trackedIds = Object.keys(savedHackMap).filter((id) =>
      Boolean(savedHackMap[id])
    );
    const customHacks = safeParseJson<HackathonEvent[]>(
      safeStorage.getItem("proofum_custom_hackathons"),
      []
    );

    let liveHacks: HackathonEvent[] = [];
    if (trackedIds.length > 0) {
      try {
        const res = await fetch("/hackathons.json");
        if (res.ok) liveHacks = (await res.json()) as HackathonEvent[];
      } catch {
        // Offline fallback
      }
    }

    const trackedHacks = [...customHacks, ...liveHacks].filter((h) =>
      Boolean(savedHackMap[h.id])
    );
    const exams = safeParseJson<CampusExam[]>(
      safeStorage.getItem("proofum_campus_exams"),
      []
    );

    const hackItems: TimelineItem[] = [];
    for (const h of trackedHacks) {
      const ts = parseDeadlineTs(h.deadline);
      if (ts === null) continue;
      const daysLeft = Math.ceil((ts - now) / dayMs);
      if (daysLeft < 0) continue;
      hackItems.push({
        id: `hack-${h.id}`,
        title: h.title,
        dateLabel: formatShortDate(ts),
        daysLeft,
        ts,
        tag: h.platform || "Hackathon",
        href: "/radar",
      });
    }

    const examItems: TimelineItem[] = [];
    for (const ex of exams) {
      const ts = parseDeadlineTs(ex.date);
      if (ts === null) continue;
      const daysLeft = Math.ceil((ts - now) / dayMs);
      if (daysLeft < 0) continue;
      examItems.push({
        id: `exam-${ex.id}`,
        title: ex.title,
        dateLabel: formatShortDate(ts),
        daysLeft,
        ts,
        tag: ex.type || "Exam",
        href: "/campus",
      });
    }

    let clashCount = 0;
    for (const ex of examItems) {
      for (const hk of hackItems) {
        if (Math.abs(ex.ts - hk.ts) <= 2 * dayMs) clashCount += 1;
      }
    }

    const upcomingTimeline = [...hackItems, ...examItems]
      .sort((a, b) => a.ts - b.ts)
      .slice(0, 3);

    const vault = safeParseJson<SavedResumeVersion[]>(
      safeStorage.getItem("proofum_resume_vault"),
      []
    );
    const legacyResume = safeParseJson<FixedResume | null>(
      safeStorage.getItem("proofum_latest_resume"),
      null
    );
    const activeVersion = vault.length > 0 ? vault[0] : null;
    const activeResume = activeVersion?.resume ?? legacyResume;

    let clicheCount = 0;
    let metricLines = 0;
    if (activeResume) {
      const plain = resumeToPlainText(activeResume);
      const lower = plain.toLowerCase();
      clicheCount = CLICHE_WORDS.filter((w) => lower.includes(w)).length;
      metricLines = plain
        .split("\n")
        .filter((line) => line.trim().length > 10 && METRIC_PATTERN.test(line))
        .length;
    }

    const progress = safeParseJson<Record<string, boolean>>(
      safeStorage.getItem("proofum_prep_progress"),
      {}
    );
    const customTracks = safeParseJson<PrepTrack[]>(
      safeStorage.getItem("proofum_custom_prep_tracks"),
      []
    );
    const hiddenTracks = safeParseJson<string[]>(
      safeStorage.getItem("proofum_hidden_prep_tracks"),
      []
    );
    const grillHistory = safeParseJson<unknown[]>(
      safeStorage.getItem("proofum_grill_history"),
      []
    );

    const visibleTracks = [
      ...PREP_TRACKS.filter((t) => !hiddenTracks.includes(t.id)),
      ...customTracks,
    ];
    const allPrepItems = visibleTracks.flatMap((t) => t.items);
    const prepTotal = allPrepItems.length;
    const prepDone = allPrepItems.filter((item) => Boolean(progress[item.id])).length;
    const prepPercent = prepTotal > 0 ? Math.round((prepDone / prepTotal) * 100) : 0;
    const grillSessions = Array.isArray(grillHistory) ? grillHistory.length : 0;

    const subjects = safeParseJson<AttendanceSubject[]>(
      safeStorage.getItem("proofum_campus_attendance"),
      []
    );
    const attendanceAlerts = subjects
      .map(computeAttendanceAlert)
      .sort((a, b) => a.pct - b.pct);

    const activeResumeLabel =
      activeVersion?.label ?? (legacyResume ? "Latest ATS Draft" : null);

    const hasAnyData =
      trackedIds.length > 0 ||
      exams.length > 0 ||
      Boolean(activeResume) ||
      prepDone > 0 ||
      grillSessions > 0 ||
      subjects.length > 0;

    const nextAction = pickPriorityAction({
      upcomingTimeline,
      clashCount,
      attendanceAlerts,
      activeResumeLabel,
      clicheCount,
      prepDone,
      prepTotal,
    });

    setData({
      loaded: true,
      hasAnyData,
      nextAction,
      deadlineCount: hackItems.length + examItems.length,
      clashCount,
      upcomingTimeline,
      resumeCount: vault.length || (legacyResume ? 1 : 0),
      activeResumeLabel,
      clicheCount,
      metricLines,
      prepDone,
      prepTotal,
      prepPercent,
      grillSessions,
      subjectCount: subjects.length,
      attendanceAlerts: attendanceAlerts.slice(0, 2),
    });
  }, []);

  useEffect(() => {
    loadWorkspace();
    const handleSync = () => void loadWorkspace();
    window.addEventListener("storage", handleSync);
    window.addEventListener("focus", handleSync);
    return () => {
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("focus", handleSync);
    };
  }, [loadWorkspace]);

  return (
    <section id="dashboard" className="py-12 sm:py-16 scroll-mt-20">
      <div className="rounded-3xl bg-white/95 dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-6 sm:p-9 shadow-xs space-y-6">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <LayoutDashboard
                className="w-5 h-5 text-[#1D4ED8] dark:text-[#60A5FA]"
                aria-hidden="true"
              />
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                Builder Cockpit
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/60">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                Live Browser State
              </span>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Prioritized from your tracked deadlines, resume bullets, prep sheets, and attendance.
            </p>
          </div>

          {data.loaded && data.hasAnyData && (
            <button
              type="button"
              onClick={exportWorkspaceBackup}
              className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold bg-[#EFF6FF] dark:bg-slate-800 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 text-[#1D4ED8] dark:text-[#93C5FD] border border-[#BFDBFE] dark:border-slate-700 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Backup JSON</span>
            </button>
          )}
        </div>

        {/* Priority Next-Action Banner */}
        {data.loaded && (
          <Link
            href={data.nextAction.href}
            className={`group rounded-2xl border p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
              data.nextAction.urgent
                ? "bg-rose-50/70 dark:bg-rose-950/25 border-rose-200 dark:border-rose-900/60 hover:border-rose-400"
                : "bg-[#F0F6FF] dark:bg-blue-950/30 border-[#BFDBFE] dark:border-blue-900/60 hover:border-[#1D4ED8]"
            }`}
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div
                className={`mt-0.5 sm:mt-0 h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                  data.nextAction.urgent
                    ? "bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300"
                    : "bg-[#1D4ED8] text-white"
                }`}
              >
                <Zap className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA]">
                  {data.nextAction.urgent ? "Priority Alert" : "Suggested Next Move"}
                </p>
                <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">
                  {data.nextAction.label}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                  {data.nextAction.detail}
                </p>
              </div>
            </div>

            <span className="self-end sm:self-center shrink-0 inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
              <span>Jump in</span>
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </span>
          </Link>
        )}

        {/* 2x2 Actionable Module Lanes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* LANE 1: RADAR & EXAMS */}
          <div className="rounded-2xl border border-teal-200/80 dark:border-teal-900/50 border-l-4 border-l-teal-600 dark:border-l-teal-400 bg-slate-50/50 dark:bg-slate-900/50 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Radar className="w-4 h-4 text-teal-700 dark:text-teal-300" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
                    Deadlines &amp; Radar
                  </h3>
                </div>
                {data.clashCount > 0 ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                    {data.clashCount} clash
                  </span>
                ) : (
                  <span className="text-xs font-mono font-semibold text-teal-700 dark:text-teal-300">
                    {data.deadlineCount} active
                  </span>
                )}
              </div>

              {data.upcomingTimeline.length > 0 ? (
                <ul className="space-y-2">
                  {data.upcomingTimeline.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        className="flex items-center justify-between gap-2 rounded-xl bg-white dark:bg-[#111A2E] border border-slate-200/80 dark:border-slate-800 px-3 py-2 hover:border-teal-400 transition-colors"
                      >
                        <span className="text-xs font-semibold text-[#0F172A] dark:text-white truncate">
                          {item.title}
                        </span>
                        <span className="shrink-0 text-[11px] font-bold text-teal-700 dark:text-teal-300">
                          {item.dateLabel} ({item.daysLeft === 0 ? "today" : `${item.daysLeft}d`})
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  No tracked hackathons or exams yet. Bookmark events in Radar to get countdowns and exam-clash alerts here.
                </p>
              )}
            </div>

            <Link
              href="/radar"
              className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 dark:text-teal-300 hover:underline"
            >
              <span>Browse 75+ Hackathons</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          {/* LANE 2: RESUME STUDIO */}
          <div className="rounded-2xl border border-fuchsia-200/80 dark:border-fuchsia-900/50 border-l-4 border-l-fuchsia-600 dark:border-l-fuchsia-400 bg-slate-50/50 dark:bg-slate-900/50 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-fuchsia-700 dark:text-fuchsia-300" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
                    Resume Proof
                  </h3>
                </div>
                <span className="text-xs font-mono font-semibold text-fuchsia-700 dark:text-fuchsia-300">
                  {data.resumeCount} version{data.resumeCount === 1 ? "" : "s"}
                </span>
              </div>

              {data.activeResumeLabel ? (
                <div className="rounded-xl bg-white dark:bg-[#111A2E] border border-slate-200/80 dark:border-slate-800 p-3 space-y-2">
                  <p className="text-xs font-bold text-[#0F172A] dark:text-white truncate">
                    {data.activeResumeLabel}
                  </p>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      Clichés:{" "}
                      <strong
                        className={
                          data.clicheCount === 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }
                      >
                        {data.clicheCount}
                      </strong>
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      Metric lines:{" "}
                      <strong className="text-[#1D4ED8] dark:text-[#60A5FA]">
                        {data.metricLines}
                      </strong>
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Paste or upload your resume in Resume Studio to spot fluff buzzwords, add real metrics, and export an ATS PDF.
                </p>
              )}
            </div>

            <Link
              href="/resume"
              className="inline-flex items-center gap-1 text-xs font-bold text-fuchsia-700 dark:text-fuchsia-300 hover:underline"
            >
              <span>{data.activeResumeLabel ? "Edit & Export PDF" : "Roast My Resume"}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          {/* LANE 3: PREP & REPO DEFENSE */}
          <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/50 border-l-4 border-l-amber-500 dark:border-l-amber-400 bg-slate-50/50 dark:bg-slate-900/50 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
                    Prep &amp; Code Defense
                  </h3>
                </div>
                <span className="text-xs font-mono font-bold text-amber-700 dark:text-amber-300">
                  {data.prepPercent}%
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>
                    {data.prepDone} of {data.prepTotal} sheet items checked
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Terminal className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" aria-hidden="true" />
                    {data.grillSessions} drills
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-500 dark:bg-amber-400 transition-all duration-300"
                    style={{ width: `${data.prepPercent}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs font-bold">
              <Link
                href="/learn"
                className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 hover:underline"
              >
                <span>24-Hr Playbook &amp; Sheets</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/prep"
                className="inline-flex items-center gap-1 text-orange-700 dark:text-orange-300 hover:underline"
              >
                <span>Repo Defense</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* LANE 4: CAMPUS SURVIVAL */}
          <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 border-l-4 border-l-emerald-600 dark:border-l-emerald-400 bg-slate-50/50 dark:bg-slate-900/50 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
                    Campus Survival
                  </h3>
                </div>
                <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                  {data.subjectCount} subject{data.subjectCount === 1 ? "" : "s"}
                </span>
              </div>

              {data.attendanceAlerts.length > 0 ? (
                <ul className="space-y-2">
                  {data.attendanceAlerts.map((sub) => (
                    <li
                      key={sub.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white dark:bg-[#111A2E] border border-slate-200/80 dark:border-slate-800 px-3 py-2"
                    >
                      <span className="text-xs font-semibold text-[#0F172A] dark:text-white truncate">
                        {sub.name}
                      </span>
                      <span
                        className={`shrink-0 text-xs font-bold ${
                          sub.isDanger
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-emerald-700 dark:text-emerald-300"
                        }`}
                      >
                        {sub.pct.toFixed(0)}% &bull;{" "}
                        {sub.isDanger
                          ? `need ${sub.needToAttend}`
                          : `${sub.safeSkips} skips left`}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Track attendance safe skips, forecast SGPA/CGPA, catch exam clashes, and claim student dev perks.
                </p>
              )}
            </div>

            <Link
              href="/campus"
              className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline"
            >
              <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Open Campus Kit</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
