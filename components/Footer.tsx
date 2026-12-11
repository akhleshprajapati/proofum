"use client";

import Link from "next/link";
import { ShieldCheck, Trash2, Download, ExternalLink } from "lucide-react";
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
    <footer className="border-t border-zinc-800/90 bg-zinc-950/90 mt-20 print:hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-zinc-800/80">
          {/* Column 1: Brand & Trust Posture */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 font-black text-sm">
                P
              </span>
              <span className="text-base font-black tracking-tight text-white">ProofOS</span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Zero-login student builder workspace for verified hackathons, anti-slop ATS resumes,
              GitHub repo defense drills, and campus survival tools.
            </p>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-medium text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              Local-First &bull; No User Database
            </div>
          </div>

          {/* Column 2: Workspace Modules */}
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-200">Workspace</h2>
            <ul className="space-y-2 text-xs text-zinc-400">
              <li>
                <Link href="/radar" className="hover:text-emerald-400 transition-colors">
                  Smart Hackathon Radar
                </Link>
              </li>
              <li>
                <Link href="/resume" className="hover:text-emerald-400 transition-colors">
                  Anti-Slop Resume Studio
                </Link>
              </li>
              <li>
                <Link href="/prep" className="hover:text-emerald-400 transition-colors">
                  Prep Hub &amp; Repo Griller
                </Link>
              </li>
              <li>
                <Link href="/campus" className="hover:text-emerald-400 transition-colors">
                  Campus Survival Kit
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Trust, Privacy & Transparency */}
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
              Trust &amp; Transparency
            </h2>
            <ul className="space-y-2 text-xs text-zinc-400">
              <li>
                <Link href="/privacy" className="hover:text-emerald-400 transition-colors">
                  Privacy Policy &amp; Data Flow
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-emerald-400 transition-colors">
                  About &amp; Disclaimers
                </Link>
              </li>
              <li>
                <a
                  href="https://github.com/akhleshprajapati/proofos"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-emerald-400 transition-colors"
                >
                  Open-Source Code (GitHub)
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/akhleshprajapati/proofos/issues"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-emerald-400 transition-colors"
                >
                  Report a Bug or Security Issue
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: User Data Controls */}
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
              Your Local Data
            </h2>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Your workspace stays in browser storage. Export a JSON copy anytime or wipe everything
              in one click.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={exportWorkspaceBackup}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                Backup JSON
              </button>
              <button
                type="button"
                onClick={handleWipeLocalData}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-red-950/60 border border-zinc-800 hover:border-red-500/40 text-zinc-400 hover:text-red-300 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Wipe Data
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Legal & Disclosure Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[11px] text-zinc-500">
          <p>
            &copy; 2026 ProofOS &bull; Independent open-source student project.
          </p>
          <p className="max-w-xl sm:text-right leading-relaxed">
            Opt-in AI features scrub emails &amp; phone numbers server-side before processing via
            NVIDIA NIM and public GitHub APIs.{" "}
            <Link href="/privacy" className="text-zinc-300 underline hover:text-emerald-400">
              Read full policy
            </Link>
            .
          </p>
        </div>
      </div>
    </footer>
  );
}
