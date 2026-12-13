import { NextRequest, NextResponse } from "next/server";
import type { HackathonEvent } from "@/lib/radar-helpers";

export const runtime = "nodejs";

interface CommunityHackRow {
  id: string;
  title: string;
  organizer: string | null;
  city: string;
  mode: "online" | "offline" | "hybrid";
  deadline: string;
  prize: string | null;
  skills: string[] | null;
  url: string;
  tags: string[] | null;
  created_at?: string;
}

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const MAX_POSTS_PER_WINDOW = 6;
const postTracker = new Map<string, number[]>();

function getSupabaseConfig() {
  const rawUrl = process.env.SUPABASE_URL?.trim() || "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  const baseUrl = rawUrl.replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "");
  if (!baseUrl || !key) return null;
  return { baseUrl, key };
}

function buildSupabaseHeaders(key: string, extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: key,
    ...extra,
  };
  // Legacy JWT service_role keys require Bearer auth; new sb_secret_ keys authenticate via apikey.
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
  const recent = (postTracker.get(ip) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= MAX_POSTS_PER_WINDOW) {
    postTracker.set(ip, recent);
    return true;
  }
  recent.push(now);
  postTracker.set(ip, recent);
  return false;
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== "string") return "";
  return val.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

function normalizeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (!parsed.hostname || !parsed.hostname.includes(".")) return null;
    return parsed.toString().slice(0, 500);
  } catch {
    return null;
  }
}

function normalizeSkills(raw: unknown): string[] {
  const list = Array.isArray(raw)
    ? raw.map((s) => cleanText(s, 30))
    : typeof raw === "string"
    ? raw.split(",").map((s) => cleanText(s, 30))
    : [];
  const cleaned = Array.from(new Set(list.filter(Boolean))).slice(0, 10);
  return cleaned.length ? cleaned : ["Open Innovation"];
}

function toHackathonEvent(row: CommunityHackRow): HackathonEvent {
  const mode =
    row.mode === "offline" || row.mode === "hybrid" || row.mode === "online"
      ? row.mode
      : "offline";
  const tags = Array.isArray(row.tags) && row.tags.length > 0 ? row.tags : ["free_entry"];
  const skills =
    Array.isArray(row.skills) && row.skills.length > 0 ? row.skills : ["Open Innovation"];
  const city = row.city || (mode === "online" ? "Online / Remote" : "India");

  return {
    id: `community-${row.id}`,
    title: row.title,
    platform: "Community",
    organizer: row.organizer || "Student Submitted",
    url: row.url,
    mode,
    city,
    deadline: row.deadline,
    deadlineConfirmed: true,
    prize: row.prize || "Prizes & Certificates",
    degrees: ["All Degrees"],
    years: ["All Years"],
    teamSize: "1-4 Members",
    requiresResume: tags.includes("resume_required"),
    tags,
    skills,
    description: `Community-submitted ${mode} hackathon (${city}). Verify rules on the official link.`,
    isCustom: false,
  };
}

export async function GET() {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return NextResponse.json({ events: [], sharedEnabled: false });
  }

  try {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const endpoint = `${cfg.baseUrl}/rest/v1/community_hackathons?select=id,title,organizer,city,mode,deadline,prize,skills,url,tags,created_at&deadline=gte.${cutoff}&order=created_at.desc&limit=100`;
    const res = await fetch(endpoint, {
      headers: buildSupabaseHeaders(cfg.key),
      cache: "no-store",
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("Supabase GET failed:", res.status, errText);
      return NextResponse.json(
        { events: [], sharedEnabled: true, error: "Could not load community hackathons." },
        { status: 502 }
      );
    }

    const rows: CommunityHackRow[] = await res.json();
    const events = Array.isArray(rows) ? rows.map(toHackathonEvent) : [];
    return NextResponse.json({ events, sharedEnabled: true });
  } catch (err) {
    console.error("Community GET error:", err);
    return NextResponse.json(
      { events: [], sharedEnabled: true, error: "Network error loading community hackathons." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many submissions in a short time. Please wait a few minutes and try again." },
      { status: 429 }
    );
  }

  const cfg = getSupabaseConfig();
  if (!cfg) {
    return NextResponse.json(
      { error: "Shared database is not configured on this environment." },
      { status: 503 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const title = cleanText(body.title, 120);
  const organizer = cleanText(body.organizer, 80) || "Student Submitted";
  const modeRaw = cleanText(body.mode, 20).toLowerCase();
  const city =
    modeRaw === "online"
      ? "Online / Remote"
      : cleanText(body.city, 80);
  const deadline = cleanText(body.deadline, 20);
  const prize = cleanText(body.prize, 100) || "Prizes & Certificates";
  const skills = normalizeSkills(body.skills);
  const url = normalizeHttpUrl(body.url);
  const resumeRequired = Boolean(body.resumeRequired);

  if (title.length < 3) {
    return NextResponse.json(
      { error: "Please enter a hackathon name (at least 3 characters)." },
      { status: 400 }
    );
  }
  if (modeRaw !== "online" && modeRaw !== "offline" && modeRaw !== "hybrid") {
    return NextResponse.json(
      { error: "Mode must be online, offline, or hybrid." },
      { status: 400 }
    );
  }
  if (city.length < 2) {
    return NextResponse.json(
      { error: "Please enter the city or campus location." },
      { status: 400 }
    );
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
    return NextResponse.json(
      { error: "Please select a valid deadline date." },
      { status: 400 }
    );
  }
  if (!url) {
    return NextResponse.json(
      { error: "Enter a valid official registration or event link (e.g., https://...)." },
      { status: 400 }
    );
  }

  const tags = ["free_entry"];
  if (resumeRequired) tags.push("resume_required");

  try {
    const endpoint = `${cfg.baseUrl}/rest/v1/community_hackathons`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: buildSupabaseHeaders(cfg.key, {
        "Content-Type": "application/json",
        Prefer: "return=representation",
      }),
      body: JSON.stringify({
        title,
        organizer,
        city,
        mode: modeRaw,
        deadline,
        prize,
        skills,
        url,
        tags,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("Supabase POST failed:", res.status, errText);
      return NextResponse.json(
        { error: "Could not publish hackathon to the shared board right now." },
        { status: 502 }
      );
    }

    const inserted: CommunityHackRow[] = await res.json();
    const row = Array.isArray(inserted) && inserted[0] ? inserted[0] : null;
    if (!row) {
      return NextResponse.json(
        { error: "Unexpected response from database." },
        { status: 502 }
      );
    }

    return NextResponse.json({ event: toHackathonEvent(row) }, { status: 201 });
  } catch (err) {
    console.error("Community POST error:", err);
    return NextResponse.json(
      { error: "Network error saving hackathon." },
      { status: 500 }
    );
  }
}
