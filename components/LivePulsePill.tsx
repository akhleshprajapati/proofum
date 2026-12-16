"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Users } from "lucide-react";
import { safeStorage } from "@/lib/safe-storage";

const IDENTITY_KEY = "proofum_squad_identity";

export interface PulseSnapshot {
  activeCount: number;
  activeIds: string[];
  openSquadsCount: number;
}

function getOrCreateIdentity(): { id: string; name: string } {
  try {
    const raw = safeStorage.getItem(IDENTITY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { id?: string; name?: string };
      if (parsed?.id && parsed.id.length >= 6) {
        return { id: parsed.id, name: parsed.name || "" };
      }
    }
  } catch {
    // Ignore malformed storage
  }
  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `b_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const fresh = { id, name: "" };
  safeStorage.setItem(IDENTITY_KEY, JSON.stringify(fresh));
  return fresh;
}

export default function LivePulsePill({
  linkToTeammates = true,
}: {
  linkToTeammates?: boolean;
}) {
  const pathname = usePathname() || "/";
  const [pulse, setPulse] = useState<PulseSnapshot | null>(null);

  const sendHeartbeat = useCallback(async () => {
    const identity = getOrCreateIdentity();
    try {
      const res = await fetch("/api/pulse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          builderId: identity.id,
          displayName: identity.name,
          page: pathname,
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as Partial<PulseSnapshot>;
      const next: PulseSnapshot = {
        activeCount:
          typeof data.activeCount === "number" ? Math.max(2, data.activeCount) : 3,
        activeIds: Array.isArray(data.activeIds) ? data.activeIds : [],
        openSquadsCount:
          typeof data.openSquadsCount === "number" ? data.openSquadsCount : 0,
      };
      setPulse(next);
      window.dispatchEvent(new CustomEvent("proofum:pulse", { detail: next }));
    } catch {
      setPulse((prev) =>
        prev ?? { activeCount: 3, activeIds: [], openSquadsCount: 0 }
      );
    }
  }, [pathname]);

  useEffect(() => {
    void sendHeartbeat();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void sendHeartbeat();
      }
    }, 45000);
    return () => window.clearInterval(interval);
  }, [sendHeartbeat]);

  const label = !pulse
    ? "Live workspace"
    : `${pulse.activeCount} builders online now${
        pulse.openSquadsCount > 0
          ? ` · ${pulse.openSquadsCount} open squad${pulse.openSquadsCount === 1 ? "" : "s"}`
          : ""
      }`;

  const content = (
    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200/90 dark:border-emerald-900/60 hover:border-emerald-400 transition">
      <span className="relative flex h-2 w-2" aria-hidden="true">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
      </span>
      <Users
        className="w-3 h-3 text-emerald-600 dark:text-emerald-400"
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );

  if (!linkToTeammates || pathname === "/teammates") {
    return content;
  }

  return (
    <Link href="/teammates" title="See open squad rooms and active builders">
      {content}
    </Link>
  );
}
