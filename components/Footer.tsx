import Link from "next/link";
import { Mail } from "lucide-react";

export default function Footer() {
  return (
    <footer className="relative overflow-hidden bg-[#0B1120] text-slate-300 border-t border-slate-800/90 mt-20 pb-20 lg:pb-0 print:hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#3B82F6]/60 to-transparent"
      />

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8 pb-10 border-b border-slate-800/80">
          {/* Brand & Developer Contact */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-lg bg-gradient-to-br from-[#1D4ED8] to-[#3B82F6] text-white flex items-center justify-center font-mono text-xs font-bold shadow-sm">
                P/
              </span>
              <span className="text-base font-bold tracking-tight text-white">
                Proof<span className="text-[#93C5FD]">OS</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
              Local-first student workspace for hackathons, resumes, repository prep, and campus tools.
            </p>
            <div className="pt-1 space-y-1 text-xs">
              <p className="font-semibold text-slate-200 tracking-wide">
                AKHLESH PRAJAPATI
              </p>
              <a
                href="mailto:akhleshprajapati050@gmail.com"
                className="inline-flex items-center gap-1.5 text-[#93C5FD] hover:text-white transition-colors"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>akhleshprajapati050@gmail.com</span>
              </a>
            </div>
          </div>

          {/* Workspace */}
          <div className="space-y-3">
            <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
              Workspace
            </h2>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-slate-300">
              <li>
                <Link href="/radar" className="hover:text-[#93C5FD] transition-colors">
                  Hackathon Radar
                </Link>
              </li>
              <li>
                <Link href="/resume" className="hover:text-[#93C5FD] transition-colors">
                  Resume Studio
                </Link>
              </li>
              <li>
                <Link href="/prep" className="hover:text-[#93C5FD] transition-colors">
                  Repo Studio
                </Link>
              </li>
              <li>
                <Link href="/learn" className="hover:text-[#93C5FD] transition-colors">
                  Prep &amp; Quiz
                </Link>
              </li>
              <li>
                <Link href="/campus" className="hover:text-[#93C5FD] transition-colors">
                  Campus Kit
                </Link>
              </li>
              <li>
                <Link href="/teammates" className="hover:text-[#93C5FD] transition-colors">
                  Find Teammates
                </Link>
              </li>
            </ul>
          </div>

          {/* Information */}
          <div className="space-y-3">
            <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
              Information
            </h2>
            <ul className="space-y-2 text-xs text-slate-300">
              <li>
                <Link href="/about" className="hover:text-[#93C5FD] transition-colors">
                  About
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[#93C5FD] transition-colors">
                  Privacy &amp; Policy
                </Link>
              </li>
              <li>
                <Link href="/changelog" className="hover:text-[#93C5FD] transition-colors">
                  Changelog
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-slate-400">
          <p>&copy; 2026 ProofOS &bull; All rights reserved.</p>
          <p>Zero login &bull; Saved locally in your browser</p>
        </div>
      </div>
    </footer>
  );
}
