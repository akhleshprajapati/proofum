import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { checkOrigin, fetchWithTimeout, readJsonBody } from "@/lib/api-guard";

export interface SquadMember {
  id: string;
  name: string;
  role?: string;
  github?: string;
  status: "pending" | "confirmed";
  joinedAt: string;
}

export interface SquadThread {
  id: string;
  creatorId: string;
  creatorName: string;
  hackathonName: string;
  pitch: string;
  rolesNeeded: string[];
  maxMembers: number;
  members: SquadMember[];
  status: "open" | "locked";
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SquadMessage {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  body: string;
  isSystem: boolean;
  createdAt: string;
}

interface ThreadRow {
  id: string;
  creator_id: string;
  creator_name: string;
  hackathon_name: string;
  pitch: string;
  roles_needed: string[] | null;
  max_members: number;
  members: SquadMember[] | null;
  status: "open" | "locked";
  owner_token_hash?: string;
  created_at: string;
  updated_at: string;
}

interface MessageRow {
  id: string;
  thread_id: string;
  sender_id: string;
  sender_name: string;
  body: string;
  is_system: boolean;
  created_at: string;
}

const PUBLIC_THREAD_COLS =
  "id,creator_id,creator_name,hackathon_name,pitch,roles_needed,max_members,members,status,created_at,updated_at";

const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const MAX_ACTIONS_PER_WINDOW = 45;
const actionTracker = new Map<string, number[]>();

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
  const recent = (actionTracker.get(ip) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (recent.length >= MAX_ACTIONS_PER_WINDOW) {
    actionTracker.set(ip, recent);
    return true;
  }
  recent.push(now);
  actionTracker.set(ip, recent);
  return false;
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== "string") return "";
  return val.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

function cleanStringList(val: unknown, maxItems: number, maxLen: number): string[] {
  const raw = Array.isArray(val)
    ? val
    : typeof val === "string"
      ? val.split(",")
      : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const cleaned = cleanText(item, maxLen);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

function normalizeGithub(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.startsWith("github.com/")
      ? `https://${trimmed}`
      : /^[a-z0-9-]+(\/[a-z0-9._-]+)?$/i.test(trimmed)
        ? `https://github.com/${trimmed}`
        : null;
  if (!candidate) return undefined;
  try {
    const parsed = new URL(candidate);
    if (
      parsed.protocol !== "https:" ||
      (parsed.hostname !== "github.com" && parsed.hostname !== "www.github.com")
    ) {
      return undefined;
    }
    return `https://github.com${parsed.pathname.replace(/\/+$/, "")}`;
  } catch {
    return undefined;
  }
}

function isUuid(val: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    val
  );
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function safeHashEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function normalizeMembers(raw: unknown): SquadMember[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === "object"))
    .map((m) => ({
      id: cleanText(m.id, 64),
      name: cleanText(m.name, 50) || "Builder",
      role: cleanText(m.role, 32) || undefined,
      github: cleanText(m.github, 140) || undefined,
      status: (m.status === "confirmed" ? "confirmed" : "pending") as
        | "pending"
        | "confirmed",
      joinedAt:
        typeof m.joinedAt === "string" ? m.joinedAt : new Date().toISOString(),
    }))
    .filter((m) => m.id.length > 0);
}

function mapThread(row: ThreadRow, messageCount = 0): SquadThread {
  return {
    id: row.id,
    creatorId: row.creator_id,
    creatorName: row.creator_name,
    hackathonName: row.hackathon_name,
    pitch: row.pitch,
    rolesNeeded: Array.isArray(row.roles_needed) ? row.roles_needed : [],
    maxMembers: row.max_members || 4,
    members: normalizeMembers(row.members),
    status: row.status === "locked" ? "locked" : "open",
    messageCount,
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  };
}

function mapMessage(row: MessageRow): SquadMessage {
  return {
    id: row.id,
    threadId: row.thread_id,
    senderId: row.sender_id,
    senderName: row.sender_name,
    body: row.body,
    isSystem: Boolean(row.is_system),
    createdAt: row.created_at,
  };
}

