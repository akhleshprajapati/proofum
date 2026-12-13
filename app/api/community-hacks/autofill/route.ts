import { NextRequest, NextResponse } from "next/server";

const NVIDIA_ENDPOINT = "https://integrate.api.nvidia.com/v1/chat/completions";
const MODEL_PRIORITY = [
  "nvidia/nemotron-3.5-lightning-30b-a3b",
  "nvidia/nemotron-3-ultra-550b-a55b"
];

const ALLOWED_DEGREES = [
  "All Degrees",
  "B.Tech / B.E.",
  "B.Sc / BCA",
  "M.Tech / MCA",
  "MBA / Management",
  "High School",
];

const ALLOWED_YEARS = [
  "All Years",
  "1st Year",
  "2nd Year",
  "3rd Year",
  "Final Year",
  "Graduates / Pros",
];

const ALLOWED_TAGS = new Set([
  "free_entry",
  "resume_required",
  "no_ppt",
  "ppi_hiring",
  "beginner",
  "travel_covered",
]);

const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_AUTOFILLS = 10;
const autofillTracker = new Map<string, number[]>();

function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (autofillTracker.get(ip) || []).filter(
    (ts) => now - ts < RATE_WINDOW_MS
  );
  if (recent.length >= MAX_AUTOFILLS) {
    autofillTracker.set(ip, recent);
    return true;
  }
  recent.push(now);
  autofillTracker.set(ip, recent);
  return false;
}

function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === "localhost" ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h === "::1" ||
    h === "0.0.0.0"
  ) {
    return true;
  }
  if (
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h)
  ) {
    return true;
  }
  return false;
}

