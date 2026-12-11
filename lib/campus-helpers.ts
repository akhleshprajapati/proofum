export interface AttendanceSubject {
  id: string;
  name: string;
  attended: number;
  total: number;
  target: number; // e.g., 75
}

export interface GpaCourse {
  id: string;
  name: string;
  credits: number;
  gradePoint: number; // 0 to 10
}

export interface CampusExam {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  type: "Midterm" | "Endsem" | "Quiz" | "Lab";
}

export interface StudentPerk {
  id: string;
  name: string;
  category: "Code & AI" | "Cloud" | "Design" | "Productivity";
  value: string;
  summary: string;
  eligibility: string;
  url: string;
}

export const GRADE_SCALE = [
  { label: "O / A+ (10)", points: 10 },
  { label: "A (9)", points: 9 },
  { label: "B+ (8)", points: 8 },
  { label: "B (7)", points: 7 },
  { label: "C (6)", points: 6 },
  { label: "P (5)", points: 5 },
  { label: "F (0)", points: 0 },
];

export const STUDENT_PERKS: StudentPerk[] = [
  {
    id: "github-pack",
    name: "GitHub Student Developer Pack",
    category: "Code & AI",
    value: "80+ Tools Free",
    summary: "Includes GitHub Pro, Copilot Student (unlimited completions + AI credits), Codespaces (180 core hrs/mo), and partner offers.",
    eligibility: "College email or dated student ID / enrollment letter (age 13+).",
    url: "https://education.github.com/pack",
  },
  {
    id: "jetbrains-pack",
    name: "JetBrains Student Pack",
    category: "Code & AI",
    value: "$199/yr Free",
    summary: "Full non-commercial access to 10 pro IDEs including PyCharm, IntelliJ IDEA, WebStorm, CLion, and DataGrip.",
    eligibility: "Verified student email or GitHub Education account; renewed annually.",
    url: "https://www.jetbrains.com/academy/student-pack/",
  },
  {
    id: "azure-students",
    name: "Microsoft Azure for Students",
    category: "Cloud",
    value: "$100 Credit",
    summary: "25+ free cloud services and $100 annual credit to deploy APIs, VMs, and databases with no credit card required.",
    eligibility: "Accredited university student aged 18+ with institutional email.",
    url: "https://azure.microsoft.com/en-us/free/students/",
  },
  {
    id: "nvidia-nim",
    name: "NVIDIA NIM Developer Free API",
    category: "Code & AI",
    value: "Free Prototyping",
    summary: "Free OpenAI-compatible API access to Nemotron 3 Ultra, Qwen, and DeepSeek models for student hackathons.",
    eligibility: "Free NVIDIA Developer account; no credit card required.",
    url: "https://build.nvidia.com",
  },
  {
    id: "figma-edu",
    name: "Figma Education Plan",
    category: "Design",
    value: "Pro Plan Free",
    summary: "Unlimited Figma design files, FigJam boards, and Dev Mode for hackathon UI prototypes and wireframes.",
    eligibility: "Verified college student status (valid 2 years, renewable).",
    url: "https://www.figma.com/education/",
  },
  {
    id: "notion-edu",
    name: "Notion Education Plus",
    category: "Productivity",
    value: "Plus Plan Free",
    summary: "Unlimited blocks, file uploads, and 30-day page history for semester notes, lab logs, and hackathon wikis.",
    eligibility: "Sign up with an institutional school email address.",
    url: "https://www.notion.com/product/notion-for-education",
  },
  {
    id: "vercel-hobby",
    name: "Vercel Hobby Hosting",
    category: "Cloud",
    value: "Free HTTPS Deploy",
    summary: "Zero-config Next.js hosting with automatic GitHub preview links, custom domains, and serverless API routes.",
    eligibility: "Free for personal and student non-commercial projects.",
    url: "https://vercel.com",
  },
];

export function calculateAttendanceStats(attended: number, total: number, targetPercent: number) {
  const safeTotal = Math.max(0, total);
  const safeAttended = Math.max(0, Math.min(attended, safeTotal));
  const target = Math.max(1, Math.min(100, targetPercent));
  const t = target / 100;

  if (safeTotal === 0) {
    return { percent: 100, isSafe: true, canSkip: 0, mustAttend: 0 };
  }

  const percent = Number(((safeAttended / safeTotal) * 100).toFixed(1));

  if (percent >= target) {
    const canSkip = Math.max(0, Math.floor(safeAttended / t - safeTotal));
    return { percent, isSafe: true, canSkip, mustAttend: 0 };
  }

  if (t >= 1) {
    return { percent, isSafe: false, canSkip: 0, mustAttend: 999 };
  }

  const mustAttend = Math.max(1, Math.ceil((t * safeTotal - safeAttended) / (1 - t)));
  return { percent, isSafe: false, canSkip: 0, mustAttend };
}

export function exportWorkspaceBackup() {
  const backup: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith("proofos_")) {
      const val = localStorage.getItem(key);
      if (val !== null) backup[key] = val;
    }
  }

  const payload = {
    app: "ProofOS",
    exportedAt: new Date().toISOString(),
    data: backup,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `proofos-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importWorkspaceBackup(file: File): Promise<number> {
  if (file.size > 1024 * 1024) {
    throw new Error("Backup file is too large (max 1 MB).");
  }
  const text = await file.text();
  const parsed = JSON.parse(text);
  const data = parsed?.data;
  if (!data || typeof data !== "object") {
    throw new Error("Invalid ProofOS backup file.");
  }

  let restoredCount = 0;
  for (const [key, val] of Object.entries(data)) {
    if (key.startsWith("proofos_") && typeof val === "string") {
      localStorage.setItem(key, val);
      restoredCount++;
    }
  }

  if (restoredCount === 0) {
    throw new Error("No ProofOS workspace entries found inside this file.");
  }
  return restoredCount;
}
