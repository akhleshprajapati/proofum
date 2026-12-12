import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, CheckCircle2, BookOpen, Clock } from "lucide-react";

export const metadata: Metadata = {
  title: "About & Disclaimers — ProofOS",
  description:
    "Learn how ProofOS works: local-first student workspace, 12-hour hackathon aggregation, anti-slop ATS resume checks, repo defense drills, and usage disclaimers.",
  alternates: {
    canonical: "/about",
  },
};

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-[#F8FAFF] text-[#0F172A] animate-fade-up">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="space-y-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-[#1D4ED8] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to ProofOS Workspace
          </Link>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#0F172A]">
                About ProofOS
              </h1>
              <p className="text-xs text-slate-600 mt-1">
                Zero-login student builder platform &bull; Built for real proof of work
              </p>
            </div>
          </div>
        </div>

        {/* Mission */}
        <section className="rounded-2xl bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] p-6 space-y-3">
          <h2 className="text-lg font-bold text-[#0F172A]">What ProofOS Solves</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Students juggle scattered hackathon portals, bloated resume builders that output
            generic AI filler, unpracticed project defenses, and manual attendance spreadsheets.
            ProofOS combines all four workflows into a fast, account-free workspace you can open
            and use immediately.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-sm">
            <div className="p-4 rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] space-y-1">
              <h3 className="font-semibold text-[#0F172A]">Hackathon Radar (/radar)</h3>
              <p className="text-xs text-slate-600">
                Aggregates open hackathons from Devpost, Unstop, and Devfolio every 12 hours via
                GitHub Actions, with deadline countdowns and calendar exports.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] space-y-1">
              <h3 className="font-semibold text-[#0F172A]">Resume Studio (/resume)</h3>
              <p className="text-xs text-slate-600">
                Runs browser-side PDF/photo text extraction, local buzzword scoring, and opt-in
                AI resume roasting and ATS rewrites.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] space-y-1">
              <h3 className="font-semibold text-[#0F172A]">Repo Griller &amp; Prep (/prep)</h3>
              <p className="text-xs text-slate-600">
                Inspects public GitHub repositories or project notes to simulate skeptical
                hackathon judges and senior engineering interviewers.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] space-y-1">
              <h3 className="font-semibold text-[#0F172A]">Campus Survival (/campus)</h3>
              <p className="text-xs text-slate-600">
                Tracks safe-skip attendance buffers, SGPA/CGPA targets, exam-vs-hackathon date
                collisions, and verified student developer perks.
              </p>
            </div>
          </div>
        </section>

        {/* Architecture */}
        <section className="rounded-2xl bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#0F172A]">
            <Clock className="w-5 h-5 text-[#1D4ED8] shrink-0" />
            <h2 className="text-lg font-bold">Architecture &amp; Transparency</h2>
          </div>
          <ul className="space-y-2 text-sm text-slate-700">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
              <span>
                <strong>Local-first workspace:</strong> Personal workspace data lives in your
                browser&apos;s <code className="text-[#0F172A]">localStorage</code> with one-click
                JSON export and restore.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
              <span>
                <strong>Serverless AI guardrails:</strong> Opt-in AI endpoints enforce origin
                checks, 64 KB payload caps, rate limiting, and automated email/phone redaction
                before calling NVIDIA NIM.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
              <span>
                <strong>Strict scraper tagging:</strong> Tags such as Free Entry, No PPT Round,
                and degree eligibility are only applied when confirmed in source metadata;
                otherwise events display &ldquo;Check Eligibility.&rdquo;
              </span>
            </li>
          </ul>
        </section>

        {/* Disclaimers */}
        <section className="rounded-2xl bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#0F172A]">
            <ShieldCheck className="w-5 h-5 text-[#1D4ED8] shrink-0" />
            <h2 className="text-lg font-bold">Important Disclaimers</h2>
          </div>
          <ul className="list-disc pl-5 space-y-2 text-sm text-slate-600">
            <li>
              <strong>Hackathon details:</strong> Deadlines, entry fees, prize pools, and degree
              rules can change without notice. Always confirm final terms on the official host
              platform before registering.
            </li>
            <li>
              <strong>AI-generated feedback:</strong> Resume critiques, ATS rewrites, and repo
              interview drills are automated suggestions generated via NVIDIA NIM. Review all
              metrics, dates, and technical claims for accuracy before submitting applications.
            </li>
            <li>
              <strong>Campus calculations:</strong> Attendance buffers and SGPA/CGPA calculators
              are personal planning estimates and do not replace official university records.
            </li>
            <li>
              <strong>Non-affiliation:</strong> ProofOS is an independent open-source student
              project and is not affiliated with Devpost, Unstop, Devfolio, GitHub, or NVIDIA.
            </li>
          </ul>
        </section>

        {/* Links */}
        <div className="flex flex-wrap gap-3">
          <Link
            href="/privacy"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] border border-[#BFDBFE] transition-colors"
          >
            Read Privacy Policy
          </Link>
          <Link
            href="/changelog"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 text-[#0F172A] border border-[#BFDBFE] transition-colors"
          >
            View Changelog
          </Link>
          <a
            href="https://github.com/akhleshprajapati/proofos"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 text-[#0F172A] border border-[#BFDBFE] transition-colors"
          >
            View Source on GitHub
          </a>
        </div>
      </div>
    </main>
  );
}
