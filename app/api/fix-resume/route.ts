import { NextResponse } from "next/server";
import { anonymizeResumeText } from "@/lib/slop-scorer";

export interface FixedResume {
  fullName: string;
  headline: string;
  contactLine: string;
  summary: string;
  skills: { category: string; items: string }[];
  projects: {
    name: string;
    tech: string;
    link: string;
    bullets: string[];
  }[];
  experience: {
    role: string;
    org: string;
    period: string;
    bullets: string[];
  }[];
  education: {
    degree: string;
    school: string;
    period: string;
    details: string;
  }[];
}

const MODEL_PRIORITY = [
  "nvidia/nemotron-3-ultra-550b-a55b",
  "qwen/qwen3-next-80b-a3b-instruct",
];

function extractJsonObject(rawText: string): FixedResume | null {
  const withoutThinking = rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const match = withoutThinking.match(/\{[\s\S]*\}/);
  if (!match) return null;

  try {
    return JSON.parse(match[0]) as FixedResume;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const resumeText = typeof body?.resumeText === "string" ? body.resumeText.trim() : "";
    const redFlags = Array.isArray(body?.redFlags) ? body.redFlags.join("; ") : "";

    if (resumeText.length < 40) {
      return NextResponse.json(
        { error: "Resume text is too short to rebuild." },
        { status: 400 }
      );
    }

    const apiKey = process.env.NVIDIA_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "NVIDIA_API_KEY is missing in .env.local." },
        { status: 500 }
      );
    }

    const safeText = anonymizeResumeText(resumeText).slice(0, 5000);
    let fixedResume: FixedResume | null = null;

    for (const model of MODEL_PRIORITY) {
      const response = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          max_tokens: 2048,
          chat_template_kwargs: { enable_thinking: false },
          messages: [
            {
              role: "system",
              content: `You are an expert technical recruiter rebuilding a student's resume into a crisp, honest, single-column ATS format.
Rules:
1. Eliminate ALL AI buzzwords (spearheaded, orchestrated, leveraged, robust, seamless, cutting-edge, dynamic, passionate, synergy).
2. Rewrite every bullet using concrete engineering verbs (Built, Reduced, Designed, Automated, Deployed, Debugged).
3. NEVER invent fake metrics. If a bullet lacks a number, insert a clear placeholder like [ADD METRIC: e.g., 35% faster load] so the student fills in real data.
4. Preserve only truthful projects, roles, and skills present in the original resume.
5. Respond with ONLY a valid JSON object matching this exact schema:
{
  "fullName": "Student Name (or YOUR NAME if missing)",
  "headline": "Short concrete role focus (e.g., B.Sc. Information Science | Embedded & Full-Stack Builder)",
  "contactLine": "email@example.com | +91 XXXXX XXXXX | github.com/username | City",
  "summary": "2 crisp, buzzword-free sentences focused on what they actually build.",
  "skills": [{ "category": "Languages", "items": "Python, TypeScript, C++" }],
  "projects": [
    {
      "name": "Project Title",
      "tech": "Tech stack used",
      "link": "github.com/...",
      "bullets": ["Concrete bullet 1", "Concrete bullet 2"]
    }
  ],
  "experience": [
    {
      "role": "Role Title",
      "org": "Organization",
      "period": "Dates",
      "bullets": ["Concrete bullet 1"]
    }
  ],
  "education": [
    {
      "degree": "Degree Name",
      "school": "University / School",
      "period": "Year - Year",
      "details": "GPA or relevant coursework"
    }
  ]
}`,
            },
            {
              role: "user",
              content: `Rebuild this resume into a clean Anti-Slop ATS JSON.\nRed flags to fix: ${redFlags || "Generic fluff and missing metrics"}\n\nOriginal anonymized resume:\n${safeText}`,
            },
          ],
        }),
      });

      if (!response.ok) {
        console.error(`Fix-resume NVIDIA error (${model}):`, await response.text());
        continue;
      }

      const data = await response.json();
      const rawContent = data?.choices?.[0]?.message?.content;
      if (typeof rawContent === "string") {
        const parsed = extractJsonObject(rawContent);
        if (parsed) {
          fixedResume = parsed;
          break;
        }
      }
    }

    if (!fixedResume) {
      return NextResponse.json(
        { error: "AI models were busy while rebuilding your resume. Please try again." },
        { status: 503 }
      );
    }

    return NextResponse.json({ fixedResume });
  } catch (error) {
    console.error("Fix-resume route error:", error);
    return NextResponse.json(
      { error: "Failed to generate fixed resume." },
      { status: 500 }
    );
  }
}