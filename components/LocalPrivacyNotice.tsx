import Link from "next/link";
import { ShieldCheck, Sparkles } from "lucide-react";

export function LocalPrivacyNotice({
  containerClass = "max-w-6xl mx-auto px-4",
  hasAi = false,
}: {
  containerClass?: string;
  hasAi?: boolean;
}) {
  return (
    <div className={`${containerClass} pt-4 print:hidden`}>
      <div className="rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-[#DBEAFE] dark:border-slate-800 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#0F172A] dark:text-slate-100">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span>Your data stays in this browser. Export a backup in Settings before clearing browser data.</span>
          </span>
          {hasAi && (
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <Sparkles className="w-3 h-3 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
              <span>AI tools only run when you click an explicit button.</span>
            </span>
          )}
        </div>

        <Link
          href="/privacy"
          className="font-medium text-slate-500 dark:text-slate-400 hover:text-[#1D4ED8] dark:hover:text-[#93C5FD] underline underline-offset-2 shrink-0"
        >
          Privacy
        </Link>
      </div>
    </div>
  );
}
