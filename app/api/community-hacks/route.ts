import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { checkOrigin, fetchWithTimeout, scrubPii } from "@/lib/api-guard";
import type { HackathonEvent } from "@/lib/radar-helpers";

export type VerificationStatus =
  | "pending"
  | "auto_verified"
  | "dev_verified"
  | "rejected";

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
  degrees?: string[] | null;
  years?: string[] | null;
  team_size?: string | null;
  description?: string | null;
  verification_status?: VerificationStatus;
  ai_score?: number | null;
  ai_reason?: string | null;
  created_at?: string;
}

interface RadarOverrideRow {
  event_id: string;
  hidden: boolean;
  dev_verified: boolean;
  edited_fields: Record<string, unknown> | null;
}

const ALLOWED_TAGS = new Set([
  "free_entry",
  "resume_required",
  "no_ppt",
  "ppi_hiring",
  "beginner",
  "travel_covered",
]);

const BLOCKED_SHORTENERS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "ow.ly",
  "is.gd",
  "rb.gy",
  "cutt.ly",
  "shorturl.at",
]);

const LOGIN_WALL_HOSTS = [
  "linkedin.com",
  "instagram.com",
  "facebook.com",
  "x.com",
  "twitter.com",
];

const MODEL_PRIORITY = [
  "nvidia/nemotron-3.5-lightning-30b-a3b",
  "nvidia/nemotron-3-ultra-550b-a55b",
];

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

function buildSupabaseHeaders(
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
  const recent = (postTracker.get(ip) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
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
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (!parsed.hostname || !parsed.hostname.includes(".")) return null;
    return parsed.toString().slice(0, 500);
  } catch {
    return null;
  }
}

function isPrivateOrBlockedHost(hostname: string): string | null {
  const host = hostname.toLowerCase().replace(/^www\./, "");
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host === "0.0.0.0"
  ) {
    return "Local or private network URLs are not allowed.";
  }
  if (BLOCKED_SHORTENERS.has(host)) {
    return "URL shorteners (like bit.ly) are blocked. Paste the direct official registration URL.";
  }
  return null;
}

function normalizeStringList(
  raw: unknown,
  fallback: string[],
  maxItems = 10,
  maxLen = 40
): string[] {
  const list = Array.isArray(raw)
    ? raw.map((s) => cleanText(s, maxLen))
    : typeof raw === "string"
      ? raw.split(",").map((s) => cleanText(s, maxLen))
      : [];
  const cleaned = Array.from(new Set(list.filter(Boolean))).slice(0, maxItems);
  return cleaned.length ? cleaned : fallback;
}

function normalizeTags(raw: unknown, resumeRequired: boolean): string[] {
  const incoming = Array.isArray(raw)
    ? raw.map((t) => cleanText(t, 30)).filter((t) => ALLOWED_TAGS.has(t))
    : ["free_entry"];
  const set = new Set(incoming);
  if (resumeRequired) set.add("resume_required");
  return Array.from(set);
}

function toHackathonEvent(row: CommunityHackRow): HackathonEvent {
  const mode =
    row.mode === "offline" || row.mode === "hybrid" || row.mode === "online"
      ? row.mode
      : "offline";
  const tags = Array.isArray(row.tags) ? row.tags : [];
  const skills =
    Array.isArray(row.skills) && row.skills.length > 0
      ? row.skills
      : ["Open Innovation"];
  const degrees =
    Array.isArray(row.degrees) && row.degrees.length > 0
      ? row.degrees
      : ["All Degrees"];
  const years =
    Array.isArray(row.years) && row.years.length > 0
      ? row.years
      : ["All Years"];
  const city = row.city || (mode === "online" ? "Online / Remote" : "India");
  const description =
    row.description?.trim() ||
    `Community-submitted ${mode} hackathon (${city}). Verify rules on the official link.`;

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
    degrees,
    years,
    teamSize: row.team_size?.trim() || "1-4 Members",
    requiresResume: tags.includes("resume_required"),
    tags,
    skills,
    description,
    isCustom: false,
    verificationStatus: row.verification_status || "auto_verified",
    aiScore: typeof row.ai_score === "number" ? row.ai_score : null,
    aiReason: row.ai_reason || null,
  };
}

