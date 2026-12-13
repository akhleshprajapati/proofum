import type { Metadata } from "next";
import Link from "next/link";
import { HomeBackupButton } from "@/components/LocalPrivacyNotice";
import {
  Radar,
  FileCheck2,
  Terminal,
  BookOpen,
  GraduationCap,
  Users,
  ArrowRight,
  Clock,
  Sparkles,
  Compass,
  LayoutDashboard,
  CheckCircle2,
  Timer,
  ShieldAlert,
} from "lucide-react";

const WORKSPACE_MODULES = [
  {
    href: "/radar",
    title: "Hackathon Radar",
    tag: "Opportunities",
    desc: "Discover filtered student hackathons, check eligibility fast, sort by skill match, and export deadlines.",
    icon: Radar,
    soon: false,
    cardClass:
      "border-teal-200/90 dark:border-teal-900/60 hover:border-teal-400 dark:hover:border-teal-500 bg-gradient-to-br from-teal-50/80 via-white to-white dark:from-teal-950/35 dark:via-[#111A2E] dark:to-[#111A2E]",
    iconClass:
      "bg-teal-100 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800/70",
    tagClass:
      "bg-teal-100/80 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300",
    ctaClass: "text-teal-700 dark:text-teal-300",
  },
  {
    href: "/resume",
    title: "Resume Studio",
    tag: "Career Proof",
    desc: "Extract PDF or DOCX locally, catch vague resume fluff, rewrite weak bullets, and export clean ATS PDFs.",
    icon: FileCheck2,
    soon: false,
    cardClass:
      "border-fuchsia-200/90 dark:border-fuchsia-900/60 hover:border-fuchsia-400 dark:hover:border-fuchsia-500 bg-gradient-to-br from-fuchsia-50/80 via-white to-white dark:from-fuchsia-950/35 dark:via-[#111A2E] dark:to-[#111A2E]",
    iconClass:
      "bg-fuchsia-100 dark:bg-fuchsia-950/80 text-fuchsia-700 dark:text-fuchsia-300 border border-fuchsia-200/80 dark:border-fuchsia-800/70",
    tagClass:
      "bg-fuchsia-100/80 dark:bg-fuchsia-950/70 text-fuchsia-700 dark:text-fuchsia-300",
    ctaClass: "text-fuchsia-700 dark:text-fuchsia-300",
  },
  {
    href: "/prep",
    title: "Repo Studio",
    tag: "Code Defense",
    desc: "Break down public GitHub repositories file by file and rehearse viva or judge Q&A with live grading.",
    icon: Terminal,
    soon: false,
    cardClass:
      "border-orange-200/90 dark:border-orange-900/60 hover:border-orange-400 dark:hover:border-orange-500 bg-gradient-to-br from-orange-50/80 via-white to-white dark:from-orange-950/35 dark:via-[#111A2E] dark:to-[#111A2E]",
    iconClass:
      "bg-orange-100 dark:bg-orange-950/80 text-orange-700 dark:text-orange-300 border border-orange-200/80 dark:border-orange-800/70",
    tagClass:
      "bg-orange-100/80 dark:bg-orange-950/70 text-orange-700 dark:text-orange-300",
    ctaClass: "text-orange-700 dark:text-orange-300",
  },
  {
    href: "/learn",
    title: "Prep & Quiz",
    tag: "Study Hub",
    desc: "Follow a 24-hour hackathon shipping playbook, track DSA & Core CS sheets, and take upcoming topic quizzes.",
    icon: BookOpen,
    soon: false,
    cardClass:
      "border-amber-200/90 dark:border-amber-900/60 hover:border-amber-400 dark:hover:border-amber-500 bg-gradient-to-br from-amber-50/80 via-white to-white dark:from-amber-950/30 dark:via-[#111A2E] dark:to-[#111A2E]",
    iconClass:
      "bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/70",
    tagClass:
      "bg-amber-100/80 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300",
    ctaClass: "text-amber-700 dark:text-amber-300",
  },
  {
    href: "/campus",
    title: "Campus Kit",
    tag: "Semester Tools",
    desc: "Protect your attendance margin, project SGPA & CGPA, spot exam clashes, and claim free student dev perks.",
    icon: GraduationCap,
    soon: false,
    cardClass:
      "border-emerald-200/90 dark:border-emerald-900/60 hover:border-emerald-400 dark:hover:border-emerald-500 bg-gradient-to-br from-emerald-50/80 via-white to-white dark:from-emerald-950/30 dark:via-[#111A2E] dark:to-[#111A2E]",
    iconClass:
      "bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/70",
    tagClass:
      "bg-emerald-100/80 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300",
    ctaClass: "text-emerald-700 dark:text-emerald-300",
  },
  {
    href: "/teammates",
    title: "Find Teammates",
    tag: "Squads",
    desc: "Match with student builders by tech stack and hackathon, talk directly, and confirm your squad in one place.",
    icon: Users,
    soon: true,
    cardClass:
      "border-rose-200/90 dark:border-rose-900/60 hover:border-rose-400 dark:hover:border-rose-500 bg-gradient-to-br from-rose-50/80 via-white to-white dark:from-rose-950/30 dark:via-[#111A2E] dark:to-[#111A2E]",
    iconClass:
      "bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/70",
    tagClass:
      "bg-rose-100/80 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300",
    ctaClass: "text-rose-700 dark:text-rose-300",
  },
];

