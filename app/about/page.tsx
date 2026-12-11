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
    <main className="min-h-screen bg-[#09090b] text-zinc-100">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="space-y-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-emerald-400 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to ProofOS Workspace
          </Link>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                About ProofOS
              </h1>
              <p className="text-xs text-zinc-400 mt-1">
                Zero-login student builder platform &bull; Built for real proof of work
              </p>
            </div>
          </div>
        </div>

        {/* Mission */}
        <section className="rounded-2xl bg-zinc-900/75 border border-zinc-800 p-6 space-y-3">
          <h2 className="text-lg font-bold text-white">What ProofOS Solves</h2>
          <p className="text-sm text-zinc-300 leading-relaxed">
            Students juggle scattered hackathon portals, bloated resume builders that output
            generic AI filler, unpracticed project defenses, and manual attendance spreadsheets.
            ProofOS combines all four workflows into a fast, account-free workspace you can open
            and use immediately.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-sm">
            <div className="p-4 rounded-xl bg-zinc-950/70 border border-zinc-800 space-y-1">
              <h3 className="font-semibold text-white">Hackathon Radar (/radar)</h3>
              <p className="text-xs text-zinc-400">
                Aggregates open hackathons from Devpost, Unstop, and Devfolio every 12 hours via
                GitHub Actions, with deadline countdowns and calendar exports.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-zinc-950/70 border border-zinc-800 space-y-1">
              <h3 className="font-semibold text-white">Resume Studio (/resume)</h3>
              <p className="text-xs text-zinc-400">
                Runs browser-side PDF/photo text extraction, local buzzword scoring, and opt-in
                AI resume roasting and ATS rewrites.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-zinc-950/70 border border-zinc-800 space-y-1">
              <h3 className="font-semibold text-white">Repo Griller &amp; Prep (/prep)</h3>
              <p className="text-xs text-zinc-400">
                Inspects public GitHub repositories or project notes to simulate skeptical
                hackathon judges and senior engineering interviewers.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-zinc-950/70 border border-zinc-800 space-y-1">
              <h3 className="font-semibold text-white">Campus Survival (/campus)</h3>
              <p className="text-xs text-zinc-400">
                Tracks safe-skip attendance buffers, SGPA/CGPA targets, exam-vs-hackathon date
                collisions, and verified student developer perks.
              </p>
            </div>
          </div>
        </section>

        {/* Architecture */}
        <section className="rounded-2xl bg-zinc-900/75 border border-zinc-800 p-6 space-y-3">
          <div className="flex items-center gap-2 text-white">
            <Clock className="w-5 h-5 text-emerald-400 shrink-0" />
            <h2 className="text-lg font-bold">Architecture &amp; Transparency</h2>
          </div>
          <ul className="space-y-2 text-sm text-zinc-300">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>Local-first workspace:</strong> Personal workspace data lives in your
                browser&apos;s <code className="text-zinc-200">localStorage</code> with one-click
                JSON export and restore.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>Serverless AI guardrails:</strong> Opt-in AI endpoints enforce origin
                checks, 64 KB payload caps, rate limiting, and automated email/phone redaction
                before calling NVIDIA NIM.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>Strict scraper tagging:</strong> Tags such as Free Entry, No PPT Round,
                and degree eligibility are only applied when confirmed in source metadata;
                otherwise events display &ldquo;Check Eligibility.&rdquo;
              </span>
            </li>
          </ul>
        </section>

        {/* Disclaimers */}
        <section className="rounded-2xl bg-zinc-900/75 border border-zinc-800 p-6 space-y-3">
          <div className="flex items-center gap-2 text-white">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            <h2 className="text-lg font-bold">Important Disclaimers</h2>
          </div>
          <ul className="list-disc pl-5 space-y-2 text-sm text-zinc-400">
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
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 transition-colors"
          >
            Read Privacy Policy
          </Link>
          <a
            href="https://github.com/akhleshprajapati/proofos"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-zinc-800 hover:bg-zinc-700 text-white border border-zinc-700 transition-colors"
          >
            View Source on GitHub
          </a>
        </div>
      </div>
    </main>
  );
}