function extractReadablePageText(html: string): string {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch = html.match(
    /<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["']/i
  );
  const ogDescMatch = html.match(
    /<meta[^>]+property=["']og:description["'][^>]+content=["']([\s\S]*?)["']/i
  );

  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();

  const headerBits = [
    titleMatch ? `Title: ${titleMatch[1].replace(/\s+/g, " ").trim()}` : "",
    descMatch ? `Description: ${descMatch[1].replace(/\s+/g, " ").trim()}` : "",
    !descMatch && ogDescMatch
      ? `OG Description: ${ogDescMatch[1].replace(/\s+/g, " ").trim()}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  return `${headerBits}\nBody: ${stripped.slice(0, 3200)}`.trim();
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function runTwoStageVerification(submission: {
  url: string;
  title: string;
  organizer: string;
  deadline: string;
  mode: string;
  city: string;
  description: string;
}): Promise<{
  hardRejectReason?: string;
  status: VerificationStatus;
  aiScore: number | null;
  aiReason: string;
}> {
  const parsedUrl = new URL(submission.url);
  const host = parsedUrl.hostname.toLowerCase().replace(/^www\./, "");

  // Login-walled social links cannot be scraped reliably -> send to Developer Review Queue
  if (LOGIN_WALL_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`))) {
    return {
      status: "pending",
      aiScore: null,
      aiReason:
        "Queued for Developer Review: Social/login-walled link cannot be auto-audited.",
    };
  }

  // Stage 1: Live HTTP Reachability Check
  let html = "";
  try {
    const pageRes = await fetchWithTimeout(
      submission.url,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; ProofumRadarVerifier/1.0; +https://proofum.vercel.app)",
          Accept: "text/html,application/xhtml+xml,*/*",
        },
        redirect: "follow",
      },
      10000
    );

    if (pageRes.status === 404 || pageRes.status === 410 || pageRes.status >= 500) {
      return {
        hardRejectReason: `Rejected: Official link returned HTTP ${pageRes.status} (broken or dead page).`,
        status: "rejected",
        aiScore: 0,
        aiReason: `HTTP ${pageRes.status}`,
      };
    }

    if (pageRes.status === 401 || pageRes.status === 403 || pageRes.status === 429) {
      return {
        status: "pending",
        aiScore: null,
        aiReason: `Queued for Developer Review: Event site blocked automated check (HTTP ${pageRes.status}).`,
      };
    }

    html = await pageRes.text();
  } catch {
    return {
      hardRejectReason:
        "Rejected: Could not reach the official URL (domain failed to respond or timed out).",
      status: "rejected",
      aiScore: 0,
      aiReason: "Unreachable URL",
    };
  }

  const pageText = extractReadablePageText(html);
  if (
    /domain is for sale|buy this domain|sedoparking|godaddy parked/i.test(
      pageText
    )
  ) {
    return {
      hardRejectReason:
        "Rejected: Submitted link points to a parked or for-sale domain.",
      status: "rejected",
      aiScore: 0,
      aiReason: "Parked domain",
    };
  }

  // Stage 2: AI Content & Quality Audit via NVIDIA NIM
  const apiKey = process.env.NVIDIA_API_KEY?.trim();
  if (!apiKey || pageText.length < 60) {
    return {
      status: "pending",
      aiScore: null,
      aiReason:
        "Queued for Developer Review: Page had minimal static HTML text (JS-rendered SPA).",
    };
  }

  const auditPrompt = `You are a strict quality-gate moderator for Proofum, a student hackathon radar.
Audit whether the fetched web page is a GENUINE building/coding/hardware/design hackathon (or ideathon/buildathon/datathon) and matches the submitted details.

REJECT (verdict="reject") if:
- It is only a 10-minute MCQ quiz, aptitude test, webinar, seminar, paid bootcamp/course, job posting, or unrelated blog/spam.
- The page clearly belongs to a completely different event or already ended long ago.

QUEUE (verdict="queue") if:
- The page is behind a JS app shell or bot challenge where event details are unclear.

APPROVE (verdict="approve", score >= 65) if:
- It is a real student/developer hackathon or prototype-building competition with legitimate details.

Respond with ONLY valid JSON:
{
  "verdict": "approve" | "reject" | "queue",
  "score": 0-100,
  "reason": "1 crisp sentence explaining why it passed, failed, or needs manual review."
}`;

  const userSummary = scrubPii(
    `Submitted Title: ${submission.title}
Submitted Organizer: ${submission.organizer}
Submitted Mode/City: ${submission.mode} (${submission.city})
Submitted Deadline: ${submission.deadline}
Submitted Description: ${submission.description}

Fetched Webpage Content:
${pageText}`
  );

  for (const model of MODEL_PRIORITY) {
    try {
      const aiRes = await fetchWithTimeout(
        "https://integrate.api.nvidia.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            chat_template_kwargs: { enable_thinking: false },
            temperature: 0.1,
            max_tokens: 300,
            messages: [
              { role: "system", content: auditPrompt },
              { role: "user", content: userSummary },
            ],
          }),
        },
        18000
      );

      if (!aiRes.ok) continue;
      const payload = await aiRes.json();
      const rawContent = payload?.choices?.[0]?.message?.content;
      if (typeof rawContent !== "string") continue;

      const audit = extractJsonObject(rawContent);
      if (!audit) continue;

      const verdict = String(audit.verdict || "").toLowerCase();
      const score = Math.min(100, Math.max(0, Number(audit.score) || 0));
      const reason =
        cleanText(audit.reason, 220) ||
        "Checked against Proofum hackathon quality standards.";

      if (verdict === "reject" || score < 50) {
        return {
          hardRejectReason: `Rejected by Auto-Verifier: ${reason}`,
          status: "rejected",
          aiScore: score,
          aiReason: reason,
        };
      }

      if (verdict === "approve" && score >= 65) {
        return {
          status: "auto_verified",
          aiScore: score,
          aiReason: reason,
        };
      }

      return {
        status: "pending",
        aiScore: score,
        aiReason: reason,
      };
    } catch {
      continue;
    }
  }

  return {
    status: "pending",
    aiScore: null,
    aiReason: "Queued for Developer Review: AI verifier busy.",
  };
}

