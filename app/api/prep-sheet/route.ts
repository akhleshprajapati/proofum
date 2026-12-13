import { NextResponse } from "next/server";
import { checkOrigin, checkRateLimit, fetchWithTimeout, readJsonBody, scrubPii } from "@/lib/api-guard";
import type { PrepTrack } from "@/lib/prep-sheets";

export const maxDuration = 60;

const MODEL_PRIORITY = [
  "nvidia/nemotron-3.5-lightning-30b-a3b",
  "nvidia/nemotron-3-ultra-550b-a55b",
];

function extractJson(rawText: string): unknown | null {
  const cleaned = rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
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
    const topic = typeof body?.topic === "string" ? scrubPii(body.topic.trim()) : "";
    const level = typeof body?.level === "string" ? body.level.trim().slice(0, 40) : "Student / Builder";

    if (topic.length < 3 || topic.length > 120) {
      return NextResponse.json(
        { error: "Enter a topic between 3 and 120 characters." },
        { status: 400 }
      );
    }

    const apiKey = process.env.NVIDIA_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "NVIDIA_API_KEY is missing in environment variables." },
        { status: 500 }
      );
    }

    const systemPrompt = `You are a practical senior engineer designing a high-ROI study checklist for a student.
Generate 8 concise, concrete, practical items for the requested topic. Avoid fluff.
Respond with ONLY a valid JSON object matching this exact schema:
{
  "name": "Short track title (e.g., ESP32 & Embedded Systems)",
  "subtitle": "1 crisp sentence explaining what mastering this sheet unlocks.",
  "items": [
    {
      "title": "Specific concept or hands-on skill to master",
      "tag": "1-2 word category tag",
      "hint": "1 short practical tip, example, or interview angle"
    }
  ]
}`;

    let parsed: Record<string, unknown> | null = null;

    for (const model of MODEL_PRIORITY) {
      try {
        const res = await fetchWithTimeout(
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
              temperature: 0.3,
              max_tokens: 1400,
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: `Topic: ${topic}\nTarget Level: ${level}` },
              ],
            }),
          },
          25000
        );

        if (!res.ok) {
          console.error(`Prep Sheet NVIDIA error (${model}, ${res.status}):`, await res.text());
          continue;
        }

        const data = await res.json();
        const content = data?.choices?.[0]?.message?.content;
        if (typeof content !== "string") continue;

        const candidate = extractJson(content);
        if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
          parsed = candidate as Record<string, unknown>;
          break;
        }
      } catch (err) {
        console.error(`Prep Sheet request failed (${model}):`, err instanceof Error ? err.message : err);
        continue;
      }
    }

    if (!parsed) {
      return NextResponse.json(
        { error: "AI model timed out or was busy. Please try again." },
        { status: 502 }
      );
    }

    const slug = topic
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 24);
    const trackId = `custom-${slug || "sheet"}-${Date.now().toString(36)}`;

    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    const items = rawItems
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item, idx) => ({
        id: `${trackId}-${idx + 1}`,
        title: typeof item.title === "string" ? item.title.trim() : "",
        tag: typeof item.tag === "string" && item.tag.trim() ? item.tag.trim().slice(0, 24) : "Core",
        hint: typeof item.hint === "string" ? item.hint.trim() : "",
      }))
      .filter((item) => item.title.length > 0)
      .slice(0, 10);

    if (items.length === 0) {
      return NextResponse.json(
        { error: "Could not generate valid checklist items. Try a more specific topic." },
        { status: 502 }
      );
    }

    const track: PrepTrack = {
      id: trackId,
      name:
        typeof parsed.name === "string" && parsed.name.trim()
          ? parsed.name.trim().slice(0, 80)
          : topic,
      subtitle:
        typeof parsed.subtitle === "string" && parsed.subtitle.trim()
          ? parsed.subtitle.trim().slice(0, 180)
          : `Custom high-ROI checklist for ${topic}.`,
      items,
    };

    return NextResponse.json({ track });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to generate prep sheet.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