const DASHBOARD_PREVIEW_TILES = [
  {
    label: "Upcoming Deadlines",
    detail: "Saved hackathons & exam dates in one timeline",
    icon: Timer,
  },
  {
    label: "Resume Readiness",
    detail: "Latest fluff score & top skill-match events",
    icon: FileCheck2,
  },
  {
    label: "Prep Progress",
    detail: "Completed sheets, 24-hr sprint & quiz streaks",
    icon: CheckCircle2,
  },
  {
    label: "Attendance Guard",
    detail: "Live buffer alerts across your semester subjects",
    icon: ShieldAlert,
  },
];

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

export default function HomePage() {
  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6">
      {/* ==================== SECTION 1: CLEAN CLASSY HERO ==================== */}
      <section className="min-h-[76vh] flex flex-col items-center justify-center text-center py-16 sm:py-24">
        <div className="animate-fade-up inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 border border-[#BFDBFE] dark:border-slate-700 text-xs font-semibold text-[#1D4ED8] dark:text-[#93C5FD] shadow-2xs mb-7">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Student Builder Workspace &bull; Zero Login</span>
        </div>

        <h1 className="animate-fade-up max-w-4xl text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#0F172A] dark:text-white leading-[1.08]">
          Find real opportunities.{" "}
          <span className="bg-gradient-to-r from-[#1D4ED8] via-[#2563EB] to-[#0EA5E9] dark:from-[#60A5FA] dark:via-[#93C5FD] dark:to-[#38BDF8] bg-clip-text text-transparent">
            Ship undeniable proof.
          </span>
        </h1>

        <p className="animate-fade-up-delay-1 mt-6 max-w-2xl text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
          Discover verified hackathons, sharpen your resume, defend your GitHub
          code, and manage semester survival—all in one clean browser workspace.
        </p>

        <div className="animate-fade-up-delay-2 mt-9 flex flex-wrap items-center justify-center gap-3.5">
          <Link
            href="/radar"
            className="group inline-flex items-center gap-2 px-6 py-3.5 rounded-full text-sm font-semibold bg-[#1D4ED8] hover:bg-[#0F172A] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] text-white shadow-[0_10px_24px_-8px_rgba(29,78,216,0.5)] transition-all duration-200 hover:-translate-y-0.5"
          >
            <span>Explore Hackathons</span>
            <ArrowRight
              className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>

          <Link
            href="/prep"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full text-sm font-semibold bg-white/95 dark:bg-slate-900 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 text-[#0F172A] dark:text-white border border-[#BFDBFE] dark:border-slate-700 transition-all duration-200 hover:-translate-y-0.5 shadow-2xs"
          >
            <Compass className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" aria-hidden="true" />
            <span>Inspect a GitHub Repo</span>
          </Link>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <span>Free for students</span>
          <span aria-hidden="true" className="hidden sm:inline text-slate-300 dark:text-slate-700">
            &bull;
          </span>
          <span>Saved privately in your browser</span>
          <span aria-hidden="true" className="hidden sm:inline text-slate-300 dark:text-slate-700">
            &bull;
          </span>
          <span>No account required</span>
        </div>

        <div className="mt-5">
          <HomeBackupButton />
        </div>

        <a
          href="#modules"
          className="mt-12 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors"
        >
          <span>Scroll to explore modules</span>
          <span aria-hidden="true">&darr;</span>
        </a>
      </section>

      {/* ==================== SECTION 2: COLOR-CODED MODULES ==================== */}
      <section id="modules" className="py-12 sm:py-16 scroll-mt-20 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-mono uppercase tracking-widest text-[#1D4ED8] dark:text-[#60A5FA] font-semibold">
              Workspace Modules
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
              Everything you need, cleanly organized
            </h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md">
            Jump straight into any tool below—each module works independently and stays synced in your browser.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {WORKSPACE_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.href}
                href={mod.href}
                className={`group relative rounded-3xl border p-6 flex flex-col justify-between gap-6 transition-all duration-200 hover:-translate-y-1 shadow-2xs hover:shadow-md ${mod.cardClass}`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className={`h-11 w-11 rounded-2xl flex items-center justify-center ${mod.iconClass}`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${mod.tagClass}`}
                      >
                        {mod.tag}
                      </span>
                      {mod.soon && (
                        <span className="px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide bg-slate-900 dark:bg-rose-600 text-white">
                          Soon
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">
                      {mod.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {mod.desc}
                    </p>
                  </div>
                </div>

                <div
                  className={`inline-flex items-center gap-1.5 text-xs font-bold ${mod.ctaClass}`}
                >
                  <span>{mod.soon ? "Preview upcoming module" : `Open ${mod.title}`}</span>
                  <ArrowRight
                    className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ==================== SECTION 3: DASHBOARD (COMING SOON) ==================== */}
      <section className="py-12 sm:py-16">
        <div className="rounded-3xl bg-white/95 dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-7 sm:p-10 shadow-xs space-y-7">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900/60 text-[#1D4ED8] dark:text-[#93C5FD] text-xs font-semibold">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Coming Soon</span>
              </div>
              <div className="flex items-center gap-2.5">
                <LayoutDashboard
                  className="w-6 h-6 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0"
                  aria-hidden="true"
                />
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                  Personal Builder Dashboard
                </h2>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                A single command view combining your saved hackathon deadlines,
                resume match readiness, prep sheet progress, and attendance alerts—all
                generated locally from your workspace.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {DASHBOARD_PREVIEW_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <div
                  key={tile.label}
                  className="rounded-2xl bg-[#F8FAFF] dark:bg-slate-900/70 border border-dashed border-[#BFDBFE] dark:border-slate-700 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <Icon
                      className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]"
                      aria-hidden="true"
                    />
                    <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Planned
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#0F172A] dark:text-white">
                    {tile.label}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {tile.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
}
