import { NextResponse } from "next/server";
import { checkOrigin, checkRateLimit, fetchWithTimeout, readJsonBody, scrubPii } from "@/lib/api-guard";
import { fetchPublicRepoContext, type RepoContext } from "@/lib/github-repo";

export const maxDuration = 60;

const MODEL_PRIORITY = [
  "nvidia/nemotron-3.5-lightning-30b-a3b",
  "nvidia/nemotron-3-ultra-550b-a55b",
];

const VALID_CATEGORIES = [
  "Architecture",
  "Trade-offs",
  "Edge Cases",
  "Security",
  "Pitch Defense",
] as const;

type Difficulty = "fresher" | "sde1" | "senior";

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

function clampScore(val: unknown, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : fallback;
}

function normalizeCategory(raw: unknown, idx: number): string {
  const fallback = VALID_CATEGORIES[idx % VALID_CATEGORIES.length];
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes("|") || trimmed.length > 26) {
    return fallback;
  }
  const exact = VALID_CATEGORIES.find((c) => c.toLowerCase() === trimmed.toLowerCase());
  return exact || trimmed;
}

function normalizeVerdict(raw: unknown, score: number): string {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed && !trimmed.includes("|") && trimmed.length <= 42) {
      return trimmed;
    }
  }
  if (score >= 75) return "Strong Builder Proof";
  if (score >= 50) return "Needs Sharper Depth";
  return "Hand-Wavy / Bluff Risk";
}

