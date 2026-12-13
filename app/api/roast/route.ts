import { NextResponse } from "next/server";
import { checkOrigin, checkRateLimit, fetchWithTimeout, readJsonBody, scrubPii } from "@/lib/api-guard";

export const maxDuration = 60;
import { analyzeResumeLocally, anonymizeResumeText } from "@/lib/slop-scorer";

interface AiFeedback {
  roastOneLiner: string;
  redFlags: string[];
  rewrites: {
    before: string;
    after: string;
    why: string;
  }[];
}

// Primary: NVIDIA Nemotron 3 Ultra (Free NIM) | Fallback: Qwen3 Next 80B (Free NIM)
const MODEL_PRIORITY = [
  "nvidia/nemotron-3.5-lightning-30b-a3b",
  "nvidia/nemotron-3-ultra-550b-a55b",
];

function extractJsonObject(rawText: string): AiFeedback | null {
  const withoutThinking = rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const match = withoutThinking.match(/\{[\s\S]*\}/);
  if (!match) return null;

  try {
    const parsed = JSON.parse(match[0]) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;

    const roastOneLiner =
      typeof parsed.roastOneLiner === "string" && parsed.roastOneLiner.trim()
        ? parsed.roastOneLiner.trim()
        : "Your resume needs sharper impact metrics and tighter technical proof.";

    const redFlags = Array.isArray(parsed.redFlags)
      ? parsed.redFlags
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .map((item) => item.trim())
          .slice(0, 8)
      : [];

    const rewrites = Array.isArray(parsed.rewrites)
      ? parsed.rewrites
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
          .map((item) => ({
            before: typeof item.before === "string" ? item.before.trim() : "",
            after: typeof item.after === "string" ? item.after.trim() : "",
            why: typeof item.why === "string" ? item.why.trim() : "",
          }))
          .filter((item) => item.before.length > 0 && item.after.length > 0)
          .slice(0, 6)
      : [];

    return { roastOneLiner, redFlags, rewrites };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }
  const rl = checkRateLimit(request);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Try again in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }
  try {
    const parsedBody = await readJsonBody<Record<string, unknown>>(request);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body = parsedBody.data as any;
    const resumeText = typeof body?.resumeText === "string" ? scrubPii(body.resumeText.trim()) : "";

    if (resumeText.length < 40) {
      return NextResponse.json(
        { error: "Paste at least 40 characters of your resume to roast." },
        { status: 400 }
      );
    }

    const localAnalysis = analyzeResumeLocally(resumeText);
    const safeText = anonymizeResumeText(resumeText).slice(0, 4500);
    const apiKey = process.env.NVIDIA_API_KEY;

    if (!apiKey) {
      return NextResponse.json({
        localAnalysis,
        aiFeedback: null,
        warning: "NVIDIA_API_KEY is missing in .env.local — showing local score only.",
      });
    }

    let aiFeedback: AiFeedback | null = null;
    let usedModel = "";

    for (const model of MODEL_PRIORITY) {
      try {
        const nvidiaResponse = await fetchWithTimeout(
          "https://integrate.api.nvidia.com/v1/chat/completions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model,
              temperature: 0.4,
              max_tokens: 1024,
              chat_template_kwargs: { enable_thinking: false },
              messages: [
                {
                  role: "system",
                  content: `You are a brutally honest senior engineering hiring manager reviewing a student resume.
Respond with ONLY a valid JSON object (no markdown fences, no extra commentary) using this exact structure:
{
  "roastOneLiner": "One sharp, witty, honest sentence summarizing the biggest weakness.",
  "redFlags": ["3 short, specific recruiter red flags found in the text"],
  "rewrites": [
    {
      "before": "Weak or fluffy line copied from the resume",
      "after": "Concrete, anti-slop rewrite using real technical actions and placeholder brackets like [X ms] where metrics are missing",
      "why": "Short explanation of why recruiters trust this version more"
    }
  ]
}
Never use clichés like spearheaded, orchestrated, leveraged, robust, seamless, or cutting-edge. Provide up to 3 rewrites.`,
                },
                {
                  role: "user",
                  content: `Roast this anonymized student resume:\n\n${safeText}`,
                },
              ],
            }),
          }
        );

        if (!nvidiaResponse.ok) {
          const errText = await nvidiaResponse.text();
          console.error(`NVIDIA NIM error (${model}):`, errText);
          continue;
        }

        const data = await nvidiaResponse.json();
        const rawContent = data?.choices?.[0]?.message?.content;

        if (typeof rawContent === "string") {
          const parsed = extractJsonObject(rawContent);
          if (parsed) {
            aiFeedback = parsed;
            usedModel = model;
            break;
          }
        }
      } catch (err) {
        console.error(`NVIDIA NIM request failed (${model}):`, err);
        continue;
      }
    }

    if (!aiFeedback) {
      return NextResponse.json({
        localAnalysis,
        aiFeedback: null,
        warning: "NVIDIA NIM models were busy or unavailable — showing local score only.",
      });
    }

    return NextResponse.json({ localAnalysis, aiFeedback, model: usedModel });
  } catch (error) {
    console.error("Roast route error:", error);
    return NextResponse.json(
      { error: "Something went wrong while analyzing the resume." },
      { status: 500 }
    );
  }
}