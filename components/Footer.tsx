"use client";

import Link from "next/link";
import { ShieldCheck, Trash2, Download, ExternalLink, Lock } from "lucide-react";
import { exportWorkspaceBackup } from "@/lib/campus-helpers";

export default function Footer() {
  function handleWipeLocalData() {
    const ok = window.confirm(
      "Wipe all ProofOS data saved in this browser (resumes, tracked hackathons, prep progress, campus logs)? This cannot be undone."
    );
    if (!ok) return;

    const keysToDelete: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith("proofos_")) keysToDelete.push(key);
    }
    keysToDelete.forEach((k) => localStorage.removeItem(k));
    window.location.reload();
  }

  return (
    <footer className="relative overflow-hidden bg-[#0B1120] text-slate-300 border-t border-[#1E3A8A]/50 mt-24 pb-20 md:pb-0 print:hidden">
      {/* Subtle Top Horizon Highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#3B82F6]/70 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[640px] h-48 rounded-full bg-[#1D4ED8]/15 blur-3xl"
      />

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-slate-800/90">
          {/* Column 1: Brand & Security Posture */}
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-lg bg-gradient-to-br from-[#1D4ED8] to-[#3B82F6] text-white flex items-center justify-center font-mono text-xs font-bold shadow-sm">
                P/
              </span>
              <span className="text-base font-bold tracking-tight text-white">
                Proof<span className="text-[#93C5FD]">OS</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Zero-login engineering workspace for verified hackathons, anti-slop ATS resumes,
              GitHub defense drills, and semester utilities.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/90 border border-slate-700/80 text-[11px] font-semibold text-[#93C5FD]">
              <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              Local-First &bull; Zero User DB
            </div>
          </div>

          {/* Column 2: Workspace Modules */}
          <div className="space-y-3.5">
            <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
              Workspace
            </h2>
            <ul className="space-y-2.5 text-xs text-slate-300">
              <li>
                <Link href="/radar" className="hover:text-[#93C5FD] transition-colors">
                  Smart Hackathon Radar
                </Link>
              </li>
              <li>
                <Link href="/resume" className="hover:text-[#93C5FD] transition-colors">
                  Anti-Slop Resume Studio
                </Link>
              </li>
              <li>
                <Link href="/prep" className="hover:text-[#93C5FD] transition-colors">
                  Repo Studio &amp; Prep
                </Link>
              </li>
              <li>
                <Link href="/campus" className="hover:text-[#93C5FD] transition-colors">
                  Campus Survival Kit
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Trust & Transparency */}
          <div className="space-y-3.5">
            <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
              Trust &amp; Source
            </h2>
            <ul className="space-y-2.5 text-xs text-slate-300">
              <li>
                <Link href="/privacy" className="hover:text-[#93C5FD] transition-colors">
                  Privacy Policy &amp; Data Flow
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[#93C5FD] transition-colors">
                  About &amp; Disclaimers
                </Link>
              </li>
              <li>
                <a
                  href="https://github.com/akhleshprajapati/proofos"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#93C5FD] transition-colors"
                >
                  Open-Source Code (GitHub)
                  <ExternalLink className="w-3 h-3 text-slate-500" />
                </a>
              </li>
              <li>
                <Link
                  href="/changelog"
                  className="text-slate-300 hover:text-white transition-colors"
                >
                  Changelog
                </Link>
              </li>
              <li>
                <a
                  href="https://github.com/akhleshprajapati/proofos/issues"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#93C5FD] transition-colors"
                >
                  Report a Security Issue
                  <ExternalLink className="w-3 h-3 text-slate-500" />
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: User Data Sovereignty */}
          <div className="space-y-3.5">
            <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
              Your Local Data
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Your workspace stays inside browser storage. Export a JSON copy anytime or wipe
              everything cleanly.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={exportWorkspaceBackup}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-[#1D4ED8] border border-slate-700 hover:border-[#3B82F6] text-slate-100 transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#93C5FD]" />
                Backup JSON
              </button>
              <button
                type="button"
                onClick={handleWipeLocalData}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900/70 hover:bg-red-950/70 border border-slate-800 hover:border-red-500/40 text-slate-400 hover:text-red-300 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Wipe Data
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Legal & PII Disclosure Strip */}
        <div className="pt-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[11px] text-slate-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <p>&copy; 2026 ProofOS &bull; Independent open-source student project.</p>
          </div>
          <p className="max-w-xl sm:text-right leading-relaxed text-slate-400">
            Opt-in AI features scrub emails &amp; phone numbers server-side before processing via
            NVIDIA NIM and public GitHub APIs.{" "}
            <Link
              href="/privacy"
              className="text-[#93C5FD] font-medium underline underline-offset-2 hover:text-white"
            >
              Read full policy
            </Link>
            .
          </p>
        </div>
      </div>
    </footer>
  );
}
