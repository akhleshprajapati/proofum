import { NextResponse } from "next/server";
import { checkOrigin, checkRateLimit, fetchWithTimeout, readJsonBody, scrubPii } from "@/lib/api-guard";

export const maxDuration = 60;

const MODEL_PRIORITY = [
  "nvidia/nemotron-3-ultra-550b-a55b",
  "qwen/qwen3-next-80b-a3b-instruct",
];

interface RepoContext {
  repoName: string;
  description: string;
  language: string;
  topics: string[];
  files: string[];
  readmeSnippet: string;
}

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

function parseGitHubUrl(url: string): { owner: string; repo: string } | null {
  const match = url.trim().match(/github\.com\/([^/\s]+)\/([^/\s#?]+)/i);
  if (!match) return null;
  return {
    owner: match[1],
    repo: match[2].replace(/\.git$/i, ""),
  };
}

async function fetchPublicRepoContext(repoUrl: string): Promise<RepoContext> {
  const parsed = parseGitHubUrl(repoUrl);
  if (!parsed) {
    throw new Error("Invalid GitHub URL. Use format: https://github.com/username/repo");
  }

  const headers = {
    "User-Agent": "ProofOS-Repo-Griller",
    Accept: "application/vnd.github+json",
    ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
  };

  const base = `https://api.github.com/repos/${parsed.owner}/${parsed.repo}`;
  const repoRes = await fetch(base, { headers });

  if (repoRes.status === 404) {
    throw new Error("Repository not found or private. Paste your project notes below instead.");
  }
  if (!repoRes.ok) {
    throw new Error("GitHub API rate limit or network error. Paste project notes manually.");
  }

  const repoData = await repoRes.json();

  // Fetch root file list & README in parallel
  const [contentsRes, readmeRes] = await Promise.all([
    fetch(`${base}/contents`, { headers }).catch(() => null),
    fetch(`${base}/readme`, { headers }).catch(() => null),
  ]);

  let files: string[] = [];
  if (contentsRes && contentsRes.ok) {
    const list = await contentsRes.json();
    if (Array.isArray(list)) {
      files = list
        .slice(0, 30)
        .map((item: { name?: string; type?: string }) =>
          item.type === "dir" ? `${item.name}/` : String(item.name || "")
        )
        .filter(Boolean);
    }
  }

  let readmeSnippet = "";
  if (readmeRes && readmeRes.ok) {
    const readmeJson = await readmeRes.json();
    if (typeof readmeJson?.content === "string") {
      readmeSnippet = Buffer.from(readmeJson.content, "base64")
        .toString("utf-8")
        .slice(0, 3500);
    }
  }

  return {
    repoName: repoData.full_name || `${parsed.owner}/${parsed.repo}`,
    description: repoData.description || "No description provided",
    language: repoData.language || "Mixed",
    topics: Array.isArray(repoData.topics) ? repoData.topics : [],
    files,
    readmeSnippet: readmeSnippet || "No README found.",
  };
}

async function callNvidiaJson(systemPrompt: string, userPrompt: string) {
  const apiKey = process.env.NVIDIA_API_KEY;
  if (!apiKey) {
    throw new Error("NVIDIA_API_KEY is missing in .env.local.");
  }

  for (const model of MODEL_PRIORITY) {
    const res = await fetchWithTimeout("https://integrate.api.nvidia.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 1500,
        chat_template_kwargs: { enable_thinking: false },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      console.error(`Griller NIM error (${model}):`, await res.text());
      continue;
    }

    const data = await res.json();
    const raw = data?.choices?.[0]?.message?.content;
    if (typeof raw === "string") {
      const parsed = extractJson(raw);
      if (parsed) return parsed;
    }
  }

  throw new Error("NVIDIA NIM models were busy. Try again in a moment.");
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

    if (action === "generate") {
      const repoUrl = typeof body?.repoUrl === "string" ? body.repoUrl.trim() : "";
      const manualNotes = typeof body?.manualNotes === "string" ? body.manualNotes.trim() : "";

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
README Excerpt:
${repoContext.readmeSnippet}
Extra Student Notes:
${manualNotes.slice(0, 1000)}`
        : `Student Project Notes:\n${manualNotes.slice(0, 4000)}`;

      const roleDescription =
        persona === "judge"
          ? "a sharp, skeptical hackathon judge testing whether this team actually built a real working product vs. a fragile slide-ware demo or generic API wrapper"
          : "a senior staff software engineer grilling a student candidate to verify they truly wrote and understand their own GitHub project";

      const systemPrompt = `You are ${roleDescription}.
Generate exactly 5 tough, specific, high-signal questions referencing the actual stack, files, architecture, or claims in the project.
Respond with ONLY a valid JSON object matching this exact schema:
{
  "projectSummary": "1 concise sentence summarizing what this project appears to do.",
  "questions": [
    {
      "id": 1,
      "category": "Architecture | Trade-offs | Edge Cases | Security | Pitch Defense",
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
              fileCount: repoContext.files.length,
              files: repoContext.files.slice(0, 12),
            }
          : null,
        projectSummary: generated.projectSummary || "Project analyzed successfully.",
        questions: Array.isArray(generated.questions) ? generated.questions : [],
      });
    }

    // Action: Grade a student's 60-second defense answer
    const question = typeof body?.question === "string" ? body.question.trim() : "";
    const answer = typeof body?.answer === "string" ? body.answer.trim() : "";
    const projectSummary = typeof body?.projectSummary === "string" ? body.projectSummary : "";

    if (!question || answer.length < 15) {
      return NextResponse.json(
        { error: "Write at least a short technical answer (15+ chars) before grading." },
        { status: 400 }
      );
    }

    const gradeSystem = `You are a blunt, fair ${
      persona === "judge" ? "hackathon judge" : "senior engineering interviewer"
    } grading a student's 60-second project defense answer.
Call out vague hand-waving or buzzwords immediately, and reward specific technical reasoning.
Respond with ONLY a valid JSON object:
{
  "score": 78,
  "verdict": "Strong Builder Proof | Needs Sharper Depth | Hand-Wavy / Bluff Risk",
  "strengths": ["1-2 concrete things they got right"],
  "gaps": ["1-2 specific technical details or trade-offs they missed"],
  "modelAnswer": "A crisp 3-4 sentence senior-level defense answer they can practice."
}`;

    const grade = await callNvidiaJson(
      gradeSystem,
      `Project Context: ${projectSummary}\nQuestion Asked: ${question}\nStudent's Timed Defense Answer: ${answer}`
    );

    return NextResponse.json({ grade });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to run Repo Griller.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
