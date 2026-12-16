import crypto from "crypto";
import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { checkOrigin, fetchWithTimeout, readJsonBody } from "@/lib/api-guard";
import type { HackathonEvent } from "@/lib/radar-helpers";

const ALLOWED_TAGS = new Set([
  "free_entry",
  "resume_required",
  "no_ppt",
  "ppi_hiring",
  "beginner",
  "travel_covered",
]);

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

function authorizeAdmin(req: NextRequest): boolean {
  const expected = process.env.ADMIN_SECRET?.trim() || "";
  if (expected.length < 8) return false;
  const provided = req.headers.get("x-admin-secret")?.trim() || "";
  if (!provided) return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function readStaticEvents(): HackathonEvent[] {
  try {
    const filePath = path.join(process.cwd(), "public", "hackathons.json");
    if (!fs.existsSync(filePath)) return [];
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return Array.isArray(parsed) ? (parsed as HackathonEvent[]) : [];
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  if (!authorizeAdmin(req)) {
    return NextResponse.json({ error: "Invalid admin secret." }, { status: 401 });
  }

  const cfg = getSupabaseConfig();
  if (!cfg) {
    return NextResponse.json(
      { error: "Supabase environment variables missing." },
      { status: 503 }
    );
  }

  const [commRes, ovRes] = await Promise.all([
    fetchWithTimeout(
      `${cfg.baseUrl}/rest/v1/community_hackathons?select=id,title,organizer,city,mode,deadline,prize,skills,url,tags,description,verification_status,ai_score,ai_reason,created_at&order=created_at.desc&limit=200`,
      { headers: buildHeaders(cfg.key), cache: "no-store" },
      10000
    ),
    fetchWithTimeout(
      `${cfg.baseUrl}/rest/v1/radar_overrides?select=event_id,hidden,dev_verified,edited_fields,updated_at&limit=500`,
      { headers: buildHeaders(cfg.key), cache: "no-store" },
      10000
    ),
  ]);

  const community = commRes.ok ? await commRes.json() : [];
  const overrides = ovRes.ok ? await ovRes.json() : [];
  const synced = readStaticEvents();

  return NextResponse.json({
    community: Array.isArray(community) ? community : [],
    overrides: Array.isArray(overrides) ? overrides : [],
    synced,
  });
}

export async function POST(req: NextRequest) {
  if (!checkOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }
  if (!authorizeAdmin(req)) {
    return NextResponse.json({ error: "Invalid admin secret." }, { status: 401 });
  }

  const cfg = getSupabaseConfig();
  if (!cfg) {
    return NextResponse.json(
      { error: "Supabase environment variables missing." },
      { status: 503 }
    );
  }

  const parsed = await readJsonBody<Record<string, unknown>>(req);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const body = parsed.data;
  const action = String(body.action || "");

  // 1. Update or delete a community submission
  if (action === "update_community") {
    const id = String(body.id || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Missing submission id." }, { status: 400 });
    }

    const patch: Record<string, unknown> = {
      reviewed_at: new Date().toISOString(),
    };
    if (typeof body.verificationStatus === "string") {
      patch.verification_status = body.verificationStatus;
    }
    if (typeof body.title === "string" && body.title.trim()) {
      patch.title = body.title.trim().slice(0, 120);
    }
    if (typeof body.organizer === "string" && body.organizer.trim()) {
      patch.organizer = body.organizer.trim().slice(0, 80);
    }
    if (typeof body.city === "string" && body.city.trim()) {
      patch.city = body.city.trim().slice(0, 80);
    }
    if (typeof body.deadline === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.deadline)) {
      patch.deadline = body.deadline;
    }
    if (typeof body.prize === "string" && body.prize.trim()) {
      patch.prize = body.prize.trim().slice(0, 100);
    }
    if (typeof body.aiReason === "string") {
      patch.ai_reason = body.aiReason.trim().slice(0, 240);
    }
    if (Array.isArray(body.tags)) {
      patch.tags = Array.from(
        new Set(
          body.tags
            .filter((t): t is string => typeof t === "string")
            .map((t) => t.trim())
            .filter((t) => ALLOWED_TAGS.has(t))
        )
      );
    }

    const res = await fetchWithTimeout(
      `${cfg.baseUrl}/rest/v1/community_hackathons?id=eq.${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: buildHeaders(cfg.key, {
          "Content-Type": "application/json",
          Prefer: "return=representation",
        }),
        body: JSON.stringify(patch),
      },
      10000
    );

    if (!res.ok) {
      return NextResponse.json(
        { error: "Failed to update community hackathon." },
        { status: 502 }
      );
    }

    const rows = await res.json();
    return NextResponse.json({ row: Array.isArray(rows) ? rows[0] : null });
  }

  if (action === "delete_community") {
    const id = String(body.id || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Missing submission id." }, { status: 400 });
    }

    await fetchWithTimeout(
      `${cfg.baseUrl}/rest/v1/community_hackathons?id=eq.${encodeURIComponent(id)}`,
      { method: "DELETE", headers: buildHeaders(cfg.key) },
      10000
    );
    return NextResponse.json({ deleted: true, id });
  }

  // 2. Upsert override for synced hackathons.json events
  if (action === "upsert_override") {
    const eventId = String(body.eventId || "").trim();
    if (!eventId) {
      return NextResponse.json({ error: "Missing eventId." }, { status: 400 });
    }

    const editedFields =
      body.editedFields && typeof body.editedFields === "object"
        ? (body.editedFields as Record<string, unknown>)
        : {};

    const res = await fetchWithTimeout(
      `${cfg.baseUrl}/rest/v1/radar_overrides?on_conflict=event_id`,
      {
        method: "POST",
        headers: buildHeaders(cfg.key, {
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=representation",
        }),
        body: JSON.stringify({
          event_id: eventId,
          hidden: Boolean(body.hidden),
          dev_verified: Boolean(body.devVerified),
          edited_fields: editedFields,
          updated_at: new Date().toISOString(),
        }),
      },
      10000
    );

    if (!res.ok) {
      return NextResponse.json(
        { error: "Failed to save override." },
        { status: 502 }
      );
    }

    const rows = await res.json();
    return NextResponse.json({ override: Array.isArray(rows) ? rows[0] : null });
  }

  return NextResponse.json({ error: "Unknown admin action." }, { status: 400 });
}
