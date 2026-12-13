"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Download, X } from "lucide-react";
import {
  probeLocalStorage,
  STORAGE_ERROR_EVENT,
  type StorageErrorReason,
} from "@/lib/safe-storage";
import { exportWorkspaceBackup } from "@/lib/campus-helpers";

export default function StorageStatusBanner() {
  const [reason, setReason] = useState<StorageErrorReason | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const check = probeLocalStorage();
    if (!check.ok && check.reason) {
      setReason(check.reason);
    }

    const onError = (event: Event) => {
      const custom = event as CustomEvent<{ reason?: StorageErrorReason }>;
      if (custom.detail?.reason) {
        setReason(custom.detail.reason);
        setDismissed(false);
      }
    };

    window.addEventListener(STORAGE_ERROR_EVENT, onError);
    return () => window.removeEventListener(STORAGE_ERROR_EVENT, onError);
  }, []);

  if (!reason || dismissed) return null;

  const isQuota = reason === "quota";

  return (
    <div role="alert" className="max-w-6xl mx-auto px-4 pt-3 print:hidden">
      <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950 dark:text-amber-100">
        <div className="flex items-start gap-2.5">
          <AlertTriangle
            className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            <strong className="font-semibold">
              {isQuota ? "Browser storage is full." : "Browser storage is unavailable."}
            </strong>{" "}
            {isQuota
              ? "Recent edits could not be saved because localStorage reached its limit. Export a backup and clear old resume versions or tracks to free space."
              : "Your browser is blocking localStorage (common in strict private browsing). Proofum still works, but changes will not persist after closing this tab."}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isQuota && (
            <button
              type="button"
              onClick={() => {
                try {
                  exportWorkspaceBackup();
                } catch {
                  // Ignore if export also fails
                }
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-semibold bg-amber-200/80 dark:bg-amber-900 hover:bg-amber-300 dark:hover:bg-amber-800 text-amber-950 dark:text-amber-50 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export backup</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss storage warning"
            className="p-1.5 rounded-lg hover:bg-amber-200/70 dark:hover:bg-amber-900/70 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
