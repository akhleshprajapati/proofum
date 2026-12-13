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

export interface SavedResumeVersion {
  id: string;
  label: string;
  updatedAt: string;
  targetName?: string;
  resume: FixedResume;
}

export interface TailorTarget {
  source: "hackathon" | "jd";
  title: string;
  skills: string[];
  description: string;
}

export function resumeToPlainText(resume: FixedResume): string {
  const parts: string[] = [
    resume.fullName,
    resume.headline,
    resume.summary,
    ...resume.skills.map((s) => `${s.category}: ${s.items}`),
    ...resume.projects.flatMap((p) => [`${p.name} (${p.tech})`, ...p.bullets]),
    ...resume.experience.flatMap((e) => [`${e.role} at ${e.org}`, ...e.bullets]),
    ...resume.education.map((ed) => `${ed.degree} ${ed.school} ${ed.details}`),
  ];
  return parts.filter(Boolean).join("\n");
}

export function countPendingMetrics(resume: FixedResume): number {
  const allLines = [
    resume.summary,
    ...resume.projects.flatMap((p) => p.bullets),
    ...resume.experience.flatMap((e) => e.bullets),
  ];
  return allLines.filter((line) => /\[ADD/i.test(line)).length;
}

export function extractSkillTokens(resume: FixedResume): string[] {
  const raw = [
    ...resume.skills.map((s) => s.items),
    ...resume.projects.map((p) => p.tech),
  ].join(",");

  const tokens = raw
    .split(/[,/|•]+/)
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length >= 2);

  return Array.from(new Set(tokens));
}

const COMMON_TECH_KEYWORDS = [
  "python", "javascript", "typescript", "react", "next.js", "node.js", "tailwind",
  "kotlin", "android", "java", "c++", "c#", "rust", "go", "sql", "postgresql",
  "mongodb", "sqlite", "docker", "kubernetes", "linux", "bash", "git", "aws",
  "esp32", "arduino", "iot", "embedded", "micropython", "ai", "ml", "pytorch",
  "tensorflow", "llm", "rag", "pandas", "numpy", "fastapi", "streamlit", "figma",
  "ui/ux", "dsa", "system design", "apis", "graphql", "blockchain", "web3",
];

export function computeTargetMatch(
  resumeText: string,
  targetSkills: string[],
  description: string
): { score: number; matched: string[]; missing: string[] } {
  const descLower = description.toLowerCase();
  const extractedFromDesc = COMMON_TECH_KEYWORDS.filter((kw) =>
    descLower.includes(kw)
  );

  const normalizedTargets = Array.from(
    new Set(
      [...targetSkills, ...extractedFromDesc]
        .map((s) => s.trim())
        .filter((s) => s.length >= 2)
    )
  );

  if (normalizedTargets.length === 0) {
    return { score: 0, matched: [], missing: [] };
  }

  const hay = resumeText.toLowerCase();
  const matched: string[] = [];
  const missing: string[] = [];

  for (const kw of normalizedTargets) {
    if (hay.includes(kw.toLowerCase())) {
      matched.push(kw);
    } else {
      missing.push(kw);
    }
  }

  const score = Math.round((matched.length / normalizedTargets.length) * 100);
  return { score, matched, missing };
}

export function downloadScorecardPng(params: {
  beforeSlop: number;
  afterSlop: number;
  beforeProof: number;
  afterProof: number;
  buzzwordsRemoved: number;
  targetName?: string;
}) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Dark gradient background
  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, "#09090b");
  bg.addColorStop(1, "#1e1b4b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);

  // Outer card frame
  ctx.strokeStyle = "#3f3f46";
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, 1128, 558);

  // Header
  ctx.fillStyle = "#34d399";
  ctx.font = "bold 26px sans-serif";
  ctx.fillText("PROOFUM // ANTI-SLOP RESUME SCORECARD", 76, 102);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 46px sans-serif";
  const subtitle = params.targetName
    ? `Tailored for: ${params.targetName.slice(0, 38)}`
    : "Before vs. After Builder Proof";
  ctx.fillText(subtitle, 76, 168);

  // Left box: AI-Slop Risk
  ctx.fillStyle = "rgba(24, 24, 27, 0.85)";
  ctx.fillRect(76, 220, 490, 260);
  ctx.strokeStyle = "#7c3aed";
  ctx.lineWidth = 2;
  ctx.strokeRect(76, 220, 490, 260);

  ctx.fillStyle = "#a1a1aa";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText("AI-SLOP RISK", 110, 270);

  ctx.fillStyle = "#f87171";
  ctx.font = "bold 72px sans-serif";
  ctx.fillText(`${params.beforeSlop}%`, 110, 365);

  ctx.fillStyle = "#71717a";
  ctx.font = "bold 52px sans-serif";
  ctx.fillText("→", 275, 360);

  ctx.fillStyle = "#34d399";
  ctx.font = "bold 72px sans-serif";
  ctx.fillText(`${params.afterSlop}%`, 345, 365);

  ctx.fillStyle = "#d4d4d8";
  ctx.font = "20px sans-serif";
  ctx.fillText(`${params.buzzwordsRemoved} AI clichés eliminated`, 110, 435);

  // Right box: Human Proof Score
  ctx.fillStyle = "rgba(24, 24, 27, 0.85)";
  ctx.fillRect(620, 220, 504, 260);
  ctx.strokeStyle = "#34d399";
  ctx.lineWidth = 2;
  ctx.strokeRect(620, 220, 504, 260);

  ctx.fillStyle = "#a1a1aa";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText("HUMAN PROOF SCORE", 654, 270);

  ctx.fillStyle = "#a78bfa";
  ctx.font = "bold 72px sans-serif";
  ctx.fillText(`${params.beforeProof}%`, 654, 365);

  ctx.fillStyle = "#71717a";
  ctx.font = "bold 52px sans-serif";
  ctx.fillText("→", 815, 360);

  ctx.fillStyle = "#34d399";
  ctx.font = "bold 72px sans-serif";
  ctx.fillText(`${params.afterProof}%`, 885, 365);

  ctx.fillStyle = "#d4d4d8";
  ctx.font = "20px sans-serif";
  ctx.fillText("ATS-clean single-column format verified", 654, 435);

  // Footer
  ctx.fillStyle = "#71717a";
  ctx.font = "20px sans-serif";
  ctx.fillText("Built locally with Proofum • Zero Login • Zero Slop", 76, 550);

  const link = document.createElement("a");
  link.download = "proofum-scorecard.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}
