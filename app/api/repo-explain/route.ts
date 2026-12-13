import { NextResponse } from "next/server";
import { checkOrigin, checkRateLimit, fetchWithTimeout, readJsonBody, scrubPii } from "@/lib/api-guard";
import { fetchPublicRepoContext, fetchSingleRepoFile } from "@/lib/github-repo";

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
            temperature: 0.25,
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
        console.error(`Repo Explain NVIDIA error (${model}, ${res.status}):`, await res.text());
        continue;
      }

      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content !== "string") continue;

      const parsed = extractJson(content);
      if (parsed) return parsed;
    } catch (err) {
      console.error(`Repo Explain request failed (${model}):`, err instanceof Error ? err.message : err);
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
    const action = body?.action === "deep-dive" ? "deep-dive" : "overview";
    const repoUrl = typeof body?.repoUrl === "string" ? body.repoUrl.trim() : "";

    if (action === "overview") {
      if (!repoUrl) {
        return NextResponse.json({ error: "Enter a public GitHub repo URL first." }, { status: 400 });
      }

      const repoContext = await fetchPublicRepoContext(repoUrl);

      const contextText = `Repository: ${repoContext.repoName}
Primary Language: ${repoContext.language}
Description: ${repoContext.description}
Topics: ${repoContext.topics.join(", ") || "None"}
Root Files: ${repoContext.files.join(", ") || "Unavailable"}
Source Paths: ${repoContext.codePaths.join(", ") || "Unavailable"}
Inspected Manifests: ${repoContext.inspection.inspectedManifests.join(", ") || "None"}
Inspected Source Files: ${repoContext.inspection.inspectedSources.join(", ") || "None"}
Manifests:
${repoContext.manifestSnippet || "None"}
Core Source Excerpts:
${repoContext.sourceSnippets || "None"}
README Excerpt:
${repoContext.readmeSnippet}`;

      const systemPrompt = `You are a clear, practical senior software engineer helping a student understand a GitHub repository and document it honestly.
Respond with ONLY a valid JSON object matching this exact schema:
{
  "oneLiner": "1 plain-English sentence explaining what this project does and who it is for.",
  "howItWorks": "2-3 concise sentences explaining the end-to-end architecture and data flow.",
  "techStack": ["List of 4-8 concrete frameworks, languages, or APIs detected"],
  "architectureFlow": ["3-5 short ordered steps showing how data/requests move through the app"],
  "keyFiles": [
    {
      "path": "exact file path from Source Paths or Root Files",
      "role": "Short 1-sentence explanation of what this file does"
    }
  ],
  "resumeBullets": [
    "3 concise, engineering-focused resume bullet points grounded strictly in the detected stack and inspected files. NEVER invent user counts, latency numbers, or percentages — use [ADD METRIC] if an outcome number is missing."
  ]
}
Pick up to 6 of the most important files from Source Paths so the student can click them for a deep dive.`;

      const raw = (await callNvidiaJson(
        systemPrompt,
        `Explain this repository clearly:\n\n${contextText}`
      )) as Record<string, unknown>;

      const overview = {
        oneLiner:
          typeof raw?.oneLiner === "string" && raw.oneLiner.trim()
            ? raw.oneLiner.trim()
            : repoContext.description,
        howItWorks:
          typeof raw?.howItWorks === "string" && raw.howItWorks.trim()
            ? raw.howItWorks.trim()
            : "Inspect the key files below to trace how this project is structured.",
        techStack: Array.isArray(raw?.techStack)
          ? raw.techStack.filter((s): s is string => typeof s === "string" && s.trim().length > 0).slice(0, 10)
          : [repoContext.language],
        architectureFlow: Array.isArray(raw?.architectureFlow)
          ? raw.architectureFlow.filter((s): s is string => typeof s === "string" && s.trim().length > 0).slice(0, 6)
          : [],
        keyFiles: Array.isArray(raw?.keyFiles)
          ? raw.keyFiles
              .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === "object"))
              .map((f) => ({
                path: typeof f.path === "string" ? f.path.trim() : "",
                role: typeof f.role === "string" ? f.role.trim() : "",
              }))
              .filter((f) => f.path.length > 0)
              .slice(0, 6)
          : [],
        resumeBullets: Array.isArray(raw?.resumeBullets)
          ? raw.resumeBullets.filter((s): s is string => typeof s === "string" && s.trim().length > 0).slice(0, 3)
          : [],
      };

      return NextResponse.json({
        repoMeta: {
          repoName: repoContext.repoName,
          language: repoContext.language,
          defaultBranch: repoContext.defaultBranch,
          fileCount: repoContext.inspection.totalFilesFound,
          inspection: repoContext.inspection,
        },
        codePaths: repoContext.codePaths.slice(0, 30),
        overview,
      });
    }

    // Action: Deep-dive into a specific file
    const filePath = typeof body?.filePath === "string" ? body.filePath.trim() : "";
    const repoSummary = typeof body?.repoSummary === "string" ? scrubPii(body.repoSummary.trim()) : "";

    if (!repoUrl || !filePath) {
      return NextResponse.json({ error: "Both repoUrl and filePath are required for a deep dive." }, { status: 400 });
    }

    const fileContent = await fetchSingleRepoFile(repoUrl, filePath);

    const deepSystem = `You are a senior engineer walking a student through a single source file from a GitHub repo.
Respond with ONLY a valid JSON object matching this exact schema:
{
  "summary": "2 clear sentences explaining what this file is responsible for.",
  "keyParts": ["3-5 short bullets explaining the key functions, logic blocks, or data structures in this file"],
  "edgeCases": ["2-3 real bugs, limits, or trade-offs to watch out for in this file"],
  "interviewAngle": "1 likely interview or viva question someone could ask about this exact file."
}`;

    const rawDeep = (await callNvidiaJson(
      deepSystem,
      `Repo Summary: ${repoSummary || "GitHub repository"}\nFile Path: ${filePath}\n\nFile Content:\n${fileContent}`
    )) as Record<string, unknown>;

    const deepDive = {
      filePath,
      summary:
        typeof rawDeep?.summary === "string" && rawDeep.summary.trim()
          ? rawDeep.summary.trim()
          : "Analyzed source file.",
      keyParts: Array.isArray(rawDeep?.keyParts)
        ? rawDeep.keyParts.filter((s): s is string => typeof s === "string" && s.trim().length > 0).slice(0, 6)
        : [],
      edgeCases: Array.isArray(rawDeep?.edgeCases)
        ? rawDeep.edgeCases.filter((s): s is string => typeof s === "string" && s.trim().length > 0).slice(0, 4)
        : [],
      interviewAngle:
        typeof rawDeep?.interviewAngle === "string" && rawDeep.interviewAngle.trim()
          ? rawDeep.interviewAngle.trim()
          : "How would you test or scale the core logic in this file?",
    };

    return NextResponse.json({ deepDive });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to explain repository.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