function isUrlInStaticFeed(normalizedUrl: string): boolean {
  try {
    const filePath = path.join(process.cwd(), "public", "hackathons.json");
    if (!fs.existsSync(filePath)) return false;
    const raw = fs.readFileSync(filePath, "utf8");
    const list = JSON.parse(raw) as { url?: string }[];
    if (!Array.isArray(list)) return false;
    const target = normalizedUrl.replace(/\/+$/, "").toLowerCase();
    return list.some(
      (item) =>
        typeof item.url === "string" &&
        item.url.replace(/\/+$/, "").toLowerCase() === target
    );
  } catch {
    return false;
  }
}

export async function GET() {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return NextResponse.json({
      events: [],
      overrides: {},
      sharedEnabled: false,
    });
  }

  try {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const communityEndpoint = `${cfg.baseUrl}/rest/v1/community_hackathons?select=id,title,organizer,city,mode,deadline,prize,skills,url,tags,degrees,years,team_size,description,verification_status,ai_score,ai_reason,created_at&deadline=gte.${cutoff}&verification_status=in.(auto_verified,dev_verified)&order=created_at.desc&limit=100`;
    const overridesEndpoint = `${cfg.baseUrl}/rest/v1/radar_overrides?select=event_id,hidden,dev_verified,edited_fields&limit=500`;

    const [commRes, ovRes] = await Promise.all([
      fetchWithTimeout(
        communityEndpoint,
        { headers: buildSupabaseHeaders(cfg.key), cache: "no-store" },
        10000
      ),
      fetchWithTimeout(
        overridesEndpoint,
        { headers: buildSupabaseHeaders(cfg.key), cache: "no-store" },
        10000
      ).catch(() => null),
    ]);

    if (!commRes.ok) {
      const errText = await commRes.text().catch(() => "");
      console.error("Supabase GET community_hackathons failed:", commRes.status, errText);
      return NextResponse.json(
        {
          events: [],
          overrides: {},
          sharedEnabled: true,
          error: "Could not load community hackathons.",
        },
        { status: 502 }
      );
    }

    const rows: CommunityHackRow[] = await commRes.json();
    const events = Array.isArray(rows) ? rows.map(toHackathonEvent) : [];

    const overrides: Record<
      string,
      {
        hidden: boolean;
        devVerified: boolean;
        editedFields: Record<string, unknown>;
      }
    > = {};
    if (ovRes && ovRes.ok) {
      const ovRows: RadarOverrideRow[] = await ovRes.json();
      if (Array.isArray(ovRows)) {
        for (const r of ovRows) {
          if (!r.event_id) continue;
          overrides[r.event_id] = {
            hidden: Boolean(r.hidden),
            devVerified: Boolean(r.dev_verified),
            editedFields:
              r.edited_fields && typeof r.edited_fields === "object"
                ? r.edited_fields
                : {},
          };
        }
      }
    }

    return NextResponse.json({ events, overrides, sharedEnabled: true });
  } catch (err) {
    console.error("Community GET error:", err);
    return NextResponse.json(
      {
        events: [],
        overrides: {},
        sharedEnabled: true,
        error: "Network error loading community hackathons.",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!checkOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return NextResponse.json(
      {
        error:
          "Too many submissions in a short time. Please wait a few minutes and try again.",
      },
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
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const title = cleanText(body.title, 120);
  const organizer = cleanText(body.organizer, 80) || "Student Submitted";
  const modeRaw = cleanText(body.mode, 20).toLowerCase();
  const city =
    modeRaw === "online" ? "Online / Remote" : cleanText(body.city, 80);
  const deadline = cleanText(body.deadline, 20);
  const prize = cleanText(body.prize, 100) || "Prizes & Certificates";
  const teamSize = cleanText(body.teamSize, 40) || "1-4 Members";
  const description = cleanText(body.description, 320);
  const skills = normalizeStringList(body.skills, ["Open Innovation"], 10, 30);
  const degrees = normalizeStringList(body.degrees, ["All Degrees"], 6, 30);
  const years = normalizeStringList(body.years, ["All Years"], 6, 30);
  const url = normalizeHttpUrl(body.url);
  const tags = normalizeTags(body.tags, Boolean(body.resumeRequired));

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
  if (typeof body.hp === "string" && body.hp.trim().length > 0) {
    return NextResponse.json({ error: "Invalid submission." }, { status: 400 });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
    return NextResponse.json(
      { error: "Please select a valid deadline date." },
      { status: 400 }
    );
  }
  const parsedDeadline = new Date(`${deadline}T00:00:00Z`);
  const minDeadline = new Date(Date.now() - 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  if (
    Number.isNaN(parsedDeadline.getTime()) ||
    parsedDeadline.toISOString().slice(0, 10) !== deadline ||
    deadline < minDeadline
  ) {
    return NextResponse.json(
      { error: "Deadline must be a valid upcoming date." },
      { status: 400 }
    );
  }
  if (!url) {
    return NextResponse.json(
      {
        error:
          "Enter a valid official registration or event link (e.g., https://...).",
      },
      { status: 400 }
    );
  }

  const hostBlockReason = isPrivateOrBlockedHost(new URL(url).hostname);
  if (hostBlockReason) {
    return NextResponse.json({ error: hostBlockReason }, { status: 400 });
  }

  if (isUrlInStaticFeed(url)) {
    return NextResponse.json(
      { error: "This hackathon is already live in the main Radar feed." },
      { status: 409 }
    );
  }

  try {
    const dupEndpoint = `${cfg.baseUrl}/rest/v1/community_hackathons?select=id,verification_status&url=eq.${encodeURIComponent(url)}&deadline=gte.${minDeadline}&limit=1`;
    const dupRes = await fetch(dupEndpoint, {
      headers: buildSupabaseHeaders(cfg.key),
      cache: "no-store",
    });
    if (dupRes.ok) {
      const existing = await dupRes.json();
      if (Array.isArray(existing) && existing.length > 0) {
        const st = existing[0]?.verification_status;
        return NextResponse.json(
          {
            error:
              st === "pending"
                ? "This hackathon was already submitted and is currently under developer verification."
                : "This hackathon link is already listed on Radar.",
          },
          { status: 409 }
        );
      }
    }

    // Run 2-Stage Automatic Verification Pipeline
    const audit = await runTwoStageVerification({
      url,
      title,
      organizer,
      deadline,
      mode: modeRaw,
      city,
      description,
    });

    if (audit.hardRejectReason) {
      return NextResponse.json(
        {
          error: audit.hardRejectReason,
          verificationStatus: "rejected",
          aiScore: audit.aiScore,
        },
        { status: 422 }
      );
    }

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
        degrees,
        years,
        team_size: teamSize,
        description,
        verification_status: audit.status,
        ai_score: audit.aiScore,
        ai_reason: audit.aiReason,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("Supabase POST failed:", res.status, errText);
      return NextResponse.json(
        {
          error:
            "Could not save hackathon right now. Confirm the verification SQL migration ran in Supabase.",
        },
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

    const message =
      audit.status === "auto_verified"
        ? `Auto-Verified (Score ${audit.aiScore}/100): Published live on Radar and queued for Developer Verification badge.`
        : "Submitted! Currently Under Verification by Developer—it will appear on Radar once reviewed.";

    return NextResponse.json(
      {
        event: toHackathonEvent(row),
        verificationStatus: audit.status,
        aiScore: audit.aiScore,
        aiReason: audit.aiReason,
        message,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Community POST error:", err);
    return NextResponse.json(
      { error: "Network error saving hackathon." },
      { status: 500 }
    );
  }
}
