import { safeStorage } from "@/lib/safe-storage";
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
  costModel: "Free (Student Plan)" | "Free Tier / Limits" | "Credit Grant";
  summary: string;
  eligibility: string;
  regionAge: string;
  renewal: string;
  lastVerified: string;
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
    costModel: "Free (Student Plan)",
    summary: "Includes GitHub Pro, Copilot Student, Codespaces monthly quota, and partner cloud/domain credits.",
    eligibility: "School email or dated student ID / enrollment letter.",
    regionAge: "Global (including India) • Age 13+",
    renewal: "Re-verify student status every 2 years; partner offers vary.",
    lastVerified: "2026-12-12",
    url: "https://education.github.com/pack",
  },
  {
    id: "jetbrains-pack",
    name: "JetBrains Student Pack",
    category: "Code & AI",
    value: "$199/yr Free",
    costModel: "Free (Student Plan)",
    summary: "Full non-commercial access to pro IDEs including PyCharm, IntelliJ IDEA, WebStorm, CLion, and DataGrip.",
    eligibility: "Accredited university email, ISIC card, or GitHub Education verification.",
    regionAge: "Global (including India) • Enrolled students",
    renewal: "Free while enrolled; renew annually.",
    lastVerified: "2026-12-12",
    url: "https://www.jetbrains.com/academy/student-pack/",
  },
  {
    id: "azure-students",
    name: "Microsoft Azure for Students",
    category: "Cloud",
    value: "$100 Credit",
    costModel: "Credit Grant",
    summary: "25+ always-free cloud services plus $100 credit to deploy APIs, VMs, and databases without a credit card.",
    eligibility: "Institutional university email verification required.",
    regionAge: "Supported countries (including India) • Age 18+",
    renewal: "Credit valid 12 months; renewable while eligible.",
    lastVerified: "2026-12-12",
    url: "https://azure.microsoft.com/en-us/free/students/",
  },
  {
    id: "nvidia-nim",
    name: "NVIDIA NIM Developer API",
    category: "Code & AI",
    value: "Free Prototyping",
    costModel: "Free Tier / Limits",
    summary: "OpenAI-compatible API access to Nemotron, Qwen, and DeepSeek models for student hackathons.",
    eligibility: "Free NVIDIA Developer account; no student ID required.",
    regionAge: "Global (check regional availability) • Age 18+",
    renewal: "Rate-limited / credit-capped free prototyping tier.",
    lastVerified: "2026-12-12",
    url: "https://build.nvidia.com",
  },
  {
    id: "figma-edu",
    name: "Figma Education Plan",
    category: "Design",
    value: "Pro Plan Free",
    costModel: "Free (Student Plan)",
    summary: "Unlimited Figma design files, FigJam boards, and Dev Mode for hackathon UI prototypes and wireframes.",
    eligibility: "School email or enrollment document verification.",
    regionAge: "Global (including India) • Enrolled students",
    renewal: "Valid for 2 years; re-verify to renew.",
    lastVerified: "2026-12-12",
    url: "https://www.figma.com/education/",
  },
  {
    id: "notion-edu",
    name: "Notion Education Plus",
    category: "Productivity",
    value: "Plus Plan Free",
    costModel: "Free (Student Plan)",
    summary: "Unlimited blocks, file uploads, and 30-day page history for semester notes, lab logs, and hackathon wikis.",
    eligibility: "Sign up with an accredited institutional school email.",
    regionAge: "Global (including India) • Accredited institutions",
    renewal: "Active while school email remains valid.",
    lastVerified: "2026-12-12",
    url: "https://www.notion.com/product/notion-for-education",
  },
  {
    id: "vercel-hobby",
    name: "Vercel Hobby Hosting",
    category: "Cloud",
    value: "Free HTTPS Deploy",
    costModel: "Free Tier / Limits",
    summary: "Zero-config Next.js hosting with automatic GitHub previews, custom domains, and serverless functions.",
    eligibility: "GitHub/GitLab/Bitbucket account; non-commercial use only.",
    regionAge: "Global (including India) • Personal & student use",
    renewal: "Free indefinitely within Hobby bandwidth & compute quotas.",
    lastVerified: "2026-12-12",
    url: "https://vercel.com",
  },
];

export function calculateAttendanceStats(attended: number, total: number, targetPercent: number) {
  const safeTotal = Math.max(0, Math.floor(Number.isFinite(total) ? total : 0));
  const safeAttended = Math.max(0, Math.min(Math.floor(Number.isFinite(attended) ? attended : 0), safeTotal));
  const target = Math.max(1, Math.min(100, Number.isFinite(targetPercent) ? targetPercent : 75));
  const t = target / 100;

  if (safeTotal === 0) {
    return { percent: 0, isSafe: true, hasClasses: false, canSkip: 0, mustAttend: 0 };
  }

  const exactPercent = (safeAttended / safeTotal) * 100;
  const percent = Number(exactPercent.toFixed(1));

  if (exactPercent + 1e-9 >= target) {
    const canSkip = Math.max(0, Math.floor(safeAttended / t - safeTotal + 1e-9));
    return { percent, isSafe: true, hasClasses: true, canSkip, mustAttend: 0 };
  }

  if (t >= 1) {
    return { percent, isSafe: false, hasClasses: true, canSkip: 0, mustAttend: -1 };
  }

  const mustAttend = Math.max(1, Math.ceil((t * safeTotal - safeAttended - 1e-9) / (1 - t)));
  return { percent, isSafe: false, hasClasses: true, canSkip: 0, mustAttend };
}

export function exportWorkspaceBackup() {
  const backup: Record<string, string> = {};
  for (let i = 0; i < safeStorage.length; i++) {
    const key = safeStorage.key(i);
    if (key && key.startsWith("proofum_")) {
      const val = safeStorage.getItem(key);
      if (val !== null) backup[key] = val;
    }
  }

  const payload = {
    app: "Proofum",
    version: 1,
    exportedAt: new Date().toISOString(),
    data: backup,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `proofum-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importWorkspaceBackup(file: File): Promise<number> {
  if (file.size > 1024 * 1024) {
    throw new Error("Backup file is too large (max 1 MB).");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error("Backup file is not valid JSON.");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid Proofum backup format.");
  }

  const record = parsed as { app?: unknown; data?: unknown };
  if (record.app !== "Proofum" || !record.data || typeof record.data !== "object" || Array.isArray(record.data)) {
    throw new Error("Invalid Proofum backup file.");
  }

  const entries = Object.entries(record.data as Record<string, unknown>);
  if (entries.length > 50) {
    throw new Error("Backup contains too many entries.");
  }

  const validEntries: Array<[string, string]> = [];
  const keyPattern = /^proofum_[a-z0-9_]{1,64}$/i;

  for (const [key, val] of entries) {
    if (!keyPattern.test(key) || typeof val !== "string" || val.length > 512 * 1024) {
      continue;
    }
    // Validate JSON values when the stored payload is a JSON object/array
    const trimmed = val.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        JSON.parse(trimmed);
      } catch {
        throw new Error(`Corrupted JSON entry found for ${key}.`);
      }
    }
    validEntries.push([key, val]);
  }

  if (validEntries.length === 0) {
    throw new Error("No valid Proofum workspace entries found inside this file.");
  }

  for (const [key, val] of validEntries) {
    safeStorage.setItem(key, val);
  }
  return validEntries.length;
}
