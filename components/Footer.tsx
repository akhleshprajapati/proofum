"use client";

import Link from "next/link";
import { Trash2, Shield } from "lucide-react";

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
    <footer className="border-t border-zinc-800/80 mt-16 py-6 text-xs text-zinc-500 print:hidden">
      <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="flex items-start gap-2 leading-relaxed">
            <Shield className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              <strong className="text-zinc-300">Local-First Privacy:</strong> Workspace data stays in your browser.
              Opt-in AI features scrub emails &amp; phone numbers before sending text to NVIDIA NIM (and public GitHub URLs to the GitHub API).
            </span>
          </p>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4 pl-6 text-zinc-400">
            <Link href="/privacy" className="hover:text-emerald-400 transition-colors">
              Privacy Policy
            </Link>
            <Link href="/about" className="hover:text-emerald-400 transition-colors">
              About &amp; Disclaimers
            </Link>
            <a
              href="https://github.com/akhleshprajapati/proofos"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-emerald-400 transition-colors"
            >
              GitHub Source
            </a>
          </nav>
        </div>

        <button
          type="button"
          onClick={handleWipeLocalData}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-red-950/50 border border-zinc-800 hover:border-red-500/40 text-zinc-400 hover:text-red-300 transition cursor-pointer shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Wipe Local Data
        </button>
      </div>
    </footer>
  );
}