async function callNvidiaJson(systemPrompt: string, userPrompt: string) {
  const apiKey = process.env.NVIDIA_API_KEY;
  if (!apiKey) {
    throw new Error("NVIDIA_API_KEY is missing in environment variables.");
  }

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
            max_tokens: 1800,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
          }),
        },
        25000
      );

      if (!res.ok) {
        console.error(`Repo Griller NVIDIA error (${model}, ${res.status}):`, await res.text());
        continue;
      }

      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content !== "string") continue;

      const parsed = extractJson(content);
      if (parsed) return parsed;
    } catch (err) {
      console.error(`Repo Griller request failed (${model}):`, err instanceof Error ? err.message : err);
      continue;
    }
  }

  throw new Error("AI model timed out or was busy. Please try again in a moment.");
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
    const action = body?.action === "grade" ? "grade" : "generate";
    const persona = body?.persona === "judge" ? "judge" : "interviewer";
    const difficulty: Difficulty =
      body?.difficulty === "fresher" || body?.difficulty === "senior"
        ? body.difficulty
        : "sde1";

    if (action === "generate") {
      const repoUrl = typeof body?.repoUrl === "string" ? body.repoUrl.trim() : "";
      const manualNotes = typeof body?.manualNotes === "string" ? scrubPii(body.manualNotes.trim()) : "";

      let repoContext: RepoContext | null = null;
      if (repoUrl) {
        repoContext = await fetchPublicRepoContext(repoUrl);
      }

      if (!repoContext && manualNotes.length < 30) {
        return NextResponse.json(
          { error: "Enter a public GitHub repo URL or paste at least 30 characters of project details." },
          { status: 400 }
        );
      }

      const contextText = repoContext
        ? `Repository: ${repoContext.repoName}
Primary Language: ${repoContext.language}
Description: ${repoContext.description}
Topics: ${repoContext.topics.join(", ") || "None"}
Root Files & Folders: ${repoContext.files.join(", ") || "Unavailable"}
Nested Source Paths: ${repoContext.codePaths.join(", ") || "Unavailable"}
Inspected Manifests: ${repoContext.inspection.inspectedManifests.join(", ") || "None"}
Inspected Source Files: ${repoContext.inspection.inspectedSources.join(", ") || "None"}
Dependency / Config Manifests:
${repoContext.manifestSnippet || "None detected"}
Core Source File Excerpts:
${repoContext.sourceSnippets || "None detected"}
README Excerpt:
${repoContext.readmeSnippet}
Extra Student Notes:
${manualNotes.slice(0, 1000)}`
        : `Student Project Notes:\n${manualNotes.slice(0, 4000)}`;

      const roleDescription =
        persona === "judge"
          ? "a sharp, skeptical hackathon judge testing whether this team actually built a real working product vs. a fragile slide-ware demo or generic API wrapper"
          : "a senior staff software engineer grilling a student candidate to verify they truly wrote and understand their own GitHub project";

      const difficultyGuide: Record<Difficulty, string> = {
        fresher: "Difficulty: Intern / Fresher — focus on core logic, data flow, and why specific libraries or functions were chosen.",
        sde1: "Difficulty: SDE-1 — probe architecture choices, error handling, edge cases, and practical trade-offs in the actual files.",
        senior: "Difficulty: Brutal Senior — aggressively challenge bottlenecks, failure modes, security boundaries, and scaling limits referencing exact file paths.",
      };

      const systemPrompt = `You are ${roleDescription}.
${difficultyGuide[difficulty]}
Generate exactly 5 tough, specific, high-signal questions referencing the actual stack, files, source code excerpts, or claims in the project.
Rules:
- Set "category" for each question to EXACTLY ONE label from: "Architecture", "Trade-offs", "Edge Cases", "Security", "Pitch Defense". Never join multiple labels with "|".
- Set "groundedIn" to the exact inspected file path (e.g. "app/api/grill/route.ts" or "package.json") if the question comes from inspected code, or "README / general structure" if not tied to a read source file.
Respond with ONLY a valid JSON object matching this exact schema:
{
  "projectSummary": "1 concise sentence summarizing what this project appears to do.",
  "questions": [
    {
      "id": 1,
      "category": "Architecture",
      "groundedIn": "app/api/grill/route.ts",
      "question": "Specific, probing question tailored directly to this project",
      "whatGoodLooksLike": "Short checklist of what a genuine builder should mention"
    }
  ]
}`;

      const generated = (await callNvidiaJson(
        systemPrompt,
        `Inspect this project and generate 5 cross-examination questions:\n\n${contextText}`
      )) as { projectSummary?: string; questions?: unknown[] };

      return NextResponse.json({
        repoMeta: repoContext
          ? {
              repoName: repoContext.repoName,
              language: repoContext.language,
              fileCount: repoContext.inspection.totalFilesFound,
              files: repoContext.files.slice(0, 12),
              inspection: repoContext.inspection,
            }
          : null,
        projectSummary:
          typeof generated?.projectSummary === "string" && generated.projectSummary.trim()
            ? generated.projectSummary.trim()
            : "Project analyzed successfully.",
        questions: Array.isArray(generated?.questions)
          ? generated.questions
              .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === "object"))
              .map((q, idx) => ({
                id: typeof q.id === "number" ? q.id : idx + 1,
                category: normalizeCategory(q.category, idx),
                groundedIn:
                  typeof q.groundedIn === "string" && q.groundedIn.trim()
                    ? q.groundedIn.trim().slice(0, 80)
                    : "README / general structure",
                question: typeof q.question === "string" ? q.question.trim() : "",
                whatGoodLooksLike:
                  typeof q.whatGoodLooksLike === "string" ? q.whatGoodLooksLike.trim() : "",
              }))
              .filter((q) => q.question.length > 0)
              .slice(0, 5)
          : [],
      });
    }

    // Action: Grade a student's 60-second defense answer
    const question = typeof body?.question === "string" ? scrubPii(body.question.trim()) : "";
    const answer = typeof body?.answer === "string" ? scrubPii(body.answer.trim()) : "";
    const projectSummary = typeof body?.projectSummary === "string" ? scrubPii(body.projectSummary.trim()) : "";

    if (!question || answer.length < 15) {
      return NextResponse.json(
        { error: "Write at least a short technical answer (15+ chars) before grading." },
        { status: 400 }
      );
    }

    const gradeSystem = `You are a blunt, fair ${
      persona === "judge" ? "hackathon judge" : "senior engineering interviewer"
    } grading a student's 60-second project defense answer at ${difficulty.toUpperCase()} level.
Call out vague hand-waving or buzzwords immediately, and reward specific technical reasoning.
Choose EXACTLY ONE value for "verdict" from: "Strong Builder Proof", "Needs Sharper Depth", or "Hand-Wavy / Bluff Risk".
Respond with ONLY a valid JSON object:
{
  "score": 78,
  "verdict": "Strong Builder Proof",
  "rubric": {
    "architecture": 80,
    "edgeCases": 70,
    "tradeoffs": 75,
    "clarity": 85
  },
  "strengths": ["1-2 concrete things they got right"],
  "gaps": ["1-2 specific technical details or trade-offs they missed"],
  "modelAnswer": "A crisp 3-4 sentence senior-level defense answer they can practice."
}`;

    const rawGrade = (await callNvidiaJson(
      gradeSystem,
      `Project Context: ${projectSummary}\nQuestion Asked: ${question}\nStudent's Timed Defense Answer: ${answer}`
    )) as Record<string, unknown>;

    const overall = clampScore(rawGrade?.score, 0);
    const rawRubric = (rawGrade?.rubric && typeof rawGrade.rubric === "object"
      ? rawGrade.rubric
      : {}) as Record<string, unknown>;

    const grade = {
      score: overall,
      verdict: normalizeVerdict(rawGrade?.verdict, overall),
      rubric: {
        architecture: clampScore(rawRubric.architecture, overall),
        edgeCases: clampScore(rawRubric.edgeCases, overall),
        tradeoffs: clampScore(rawRubric.tradeoffs, overall),
        clarity: clampScore(rawRubric.clarity, overall),
      },
      strengths: Array.isArray(rawGrade?.strengths)
        ? rawGrade.strengths.filter((s): s is string => typeof s === "string" && s.trim().length > 0).slice(0, 5)
        : [],
      gaps: Array.isArray(rawGrade?.gaps)
        ? rawGrade.gaps.filter((g): g is string => typeof g === "string" && g.trim().length > 0).slice(0, 5)
        : [],
      modelAnswer:
        typeof rawGrade?.modelAnswer === "string" && rawGrade.modelAnswer.trim()
          ? rawGrade.modelAnswer.trim()
          : "Explain your core design choice, the main trade-off you accepted, and how you tested an edge case.",
    };

    return NextResponse.json({ grade });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to run Repo Griller.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
