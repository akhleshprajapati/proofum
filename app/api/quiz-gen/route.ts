import { NextResponse } from "next/server";
import {
  checkOrigin,
  checkRateLimit,
  fetchWithTimeout,
  readJsonBody,
  scrubPii,
} from "@/lib/api-guard";
import type { QuizDifficulty, QuizQuestion } from "@/lib/quiz-bank";

export const maxDuration = 60;

const MODEL_PRIORITY = [
  "nvidia/nemotron-3.5-lightning-30b-a3b",
  "nvidia/nemotron-3-ultra-550b-a55b",
];

const VALID_DIFFICULTIES: QuizDifficulty[] = ["Core", "Interview", "Tricky"];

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

function shuffleOptions(
  opts: [string, string, string, string],
  correctIndex: number
): { options: [string, string, string, string]; correctIndex: 0 | 1 | 2 | 3 } {
  const tagged = opts.map((text, idx) => ({
    text,
    isCorrect: idx === correctIndex,
  }));
  for (let i = tagged.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [tagged[i], tagged[j]] = [tagged[j], tagged[i]];
  }
  const newCorrect = tagged.findIndex((t) => t.isCorrect);
  return {
    options: [tagged[0].text, tagged[1].text, tagged[2].text, tagged[3].text],
    correctIndex: (newCorrect >= 0 && newCorrect <= 3 ? newCorrect : 0) as
      | 0
      | 1
      | 2
      | 3,
  };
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
      return NextResponse.json(
        { error: parsedBody.error },
        { status: parsedBody.status }
      );
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body = parsedBody.data as any;
    const topic =
      typeof body?.topic === "string" ? scrubPii(body.topic.trim()) : "";
    const difficulty: QuizDifficulty = VALID_DIFFICULTIES.includes(
      body?.difficulty
    )
      ? body.difficulty
      : "Interview";
    const requestedCount = Number(body?.count);
    const count =
      Number.isFinite(requestedCount) && requestedCount >= 5 && requestedCount <= 10
        ? Math.round(requestedCount)
        : 5;

    const focusItems: string[] = Array.isArray(body?.focusItems)
      ? body.focusItems
          .filter((item: unknown): item is string => typeof item === "string")
          .map((item: string) => scrubPii(item.trim()).slice(0, 100))
          .filter(Boolean)
          .slice(0, 10)
      : [];

    if (topic.length < 2 || topic.length > 120) {
      return NextResponse.json(
        { error: "Enter a topic between 2 and 120 characters." },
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

    const systemPrompt = `You are a sharp technical interviewer creating practical, unambiguous multiple-choice questions for students and developers.
Rules:
- Generate exactly ${count} distinct questions for the requested topic at "${difficulty}" difficulty.
- Test real understanding, debugging, trade-offs, or edge cases—avoid trivia and vague wording.
- Every question MUST have exactly 4 concise, plausible options and 1 clearly correct answer (correctIndex 0-3).
- Keep explanations crisp (1-2 sentences) explaining WHY the right option wins.
- Respond with ONLY a valid JSON object matching this exact schema:
{
  "questions": [
    {
      "topic": "Short 1-3 word subtopic tag",
      "prompt": "Clear technical question",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Concise technical rationale."
    }
  ]
}`;

    const userPrompt =
      focusItems.length > 0
        ? `Topic: ${topic}\nDifficulty: ${difficulty}\nQuestion count: ${count}\nFocus specifically across these subtopics:\n- ${focusItems.join("\n- ")}`
        : `Topic: ${topic}\nDifficulty: ${difficulty}\nQuestion count: ${count}`;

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
              temperature: 0.35,
              max_tokens: 2400,
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userPrompt },
              ],
            }),
          },
          28000
        );

        if (!res.ok) {
          console.error(
            `Quiz Gen NVIDIA error (${model}, ${res.status}):`,
            await res.text()
          );
          continue;
        }

        const data = await res.json();
        const content = data?.choices?.[0]?.message?.content;
        if (typeof content !== "string") continue;

        const candidate = extractJson(content);
        if (
          candidate &&
          typeof candidate === "object" &&
          !Array.isArray(candidate)
        ) {
          parsed = candidate as Record<string, unknown>;
          break;
        }
      } catch (err) {
        console.error(
          `Quiz Gen request failed (${model}):`,
          err instanceof Error ? err.message : err
        );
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
      .slice(0, 20);
    const batchId = `ai-${slug || "topic"}-${Date.now().toString(36)}`;

    const rawQuestions = Array.isArray(parsed.questions)
      ? parsed.questions
      : [];

    const questions: QuizQuestion[] = [];
    rawQuestions.forEach((raw, idx) => {
      if (!raw || typeof raw !== "object") return;
      const item = raw as Record<string, unknown>;
      const prompt = typeof item.prompt === "string" ? item.prompt.trim() : "";
      const explanation =
        typeof item.explanation === "string" ? item.explanation.trim() : "";
      const subtopic =
        typeof item.topic === "string" && item.topic.trim()
          ? item.topic.trim().slice(0, 28)
          : topic.slice(0, 28);
      const rawOpts = Array.isArray(item.options)
        ? item.options
            .filter((o): o is string => typeof o === "string")
            .map((o) => o.trim())
            .filter(Boolean)
        : [];
      const rawCorrect = Number(item.correctIndex);

      if (
        prompt.length < 8 ||
        rawOpts.length !== 4 ||
        !Number.isInteger(rawCorrect) ||
        rawCorrect < 0 ||
        rawCorrect > 3 ||
        explanation.length < 5
      ) {
        return;
      }

      const shuffled = shuffleOptions(
        [rawOpts[0], rawOpts[1], rawOpts[2], rawOpts[3]],
        rawCorrect
      );

      questions.push({
        id: `${batchId}-${idx + 1}`,
        trackId: `custom:${topic}`,
        prepItemId: batchId,
        topic: subtopic,
        difficulty,
        prompt,
        options: shuffled.options,
        correctIndex: shuffled.correctIndex,
        explanation,
      });
    });

    if (questions.length < 3) {
      return NextResponse.json(
        {
          error:
            "Could not generate enough valid questions for that topic. Try being slightly more specific.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({ topic, questions: questions.slice(0, count) });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to generate quiz.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
