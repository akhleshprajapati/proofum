import type { Metadata } from "next";
import Link from "next/link";
import {
  ShieldCheck,
  HardDrive,
  Cpu,
  BarChart3,
  AlertTriangle,
  Mail,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy & Policy — Proofum",
  description:
    "Clear breakdown of what stays in your browser, what opt-in AI features process, cookieless analytics, and how to export or delete your data.",
  alternates: {
    canonical: "/privacy",
  },
};

const AI_ROUTES = [
  {
    route: "/api/roast & /api/fix-resume",
    data: "Resume text you paste or extract locally. Emails and phone numbers are automatically scrubbed server-side before AI processing.",
  },
  {
    route: "/api/repo-explain & /api/grill",
    data: "Public GitHub repository URL and file snippets fetched from GitHub, plus any defense answers you submit.",
  },
  {
    route: "/api/prep-sheet",
    data: "Only the topic name and difficulty level you enter to generate a custom checklist.",
  },
  {
    route: "/api/community-hacks/autofill",
    data: "Public hackathon URLs or announcement text you paste to extract event details before submitting a community listing.",
  },
];

export default function PrivacyPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      {/* Header */}
      <section className="rounded-3xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-7 sm:p-9 shadow-xs space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
          <ShieldCheck className="w-3.5 h-3.5" />
          Last updated: December 13, 2026
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
          Privacy &amp; Policy
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
          Proofum requires no account and does not store your personal workspace on a central database. Here is exactly what stays on your device, what is counted anonymously, and what is sent when you trigger an AI tool.
        </p>
      </section>

      {/* 1. Local Storage */}
      <section className="rounded-2xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <HardDrive className="w-5 h-5 text-[#1D4ED8] dark:text-[#60A5FA]" />
          <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
            1. What Stays on Your Device
          </h2>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Your saved resumes, tracked hackathons, eligibility preferences, prep checklists, attendance records, GPA inputs, exam dates, and theme preference are stored locally inside your browser&apos;s <code className="text-[#1D4ED8] dark:text-[#60A5FA]">localStorage</code>. PDF and DOCX resume parsing also runs inside your browser without uploading raw files to a Proofum server.
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Only public local or college hackathons that you explicitly submit through <strong>Add Local / College Hack</strong> are stored in our shared Supabase database so other students can discover them. You can export a JSON backup or wipe all local workspace data at any time from <strong>Menu (☰) → Settings</strong>.
        </p>
      </section>

      {/* 2. Opt-In AI Processing */}
      <section className="rounded-2xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Cpu className="w-5 h-5 text-[#1D4ED8] dark:text-[#60A5FA]" />
          <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
            2. Opt-In AI &amp; Third-Party Processing
          </h2>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Nothing is sent to AI models while you browse. Data is transmitted only when you explicitly click an AI action button, processed transiently via <strong>NVIDIA NIM</strong> (and the public <strong>GitHub REST API</strong> for Repo Studio), and hosted on <strong>Vercel</strong> (which handles standard request logs and rate limiting):
        </p>
        <div className="space-y-3">
          {AI_ROUTES.map((item) => (
            <div
              key={item.route}
              className="rounded-xl bg-[#F8FAFF] dark:bg-slate-900/80 border border-[#DBEAFE] dark:border-slate-800 p-4 space-y-1"
            >
              <p className="text-xs font-mono font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
                {item.route}
              </p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {item.data}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Cookieless Traffic Analytics */}
      <section className="rounded-2xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <BarChart3 className="w-5 h-5 text-[#1D4ED8] dark:text-[#60A5FA]" />
          <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
            3. Cookieless Traffic Analytics
          </h2>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Proofum uses <strong>Vercel Web Analytics</strong> to count aggregate page views, popular tabs, referring websites, and broad country-level visits so we know which tools help students most. It runs completely without cookies, does not build personal profiles, and does not track you across other websites.
        </p>
      </section>

      {/* 4. PII & Usage Guidelines */}
      <section className="rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/50 p-6 space-y-2.5">
        <div className="flex items-center gap-2.5 text-amber-900 dark:text-amber-300">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <h2 className="text-base font-bold">
            4. Privacy Limits &amp; Responsible Use
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
          Automated scrubbing removes standard email addresses and phone numbers, but may not catch every personal identifier such as home addresses, student IDs, or private API keys. Never submit secrets, private credentials, or sensitive personal documents to AI tools.
        </p>
      </section>

      {/* 5. Ownership & Contact */}
      <section className="rounded-2xl bg-[#F8FAFF] dark:bg-slate-900/80 border border-[#DBEAFE] dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-[#0F172A] dark:text-white">
            Questions, Policy Concerns, or Takedowns
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Proofum is an independent student project by <strong>AKHLESH PRAJAPATI</strong> (All Rights Reserved).
          </p>
          <a
            href="mailto:akhleshprajapati050@gmail.com"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline pt-0.5"
          >
            <Mail className="w-3.5 h-3.5" />
            akhleshprajapati050@gmail.com
          </a>
        </div>

        <Link
          href="/about"
          className="inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-200 border border-[#DBEAFE] dark:border-slate-700 transition shrink-0"
        >
          Back to About
        </Link>
      </section>
    </main>
  );
}
