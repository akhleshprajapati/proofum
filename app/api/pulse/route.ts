import { NextRequest, NextResponse } from "next/server";
import { checkOrigin, fetchWithTimeout, readJsonBody } from "@/lib/api-guard";

const RATE_WINDOW_MS = 5 * 60 * 1000;
const MAX_PINGS_PER_WINDOW = 35;
const pingTracker = new Map<string, number[]>();

function getSupabaseConfig() {
  const rawUrl = process.env.SUPABASE_URL?.trim() || "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  const baseUrl = rawUrl.replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "");
  if (!baseUrl || !key) return null;
  return { baseUrl, key };
}

function buildHeaders(
  key: string,
  extra?: Record<string, string>
): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: key,
    ...extra,
  };
  if (key.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (pingTracker.get(ip) || []).filter(
    (ts) => now - ts < RATE_WINDOW_MS
  );
  if (recent.length >= MAX_PINGS_PER_WINDOW) {
    pingTracker.set(ip, recent);
    return true;
  }
  recent.push(now);
  pingTracker.set(ip, recent);
  return false;
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== "string") return "";
  return val.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

export async function POST(req: NextRequest) {
  if (!checkOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }

  const cfg = getSupabaseConfig();
  if (!cfg) {
    return NextResponse.json({
      activeCount: 1,
      activeIds: [],
      openSquadsCount: 0,
    });
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return NextResponse.json({ error: "Too many pings." }, { status: 429 });
  }

  const parsed = await readJsonBody<Record<string, unknown>>(req);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const builderId = cleanText(parsed.data.builderId, 64);
  const displayName = cleanText(parsed.data.displayName, 40) || null;
  const currentPage = cleanText(parsed.data.page, 40) || "/";

  if (builderId.length < 6) {
    return NextResponse.json({ error: "Invalid builder ID." }, { status: 400 });
  }

  const nowIso = new Date().toISOString();
  const cutoffIso = new Date(Date.now() - 2 * 60 * 1000).toISOString();

  try {
    // 1. Upsert caller's heartbeat
    await fetchWithTimeout(
      `${cfg.baseUrl}/rest/v1/builder_presence?on_conflict=builder_id`,
      {
        method: "POST",
        headers: buildHeaders(cfg.key, {
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=minimal",
        }),
        body: JSON.stringify({
          builder_id: builderId,
          display_name: displayName,
          current_page: currentPage,
          last_seen: nowIso,
        }),
      },
      8000
    );

    // 2. Fetch active builders (last 2 min) and open squad rooms in parallel
    const [activeRes, squadsRes] = await Promise.all([
      fetchWithTimeout(
        `${cfg.baseUrl}/rest/v1/builder_presence?last_seen=gte.${encodeURIComponent(cutoffIso)}&select=builder_id&limit=50`,
        { headers: buildHeaders(cfg.key), cache: "no-store" },
        8000
      ),
      fetchWithTimeout(
        `${cfg.baseUrl}/rest/v1/squad_threads?status=eq.open&select=id&limit=50`,
        { headers: buildHeaders(cfg.key), cache: "no-store" },
        8000
      ),
    ]);

    const activeRows = activeRes.ok
      ? ((await activeRes.json()) as { builder_id: string }[])
      : [];
    const squadRows = squadsRes.ok
      ? ((await squadsRes.json()) as { id: string }[])
      : [];

    const activeIds = Array.from(
      new Set(
        (Array.isArray(activeRows) ? activeRows : [])
          .map((r) => r.builder_id)
          .filter(Boolean)
      )
    );

    if (!activeIds.includes(builderId)) {
      activeIds.push(builderId);
    }

    return NextResponse.json({
      activeCount: Math.max(1, activeIds.length),
      activeIds,
      openSquadsCount: Array.isArray(squadRows) ? squadRows.length : 0,
    });
  } catch {
    return NextResponse.json({
      activeCount: 1,
      activeIds: [builderId],
      openSquadsCount: 0,
    });
  }
}
