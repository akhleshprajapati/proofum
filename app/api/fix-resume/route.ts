import { NextResponse } from "next/server";
import { checkOrigin, checkRateLimit, fetchWithTimeout, readJsonBody, scrubPii } from "@/lib/api-guard";

export const maxDuration = 60;
import { anonymizeResumeText } from "@/lib/slop-scorer";
import type { FixedResume, TailorTarget } from "@/lib/resume-helpers";

export type { FixedResume };

const MODEL_PRIORITY = [
  "nvidia/nemotron-3-ultra-550b-a55b",
  "nvidia/nemotron-3.5-lightning-30b-a3b",
];

function asText(val: unknown, fallback = ""): string {
  return typeof val === "string" && val.trim() ? val.trim() : fallback;
}

function asBullets(val: unknown, max = 6): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim())
    .slice(0, max);
}

function extractJsonObject(rawText: string): FixedResume | null {
  const withoutThinking = rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const match = withoutThinking.match(/\{[\s\S]*\}/);
  if (!match) return null;

  try {
    const parsed = JSON.parse(match[0]) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;

    const skills = Array.isArray(parsed.skills)
      ? parsed.skills
          .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === "object"))
          .map((s) => ({
            category: asText(s.category, "Skills"),
            items: Array.isArray(s.items)
              ? s.items.filter((i): i is string => typeof i === "string" && i.trim().length > 0).join(", ")
              : asText(s.items),
          }))
          .filter((s) => s.items.length > 0)
          .slice(0, 10)
      : [];

    const projects = Array.isArray(parsed.projects)
      ? parsed.projects
          .filter((pr): pr is Record<string, unknown> => Boolean(pr && typeof pr === "object"))
          .map((pr) => ({
            name: asText(pr.name),
            tech: asText(pr.tech),
            link: asText(pr.link),
            bullets: asBullets(pr.bullets, 6),
          }))
          .filter((pr) => pr.name.length > 0)
          .slice(0, 8)
      : [];

    const experience = Array.isArray(parsed.experience)
      ? parsed.experience
          .filter((ex): ex is Record<string, unknown> => Boolean(ex && typeof ex === "object"))
          .map((ex) => ({
            role: asText(ex.role),
            org: asText(ex.org),
            period: asText(ex.period),
            bullets: asBullets(ex.bullets, 6),
          }))
          .filter((ex) => ex.role.length > 0 || ex.org.length > 0)
          .slice(0, 8)
      : [];

    const education = Array.isArray(parsed.education)
      ? parsed.education
          .filter((ed): ed is Record<string, unknown> => Boolean(ed && typeof ed === "object"))
          .map((ed) => ({
            degree: asText(ed.degree),
            school: asText(ed.school),
            period: asText(ed.period),
            details: asText(ed.details),
          }))
          .filter((ed) => ed.degree.length > 0 || ed.school.length > 0)
          .slice(0, 5)
      : [];

    return {
      fullName: asText(parsed.fullName, "YOUR NAME"),
      headline: asText(parsed.headline, "Student Developer"),
      contactLine: asText(parsed.contactLine, "email@example.com | github.com/username"),
      summary: asText(parsed.summary),
      skills,
      projects,
      experience,
      education,
    };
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
    const redFlags = Array.isArray(body?.redFlags) ? body.redFlags.join("; ") : "";
    const tailorTarget: TailorTarget | null =
      body?.tailorTarget && typeof body.tailorTarget.title === "string"
        ? body.tailorTarget
        : null;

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
    const tailoringInstructions = tailorTarget?.title
      ? `\nTARGET TAILORING CONTEXT (${tailorTarget.source.toUpperCase()}):
- Target Title: ${tailorTarget.title}
- Target Skills/Tech: ${tailorTarget.skills.join(", ") || "Not specified"}
- Target Requirements / Theme: ${tailorTarget.description.slice(0, 1200) || "General screening"}
TAILORING RULES:
- Reorder projects and skill categories so the ones closest to "${tailorTarget.title}" appear FIRST.
- Adapt the headline and 2-sentence summary specifically for this ${tailorTarget.source} screening.
- Emphasize genuine matching work from the original resume; NEVER fabricate skills or projects the student does not have.\n`
      : "";

    let fixedResume: FixedResume | null = null;

    for (const model of MODEL_PRIORITY) {
      try {
  const response = await fetchWithTimeout("https://integrate.api.nvidia.com/v1/chat/completions", {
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
  3. NEVER invent fake metrics or fake skills. If a bullet lacks a number, insert a clear placeholder like [ADD METRIC: e.g., 35% faster load].
  4. Preserve only truthful projects, roles, and skills present in the original resume.
  5. Respond with ONLY a valid JSON object matching this exact schema:
  {
    "fullName": "Student Name (or YOUR NAME if missing)",
    "headline": "Short concrete role focus",
    "contactLine": "email@example.com | +91 XXXXX XXXXX | github.com/username",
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
                content: `Rebuild this resume into a clean Anti-Slop ATS JSON.\nRed flags to fix: ${redFlags || "Generic fluff and missing metrics"}${tailoringInstructions}\nOriginal anonymized resume:\n${safeText}`,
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
      } catch (err) {
        console.error(`Fix-resume request failed (${model}):`, err instanceof Error ? err.message : err);
        continue;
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
