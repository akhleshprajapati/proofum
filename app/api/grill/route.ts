import { NextResponse } from "next/server";
import { checkOrigin, checkRateLimit, fetchWithTimeout, readJsonBody, scrubPii } from "@/lib/api-guard";

export const maxDuration = 60;

const MODEL_PRIORITY = [
  "nvidia/nemotron-3.5-lightning-30b-a3b",
  "nvidia/nemotron-3.5-bolt-e4b",
];

interface RepoContext {
  repoName: string;
  description: string;
  language: string;
  topics: string[];
  files: string[];
  codePaths: string[];
  manifestSnippet: string;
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
  const match = url.trim().match(/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/i);
  if (!match) return null;
  const owner = match[1];
  const repo = match[2].replace(/\.git$/i, "");
  if (!repo || owner === "." || owner === ".." || repo === "." || repo === "..") {
    return null;
  }
  return { owner, repo };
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
  const repoRes = await fetchWithTimeout(base, { headers }, 10000);

  if (repoRes.status === 404) {
    throw new Error("Repository not found or private. Paste your project notes below instead.");
  }
  if (!repoRes.ok) {
    console.error(`GitHub repo fetch failed (${repoRes.status}) for ${parsed.owner}/${parsed.repo}`);
    throw new Error("GitHub API rate limit or network error. Paste project notes manually.");
  }

  const repoData = await repoRes.json();
  const defaultBranch = typeof repoData.default_branch === "string" ? repoData.default_branch : "main";

  // Fetch root contents, README, and recursive source tree in parallel
  const [contentsRes, readmeRes, treeRes] = await Promise.all([
    fetchWithTimeout(`${base}/contents`, { headers }, 10000).catch(() => null),
    fetchWithTimeout(`${base}/readme`, { headers }, 10000).catch(() => null),
    fetchWithTimeout(
      `${base}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`,
      { headers },
      10000
    ).catch(() => null),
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

  let codePaths: string[] = [];
  if (treeRes && treeRes.ok) {
    const treeJson = await treeRes.json();
    if (Array.isArray(treeJson?.tree)) {
      const ignored = /^(node_modules|\.git|\.next|dist|build|coverage|__pycache__|\.venv|vendor)\//i;
      codePaths = treeJson.tree
        .filter(
          (item: { path?: unknown; type?: unknown }) =>
            item?.type === "blob" &&
            typeof item?.path === "string" &&
            !ignored.test(item.path)
        )
        .map((item: { path: string }) => item.path)
        .slice(0, 25);
    }
  }

  const manifestCandidates = [
    "package.json",
    "requirements.txt",
    "pyproject.toml",
    "Cargo.toml",
    "go.mod",
    "pom.xml",
    "build.gradle",
    "Dockerfile",
  ];
  const rootFileSet = new Set(files);
  const foundManifests = manifestCandidates.filter((name) => rootFileSet.has(name)).slice(0, 2);

  const manifestChunks: string[] = [];
  if (foundManifests.length > 0) {
    const manifestResponses = await Promise.all(
      foundManifests.map((fileName) =>
        fetchWithTimeout(`${base}/contents/${encodeURIComponent(fileName)}`, { headers }, 8000)
          .then(async (res) => (res.ok ? { fileName, json: await res.json() } : null))
          .catch(() => null)
      )
    );

    for (const entry of manifestResponses) {
      if (entry && typeof entry.json?.content === "string") {
        const decoded = Buffer.from(entry.json.content, "base64")
          .toString("utf-8")
          .slice(0, 1500);
        manifestChunks.push(`--- ${entry.fileName} ---\n${scrubPii(decoded)}`);
      }
    }
  }

  let readmeSnippet = "";
  if (readmeRes && readmeRes.ok) {
    const readmeJson = await readmeRes.json();
    if (typeof readmeJson?.content === "string") {
      readmeSnippet = scrubPii(
        Buffer.from(readmeJson.content, "base64").toString("utf-8").slice(0, 2200)
      );
    }
  }

  return {
    repoName: repoData.full_name || `${parsed.owner}/${parsed.repo}`,
    description: repoData.description || "No description provided",
    language: repoData.language || "Mixed",
    topics: Array.isArray(repoData.topics) ? repoData.topics : [],
    files,
    codePaths,
    manifestSnippet: manifestChunks.join("\n\n"),
    readmeSnippet: readmeSnippet || "No README found.",
  };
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
Dependency / Config Manifests:
${repoContext.manifestSnippet || "None detected"}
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
        projectSummary:
          typeof generated?.projectSummary === "string" && generated.projectSummary.trim()
            ? generated.projectSummary.trim()
            : "Project analyzed successfully.",
        questions: Array.isArray(generated?.questions)
          ? generated.questions
              .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === "object"))
              .map((q, idx) => ({
                id: typeof q.id === "number" ? q.id : idx + 1,
                category: typeof q.category === "string" && q.category.trim() ? q.category.trim() : "Architecture",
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

    const rawGrade = (await callNvidiaJson(
      gradeSystem,
      `Project Context: ${projectSummary}\nQuestion Asked: ${question}\nStudent's Timed Defense Answer: ${answer}`
    )) as Record<string, unknown>;

    const numScore = Number(rawGrade?.score);
    const grade = {
      score: Number.isFinite(numScore) ? Math.max(0, Math.min(100, Math.round(numScore))) : 0,
      verdict:
        typeof rawGrade?.verdict === "string" && rawGrade.verdict.trim()
          ? rawGrade.verdict.trim()
          : "Needs Sharper Depth",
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