async function insertSystemMessage(
  cfg: { baseUrl: string; key: string },
  threadId: string,
  body: string
) {
  await fetchWithTimeout(
    `${cfg.baseUrl}/rest/v1/squad_messages`,
    {
      method: "POST",
      headers: buildHeaders(cfg.key, { "Content-Type": "application/json" }),
      body: JSON.stringify({
        thread_id: threadId,
        sender_id: "system",
        sender_name: "Proofum",
        body,
        is_system: true,
      }),
    },
    8000
  );
}

export async function GET(req: NextRequest) {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return NextResponse.json(
      {
        threads: [],
        configured: false,
        warning: "Supabase environment variables are not configured yet.",
      },
      { status: 200 }
    );
  }

  const threadId = cleanText(req.nextUrl.searchParams.get("threadId"), 64);

  // Single thread + messages fetch (used when a chat room is open)
  if (threadId) {
    if (!isUuid(threadId)) {
      return NextResponse.json({ error: "Invalid room ID." }, { status: 400 });
    }

    try {
      const [threadRes, msgRes] = await Promise.all([
        fetchWithTimeout(
          `${cfg.baseUrl}/rest/v1/squad_threads?id=eq.${encodeURIComponent(threadId)}&select=${PUBLIC_THREAD_COLS}`,
          { headers: buildHeaders(cfg.key), cache: "no-store" },
          10000
        ),
        fetchWithTimeout(
          `${cfg.baseUrl}/rest/v1/squad_messages?thread_id=eq.${encodeURIComponent(threadId)}&select=id,thread_id,sender_id,sender_name,body,is_system,created_at&order=created_at.asc&limit=150`,
          { headers: buildHeaders(cfg.key), cache: "no-store" },
          10000
        ),
      ]);

      if (!threadRes.ok || !msgRes.ok) {
        return NextResponse.json(
          { error: "Could not load squad room." },
          { status: 502 }
        );
      }

      const tRows = (await threadRes.json()) as ThreadRow[];
      if (!Array.isArray(tRows) || tRows.length === 0) {
        return NextResponse.json(
          { error: "Squad room not found or deleted." },
          { status: 404 }
        );
      }

      const mRows = (await msgRes.json()) as MessageRow[];
      const messages = Array.isArray(mRows) ? mRows.map(mapMessage) : [];

      return NextResponse.json({
        thread: mapThread(tRows[0], messages.length),
        messages,
      });
    } catch {
      return NextResponse.json(
        { error: "Failed to load squad chat." },
        { status: 500 }
      );
    }
  }

  // Feed of all squad rooms
  try {
    const [threadsRes, countsRes] = await Promise.all([
      fetchWithTimeout(
        `${cfg.baseUrl}/rest/v1/squad_threads?select=${PUBLIC_THREAD_COLS}&order=updated_at.desc&limit=60`,
        { headers: buildHeaders(cfg.key), cache: "no-store" },
        12000
      ),
      fetchWithTimeout(
        `${cfg.baseUrl}/rest/v1/squad_messages?select=thread_id&limit=1500`,
        { headers: buildHeaders(cfg.key), cache: "no-store" },
        12000
      ),
    ]);

    if (!threadsRes.ok) {
      const errText = await threadsRes.text();
      console.error("Supabase GET squad_threads failed:", threadsRes.status, errText);
      const missingTable = errText.includes("squad_threads");
      return NextResponse.json(
        {
          threads: [],
          configured: true,
          warning: missingTable
            ? "Run the squad_threads & squad_messages SQL in Supabase to activate live squad rooms."
            : "Could not load squad rooms right now.",
        },
        { status: 200 }
      );
    }

    const tRows = (await threadsRes.json()) as ThreadRow[];
    const countMap = new Map<string, number>();
    if (countsRes.ok) {
      const cRows = (await countsRes.json()) as { thread_id: string }[];
      if (Array.isArray(cRows)) {
        for (const r of cRows) {
          countMap.set(r.thread_id, (countMap.get(r.thread_id) || 0) + 1);
        }
      }
    }

    return NextResponse.json({
      threads: tRows.map((row) => mapThread(row, countMap.get(row.id) || 0)),
      configured: true,
    });
  } catch (err) {
    console.error("GET /api/teammates error:", err);
    return NextResponse.json(
      { threads: [], configured: true, warning: "Failed to reach squad board." },
      { status: 200 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!checkOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }

  const cfg = getSupabaseConfig();
  if (!cfg) {
    return NextResponse.json(
      { error: "Squad database is not configured." },
      { status: 503 }
    );
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many messages or requests. Slow down for a minute." },
      { status: 429 }
    );
  }

  const parsed = await readJsonBody<Record<string, unknown>>(req);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const body = parsed.data;
  const action = cleanText(body.action, 32) || "create_thread";

  // ==================== 1. CREATE NEW SQUAD ROOM ====================
  if (action === "create_thread") {
    const creatorId = cleanText(body.builderId, 64);
    const creatorName = cleanText(body.builderName, 50);
    const hackathonName = cleanText(body.hackathonName, 100);
    const pitch = cleanText(body.pitch, 280);
    const rolesNeeded = cleanStringList(body.rolesNeeded, 5, 28);
    const creatorRole = cleanText(body.creatorRole, 32) || "Builder";
    const creatorGithub = normalizeGithub(body.githubUrl);
    const maxMembers = Math.min(8, Math.max(2, Number(body.maxMembers) || 4));

    if (creatorId.length < 6 || creatorName.length < 2) {
      return NextResponse.json(
        { error: "Enter your display name (at least 2 characters)." },
        { status: 400 }
      );
    }
    if (hackathonName.length < 2) {
      return NextResponse.json(
        { error: "Select or enter a hackathon name." },
        { status: 400 }
      );
    }
    if (pitch.length < 8) {
      return NextResponse.json(
        { error: "Write a short 1-line note about who you need." },
        { status: 400 }
      );
    }

    const ownerToken = crypto.randomBytes(24).toString("hex");
    const ownerTokenHash = hashToken(ownerToken);
    const nowIso = new Date().toISOString();

    const initialMembers: SquadMember[] = [
      {
        id: creatorId,
        name: creatorName,
        role: creatorRole,
        github: creatorGithub,
        status: "confirmed",
        joinedAt: nowIso,
      },
    ];

    const res = await fetchWithTimeout(
      `${cfg.baseUrl}/rest/v1/squad_threads?select=${PUBLIC_THREAD_COLS}`,
      {
        method: "POST",
        headers: buildHeaders(cfg.key, {
          "Content-Type": "application/json",
          Prefer: "return=representation",
        }),
        body: JSON.stringify({
          creator_id: creatorId,
          creator_name: creatorName,
          hackathon_name: hackathonName,
          pitch,
          roles_needed: rolesNeeded,
          max_members: maxMembers,
          members: initialMembers,
          status: "open",
          owner_token_hash: ownerTokenHash,
          updated_at: nowIso,
        }),
      },
      12000
    );

    if (!res.ok) {
      console.error("Create squad_threads failed:", res.status, await res.text());
      return NextResponse.json(
        { error: "Could not create room. Ensure squad_threads SQL has been run." },
        { status: 502 }
      );
    }

    const rows = (await res.json()) as ThreadRow[];
    const created = rows[0];
    if (!created) {
      return NextResponse.json({ error: "Unexpected room creation response." }, { status: 502 });
    }

    await insertSystemMessage(
      cfg,
      created.id,
      `${creatorName} opened this squad room for ${hackathonName}.`
    );

    return NextResponse.json(
      { thread: mapThread(created, 1), ownerToken },
      { status: 201 }
    );
  }

  // ==================== 2. SEND CHAT MESSAGE ====================
  if (action === "send_message") {
    const threadId = cleanText(body.threadId, 64);
    const senderId = cleanText(body.builderId, 64);
    const senderName = cleanText(body.builderName, 50);
    const messageBody = cleanText(body.body, 500);

    if (!isUuid(threadId) || senderId.length < 6 || senderName.length < 2) {
      return NextResponse.json({ error: "Invalid sender or room." }, { status: 400 });
    }
    if (!messageBody) {
      return NextResponse.json({ error: "Message cannot be empty." }, { status: 400 });
    }

    const msgRes = await fetchWithTimeout(
      `${cfg.baseUrl}/rest/v1/squad_messages?select=id,thread_id,sender_id,sender_name,body,is_system,created_at`,
      {
        method: "POST",
        headers: buildHeaders(cfg.key, {
          "Content-Type": "application/json",
          Prefer: "return=representation",
        }),
        body: JSON.stringify({
          thread_id: threadId,
          sender_id: senderId,
          sender_name: senderName,
          body: messageBody,
          is_system: false,
        }),
      },
      10000
    );

    if (!msgRes.ok) {
      return NextResponse.json({ error: "Failed to send message." }, { status: 502 });
    }

    await fetchWithTimeout(
      `${cfg.baseUrl}/rest/v1/squad_threads?id=eq.${encodeURIComponent(threadId)}`,
      {
        method: "PATCH",
        headers: buildHeaders(cfg.key, { "Content-Type": "application/json" }),
        body: JSON.stringify({ updated_at: new Date().toISOString() }),
      },
      8000
    );

    const rows = (await msgRes.json()) as MessageRow[];
    return NextResponse.json({ message: rows[0] ? mapMessage(rows[0]) : null });
  }

  // ==================== 3. REQUEST TO JOIN SQUAD ====================
  if (action === "join_request") {
    const threadId = cleanText(body.threadId, 64);
    const builderId = cleanText(body.builderId, 64);
    const builderName = cleanText(body.builderName, 50);
    const role = cleanText(body.role, 32) || undefined;
    const github = normalizeGithub(body.githubUrl);

    if (!isUuid(threadId) || builderId.length < 6 || builderName.length < 2) {
      return NextResponse.json({ error: "Enter your display name first." }, { status: 400 });
    }

    const tRes = await fetchWithTimeout(
      `${cfg.baseUrl}/rest/v1/squad_threads?id=eq.${encodeURIComponent(threadId)}&select=${PUBLIC_THREAD_COLS}`,
      { headers: buildHeaders(cfg.key), cache: "no-store" },
      10000
    );
    if (!tRes.ok) {
      return NextResponse.json({ error: "Could not load squad room." }, { status: 502 });
    }
    const tRows = (await tRes.json()) as ThreadRow[];
    const row = tRows[0];
    if (!row) {
      return NextResponse.json({ error: "Squad room not found." }, { status: 404 });
    }
    if (row.status === "locked") {
      return NextResponse.json({ error: "This squad is already locked." }, { status: 400 });
    }

    const members = normalizeMembers(row.members);
    if (members.some((m) => m.id === builderId)) {
      return NextResponse.json({ thread: mapThread(row) });
    }

    const confirmedCount = members.filter((m) => m.status === "confirmed").length;
    if (confirmedCount >= (row.max_members || 4)) {
      return NextResponse.json({ error: "This squad has reached max capacity." }, { status: 400 });
    }

    const updatedMembers: SquadMember[] = [
      ...members,
      {
        id: builderId,
        name: builderName,
        role,
        github,
        status: "pending",
        joinedAt: new Date().toISOString(),
      },
    ];

    const patchRes = await fetchWithTimeout(
      `${cfg.baseUrl}/rest/v1/squad_threads?id=eq.${encodeURIComponent(threadId)}&select=${PUBLIC_THREAD_COLS}`,
      {
        method: "PATCH",
        headers: buildHeaders(cfg.key, {
          "Content-Type": "application/json",
          Prefer: "return=representation",
        }),
        body: JSON.stringify({
          members: updatedMembers,
          updated_at: new Date().toISOString(),
        }),
      },
      10000
    );

    if (!patchRes.ok) {
      return NextResponse.json({ error: "Could not send join request." }, { status: 502 });
    }

    await insertSystemMessage(
      cfg,
      threadId,
      `${builderName}${role ? ` (${role})` : ""} requested to join the squad.`
    );

    const updatedRows = (await patchRes.json()) as ThreadRow[];
    return NextResponse.json({
      thread: updatedRows[0] ? mapThread(updatedRows[0]) : null,
    });
  }

  // ==================== 4. OWNER ACTIONS (CONFIRM, REMOVE, LOCK, DELETE) ====================
  if (
    action === "approve_member" ||
    action === "remove_member" ||
    action === "toggle_lock" ||
    action === "delete_thread"
  ) {
    const threadId = cleanText(body.threadId, 64);
    const ownerToken = cleanText(body.ownerToken, 128);
    if (!isUuid(threadId) || ownerToken.length < 16) {
      return NextResponse.json({ error: "Missing room owner token." }, { status: 403 });
    }

    const lookupRes = await fetchWithTimeout(
      `${cfg.baseUrl}/rest/v1/squad_threads?id=eq.${encodeURIComponent(threadId)}&select=${PUBLIC_THREAD_COLS},owner_token_hash`,
      { headers: buildHeaders(cfg.key), cache: "no-store" },
      10000
    );
    if (!lookupRes.ok) {
      return NextResponse.json({ error: "Could not verify room ownership." }, { status: 502 });
    }

    const rows = (await lookupRes.json()) as ThreadRow[];
    const row = rows[0];
    if (!row || !row.owner_token_hash) {
      return NextResponse.json({ error: "Squad room not found." }, { status: 404 });
    }

    if (!safeHashEqual(hashToken(ownerToken), row.owner_token_hash)) {
      return NextResponse.json(
        { error: "Only the room creator can perform this action." },
        { status: 403 }
      );
    }

    if (action === "delete_thread") {
      await fetchWithTimeout(
        `${cfg.baseUrl}/rest/v1/squad_threads?id=eq.${encodeURIComponent(threadId)}`,
        { method: "DELETE", headers: buildHeaders(cfg.key) },
        10000
      );
      return NextResponse.json({ deleted: true, id: threadId });
    }

    let members = normalizeMembers(row.members);
    let status = row.status;
    let sysNotice = "";

    if (action === "toggle_lock") {
      status = row.status === "open" ? "locked" : "open";
      sysNotice =
        status === "locked"
          ? "Squad lineup locked by lead."
          : "Squad reopened for new teammates.";
    } else {
      const targetMemberId = cleanText(body.memberId, 64);
      const target = members.find((m) => m.id === targetMemberId);
      if (!target || target.id === row.creator_id) {
        return NextResponse.json({ error: "Invalid member." }, { status: 400 });
      }

      if (action === "approve_member") {
        const confirmedCount = members.filter((m) => m.status === "confirmed").length;
        if (confirmedCount >= (row.max_members || 4)) {
          return NextResponse.json({ error: "Squad is already full." }, { status: 400 });
        }
        members = members.map((m) =>
          m.id === targetMemberId ? { ...m, status: "confirmed" } : m
        );
        sysNotice = `${target.name} was confirmed into the squad!`;
      } else {
        members = members.filter((m) => m.id !== targetMemberId);
        sysNotice = `${target.name} was removed from the squad.`;
      }
    }

    const patchRes = await fetchWithTimeout(
      `${cfg.baseUrl}/rest/v1/squad_threads?id=eq.${encodeURIComponent(threadId)}&select=${PUBLIC_THREAD_COLS}`,
      {
        method: "PATCH",
        headers: buildHeaders(cfg.key, {
          "Content-Type": "application/json",
          Prefer: "return=representation",
        }),
        body: JSON.stringify({
          members,
          status,
          updated_at: new Date().toISOString(),
        }),
      },
      10000
    );

    if (!patchRes.ok) {
      return NextResponse.json({ error: "Failed to update squad." }, { status: 502 });
    }

    if (sysNotice) {
      await insertSystemMessage(cfg, threadId, sysNotice);
    }

    const updatedRows = (await patchRes.json()) as ThreadRow[];
    return NextResponse.json({
      thread: updatedRows[0] ? mapThread(updatedRows[0]) : null,
    });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
