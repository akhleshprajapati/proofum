import type { Metadata } from "next";
import Link from "next/link";
import {
  Radar,
  FileCheck2,
  Terminal,
  GraduationCap,
  BookOpen,
  Users,
  Mail,
  ShieldCheck,
  History,
} from "lucide-react";

export const metadata: Metadata = {
  title: "About — Proofum",
  description:
    "What Proofum is, how each student module works, and independent project disclaimers.",
  alternates: {
    canonical: "/about",
  },
};

const MODULES = [
  {
    name: "Hackathon Radar",
    desc: "Live, filtered student hackathons with eligibility checks, skill-match scoring, and deadline reminders.",
    href: "/radar",
    icon: Radar,
  },
  {
    name: "Resume Studio",
    desc: "Client-side PDF/DOCX extraction, fluff detection, targeted bullet rewrites, and clean ATS PDF export.",
    href: "/resume",
    icon: FileCheck2,
  },
  {
    name: "Repo Studio",
    desc: "Public GitHub repository inspection, file-level walkthroughs, and viva/interview defense drills.",
    href: "/prep",
    icon: Terminal,
  },
  {
    name: "Prep & Quiz",
    desc: "24-hour sprint playbooks, structured technical prep sheets, and interactive quizzes (coming soon).",
    href: "/learn",
    icon: BookOpen,
  },
  {
    name: "Campus Kit",
    desc: "Attendance safety margin calculator, SGPA/CGPA forecaster, exam-clash tracker, and free student dev perks.",
    href: "/campus",
    icon: GraduationCap,
  },
  {
    name: "Find Teammates",
    desc: "Dedicated team matching and direct student chat for upcoming hackathons (coming soon).",
    href: "/teammates",
    icon: Users,
  },
];

export default function AboutPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      {/* Header */}
      <section className="rounded-3xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-7 sm:p-9 shadow-xs space-y-3">
        <p className="text-xs font-mono uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA] font-semibold">
          About Proofum
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
          One focused workspace for student builders.
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
          Proofum brings hackathon discovery, resume refinement, GitHub code defense, and semester planning into a fast, zero-login browser workspace. No accounts, no paywalls, and no unnecessary clutter.
        </p>
      </section>

      {/* Core Modules */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
          What is inside
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.name}
                href={mod.href}
                className="group rounded-2xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 hover:border-[#3B82F6] p-5 space-y-2 transition shadow-2xs"
              >
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-[#0F172A] dark:text-white group-hover:text-[#1D4ED8] dark:group-hover:text-[#60A5FA] transition-colors">
                    {mod.name}
                  </h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {mod.desc}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Principles & Disclaimers */}
      <section className="rounded-2xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-6 space-y-4">
        <h2 className="text-base font-bold text-[#0F172A] dark:text-white">
          Key Notes &amp; Disclaimers
        </h2>
        <ul className="space-y-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed list-disc pl-5">
          <li>
            <strong>Local-first storage:</strong> Resumes, bookmarks, prep progress, and campus logs stay in your browser&apos;s <code className="text-[#1D4ED8] dark:text-[#60A5FA]">localStorage</code>. Clearing browser data removes them unless you export a JSON backup from Settings.
          </li>
          <li>
            <strong>Verify AI output &amp; deadlines:</strong> AI feedback and scraped hackathon dates can occasionally be inaccurate. Always confirm official event portals and verify resume facts before submitting.
          </li>
          <li>
            <strong>Independent project:</strong> Proofum is built independently by <strong>Akhlesh Prajapati</strong> (All Rights Reserved) and is not affiliated with Devpost, Unstop, Devfolio, GitHub, or any university.
          </li>
        </ul>
      </section>

      {/* Contact & Links */}
      <section className="rounded-2xl bg-[#F8FAFF] dark:bg-slate-900/80 border border-[#DBEAFE] dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Developer Contact
          </p>
          <p className="text-sm font-bold text-[#0F172A] dark:text-white">
            AKHLESH PRAJAPATI
          </p>
          <a
            href="mailto:akhleshprajapati050@gmail.com"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline"
          >
            <Mail className="w-3.5 h-3.5" />
            akhleshprajapati050@gmail.com
          </a>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/privacy"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#EFF6FF] dark:bg-slate-800 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 text-[#1D4ED8] dark:text-[#93C5FD] border border-[#BFDBFE] dark:border-slate-700 transition"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Privacy &amp; Policy
          </Link>
          <Link
            href="/changelog"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-200 border border-[#DBEAFE] dark:border-slate-700 transition"
          >
            <History className="w-3.5 h-3.5" />
            Changelog
          </Link>
        </div>
      </section>
    </main>
  );
}
