"use client";

import { useState } from "react";
import Link from "next/link";
import { ShieldCheck, Download, Check, Sparkles, AlertCircle } from "lucide-react";
import { exportWorkspaceBackup } from "@/lib/campus-helpers";

function triggerBackup(): { ok: boolean; message: string } {
  try {
    const testKey = "__proofum_storage_check__";
    window.localStorage.setItem(testKey, "1");
    window.localStorage.removeItem(testKey);
  } catch {
    return {
      ok: false,
      message: "Browser storage is blocked (private mode or restricted settings).",
    };
  }

  try {
    exportWorkspaceBackup();
    return { ok: true, message: "Backup downloaded (.json)" };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Could not export backup.",
    };
  }
}

export function HomeBackupButton() {
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const handleExport = () => {
    const res = triggerBackup();
    setStatus(res);
    window.setTimeout(() => setStatus(null), 4000);
  };

  return (
    <div className="inline-flex flex-col items-center gap-1.5">
      <button
        type="button"
        onClick={handleExport}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold bg-white/90 dark:bg-slate-900/90 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-200 border border-[#DBEAFE] dark:border-slate-700 shadow-2xs transition-colors cursor-pointer"
      >
        {status?.ok ? (
          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        ) : (
          <Download className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" aria-hidden="true" />
        )}
        <span>{status?.ok ? status.message : "Download my data"}</span>
      </button>
      {status && !status.ok && (
        <p role="status" className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
          {status.message}
        </p>
      )}
    </div>
  );
}

export function LocalPrivacyNotice({
  containerClass = "max-w-6xl mx-auto px-4",
  hasAi = false,
}: {
  containerClass?: string;
  hasAi?: boolean;
}) {
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const handleExport = () => {
    const res = triggerBackup();
    setStatus(res);
    window.setTimeout(() => setStatus(null), 4000);
  };

  return (
    <div className={`${containerClass} pt-4 print:hidden`}>
      <div className="rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-[#DBEAFE] dark:border-slate-800 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#0F172A] dark:text-slate-100">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span>Your data stays in this browser. Export a backup before clearing browser data.</span>
          </span>
          {hasAi && (
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <Sparkles className="w-3 h-3 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
              <span>AI tools only run when you click an explicit button.</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {status && !status.ok && (
            <span role="status" className="inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-300">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{status.message}</span>
            </span>
          )}
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold bg-[#EFF6FF] dark:bg-slate-800 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 text-[#1D4ED8] dark:text-[#93C5FD] transition-colors cursor-pointer"
          >
            {status?.ok ? (
              <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <Download className="w-3 h-3" aria-hidden="true" />
            )}
            <span>{status?.ok ? "Downloaded" : "Export backup"}</span>
          </button>
          <Link
            href="/privacy"
            className="font-medium text-slate-500 dark:text-slate-400 hover:text-[#1D4ED8] dark:hover:text-[#93C5FD] underline underline-offset-2"
          >
            Privacy
          </Link>
        </div>
      </div>
    </div>
  );
}