function normalizePublicUrl(raw: unknown): string | null {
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
    if (isBlockedHost(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function decodeEntities(str: string): string {
  return str
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ");
}

function extractPageContext(html: string): string {
  const parts: string[] = [];

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch?.[1]) {
    parts.push(
      `Page Title: ${decodeEntities(titleMatch[1]).replace(/\s+/g, " ").trim()}`
    );
  }

  const metaRegex =
    /<meta[^>]+(?:name|property)=["'](description|og:title|og:description)["'][^>]*content=["']([^"']+)["'][^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = metaRegex.exec(html)) !== null) {
    parts.push(`Meta ${m[1]}: ${decodeEntities(m[2]).trim()}`);
  }

  const ldRegex =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let ldCount = 0;
  while ((m = ldRegex.exec(html)) !== null && ldCount < 3) {
    const snippet = m[1].replace(/\s+/g, " ").trim().slice(0, 1800);
    if (snippet) {
      parts.push(`Structured Data: ${snippet}`);
      ldCount++;
    }
  }

  const bodyText = decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 9000);

  if (bodyText) {
    parts.push(`Visible Text:\n${bodyText}`);
  }

  return parts.join("\n\n").slice(0, 11500);
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== "string") return "";
  return val.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many AI auto-fill requests. Please wait a few minutes." },
      { status: 429 }
    );
  }

  const apiKey = process.env.NVIDIA_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "AI auto-fill is not configured (missing NVIDIA_API_KEY)." },
      { status: 503 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }

  const url = normalizePublicUrl(body.url);
  const rawText = cleanStr(body.rawText, 9000);

  if (!url && rawText.length < 25) {
    return NextResponse.json(
      {
        error:
          "Enter a valid public event URL (https://...) or paste event details.",
      },
      { status: 400 }
    );
  }

  let pageContext = "";
  let fetchWarning = "";

  if (url) {
    try {
      const MAX_REDIRECTS = 3;
      const MAX_BYTES = 256 * 1024;
      let currentUrl: string | null = url;
      let pageRes: Response | null = null;

      for (let hop = 0; hop <= MAX_REDIRECTS && currentUrl; hop++) {
        const res = await fetch(currentUrl, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
            Accept:
              "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          },
          redirect: "manual",
          signal: AbortSignal.timeout(10000),
        });

        if (res.status >= 300 && res.status < 400) {
          await res.body?.cancel().catch(() => {});
          const location = res.headers.get("location");
          if (!location || hop === MAX_REDIRECTS) {
            fetchWarning = "Website redirected too many times.";
            break;
          }
          try {
            const nextRaw = new URL(location, currentUrl).toString();
            const safeNext = normalizePublicUrl(nextRaw);
            if (!safeNext) {
              fetchWarning = "Redirect target was blocked for safety.";
              break;
            }
            currentUrl = safeNext;
            continue;
          } catch {
            fetchWarning = "Website returned an invalid redirect URL.";
            break;
          }
        }

        pageRes = res;
        break;
      }

      if (pageRes && pageRes.ok) {
        const ctype = (pageRes.headers.get("content-type") || "").toLowerCase();
        const isTextual =
          !ctype ||
          ctype.includes("text/") ||
          ctype.includes("xhtml") ||
          ctype.includes("xml") ||
          ctype.includes("json");

        if (!isTextual) {
          await pageRes.body?.cancel().catch(() => {});
          fetchWarning = "URL did not return a readable webpage.";
        } else if (pageRes.body) {
          const reader = pageRes.body.getReader();
          const decoder = new TextDecoder("utf-8", { fatal: false });
          let html = "";
          let received = 0;
          try {
            while (received < MAX_BYTES) {
              const { done, value } = await reader.read();
              if (done || !value) break;
              received += value.byteLength;
              html += decoder.decode(value, { stream: true });
            }
            html += decoder.decode();
          } finally {
            reader.cancel().catch(() => {});
          }
          pageContext = extractPageContext(html);
        } else {
          const html = (await pageRes.text()).slice(0, MAX_BYTES);
          pageContext = extractPageContext(html);
        }
      } else if (pageRes && !fetchWarning) {
        await pageRes.body?.cancel().catch(() => {});
        fetchWarning = `Website returned HTTP ${pageRes.status}.`;
      }
    } catch {
      fetchWarning =
        "Could not reach that webpage directly (timeout or bot protection).";
    }
  }

  const combinedSource = [
    url ? `Source URL: ${url}` : "",
    rawText ? `User-Pasted Event Details:\n${rawText}` : "",
    pageContext ? `Fetched Webpage Content:\n${pageContext}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  if (combinedSource.length < 80) {
    return NextResponse.json(
      {
        error:
          fetchWarning ||
          "That site blocked automated reading or uses client-side rendering. Click 'Paste poster / WhatsApp text' and paste the event text directly.",
      },
      { status: 422 }
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const systemPrompt = `You extract structured hackathon/student competition details for Proofum Radar.
Today's date is ${today}.
Return ONLY a valid JSON object (no markdown, no explanation) with these exact keys:
{
  "title": string (concise event name, max 100 chars),
  "organizer": string (college, lab, or org name, max 80 chars, or ""),
  "mode": "online" | "offline" | "hybrid" | "",
  "city": string (e.g. "Bengaluru" or "Online / Remote", or ""),
  "deadline": string (registration or submission deadline in YYYY-MM-DD format ONLY if explicitly stated in the text, else ""),
  "prize": string (prize pool/certificates/perks if stated, max 90 chars, else ""),
  "teamSize": string (e.g. "1-4 Members", "Solo or 2-3", else ""),
  "skills": string[] (up to 6 concise skill/theme tags like "AI", "Python", "Research", "Robotics"),
  "degrees": string[] (subset of: ${ALLOWED_DEGREES.join(", ")}; use ["All Degrees"] if open to all disciplines/students),
  "years": string[] (subset of: ${ALLOWED_YEARS.join(", ")}; use ["All Years"] if open to all years),
  "tags": string[] (ONLY from: free_entry, resume_required, no_ppt, ppi_hiring, beginner, travel_covered — include ONLY if supported by the text),
  "description": string (1-2 concise sentences max 280 chars covering tracks, rounds, and eligibility)
}
Strict accuracy rules:
- Never invent a deadline, prize, or city that is not supported by the source. Leave unknown fields as "" or [].
- If the page mentions multiple competitions/tracks, summarize the tracks clearly in description.`;

  let parsed: Record<string, unknown> | null = null;
  let lastErrorDetail = "";

  for (const model of MODEL_PRIORITY) {
    try {
      const aiRes = await fetch(NVIDIA_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          chat_template_kwargs: { enable_thinking: false },
          temperature: 0.1,
          max_tokens: 1200,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: combinedSource.slice(0, 12000) },
          ],
        }),
        signal: AbortSignal.timeout(25000),
      });

      if (!aiRes.ok) {
        const errTxt = await aiRes.text().catch(() => "");
        lastErrorDetail = `${model} (${aiRes.status})`;
        console.error("NVIDIA autofill failed:", model, aiRes.status, errTxt.slice(0, 300));
        continue;
      }

      const aiJson = await aiRes.json();
      const content = aiJson?.choices?.[0]?.message?.content;
      if (typeof content !== "string" || !content.trim()) {
        lastErrorDetail = `${model} (empty response)`;
        continue;
      }

      const candidate = parseJsonObject(content);
      if (!candidate) {
        lastErrorDetail = `${model} (invalid JSON)`;
        console.error("NVIDIA autofill JSON parse failed:", model, content.slice(0, 200));
        continue;
      }

      parsed = candidate;
      break;
    } catch (err) {
      lastErrorDetail = `${model} (timeout/network)`;
      console.error("NVIDIA autofill exception:", model, err);
    }
  }

  if (!parsed) {
    return NextResponse.json(
      {
        error: `AI extraction failed (${lastErrorDetail || "service busy"}). Try 'Paste poster / WhatsApp text' or fill manually.`,
      },
      { status: 502 }
    );
  }

  const modeRaw = cleanStr(parsed.mode, 20).toLowerCase();
  const mode =
    modeRaw === "online" || modeRaw === "offline" || modeRaw === "hybrid"
      ? modeRaw
      : "";
  const deadlineRaw = cleanStr(parsed.deadline, 20);
  const deadline = /^\d{4}-\d{2}-\d{2}$/.test(deadlineRaw) ? deadlineRaw : "";

  const degrees = Array.isArray(parsed.degrees)
    ? Array.from(
        new Set(
          parsed.degrees
            .map((d) => cleanStr(d, 30))
            .filter((d) => ALLOWED_DEGREES.includes(d))
        )
      )
    : [];

  const years = Array.isArray(parsed.years)
    ? Array.from(
        new Set(
          parsed.years
            .map((y) => cleanStr(y, 30))
            .filter((y) => ALLOWED_YEARS.includes(y))
        )
      )
    : [];

  const tags = Array.isArray(parsed.tags)
    ? Array.from(
        new Set(
          parsed.tags
            .map((t) => cleanStr(t, 30))
            .filter((t) => ALLOWED_TAGS.has(t))
        )
      )
    : [];

  const skills = Array.isArray(parsed.skills)
    ? Array.from(
        new Set(parsed.skills.map((s) => cleanStr(s, 30)).filter(Boolean))
      ).slice(0, 8)
    : [];

  return NextResponse.json({
    extracted: {
      title: cleanStr(parsed.title, 120),
      organizer: cleanStr(parsed.organizer, 80),
      mode,
      city: cleanStr(parsed.city, 80),
      deadline,
      prize: cleanStr(parsed.prize, 100),
      teamSize: cleanStr(parsed.teamSize, 40),
      skills,
      degrees: degrees.length ? degrees : ["All Degrees"],
      years: years.length ? years : ["All Years"],
      tags,
      description: cleanStr(parsed.description, 320),
    },
    warning: fetchWarning || undefined,
  });
}
