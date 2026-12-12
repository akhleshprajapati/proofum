export interface HackathonEvent {
  id: string;
  title: string;
  platform: string;
  organizer?: string;
  url: string;
  mode: "online" | "offline" | "hybrid";
  city: string;
  deadline: string;
  deadlineConfirmed?: boolean;
  prize: string;
  degrees?: string[];
  years?: string[];
  teamSize?: string;
  requiresResume?: boolean;
  tags: string[];
  skills: string[];
  description?: string;
  isCustom?: boolean;
}

export interface RadarMeta {
  lastSynced: string;
  total: number;
  platforms: Record<string, number>;
}

export interface WarRoomNote {
  teamMembers: string;
  pitchIdea: string;
  repoUrl: string;
  checklist: {
    readme: boolean;
    demo: boolean;
    video: boolean;
    submitted: boolean;
  };
}

export const DEFAULT_WAR_ROOM: WarRoomNote = {
  teamMembers: "",
  pitchIdea: "",
  repoUrl: "",
  checklist: {
    readme: false,
    demo: false,
    video: false,
    submitted: false,
  },
};

export type EligibilityState = "eligible" | "unclear" | "ineligible";

export interface StudentFitProfile {
  degree: string;
  year: string;
  city: string;
  preferredMode: "any" | "online" | "offline" | "hybrid";
  skills: string;
}

export const DEFAULT_FIT_PROFILE: StudentFitProfile = {
  degree: "All",
  year: "All",
  city: "",
  preferredMode: "any",
  skills: "",
};

export interface FitEvaluation {
  status: "strong" | "verify" | "mismatch";
  label: string;
  degreeState: EligibilityState;
  yearState: EligibilityState;
  reasons: string[];
}

const SKILL_SYNONYMS: Record<string, string[]> = {
  "ai / ml": ["ai", "ml", "pytorch", "tensorflow", "llm", "rag", "nlp", "machine learning", "python"],
  "web / full-stack": ["react", "next.js", "nextjs", "node.js", "nodejs", "typescript", "javascript", "tailwind", "html", "css", "web"],
  "mobile / android": ["kotlin", "android", "flutter", "react native", "ios", "swift", "mobile"],
  "iot / hardware": ["esp32", "arduino", "iot", "embedded", "micropython", "robotics", "sensor", "hardware"],
  "data science": ["pandas", "numpy", "sql", "data", "analytics", "streamlit", "folium", "python"],
  "cloud / devops": ["docker", "kubernetes", "aws", "linux", "bash", "git", "github actions", "devops", "cloud"],
  "web3 / blockchain": ["web3", "blockchain", "solidity", "ethereum", "solana", "crypto"],
  "cybersecurity": ["security", "kali", "cyber", "ctf", "linux", "network"],
  "ui / ux": ["figma", "ui", "ux", "design", "css", "tailwind"],
};

export function isConfirmedDeadline(deadline: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(deadline || "").trim());
}

export function evaluateEligibility(
  values: string[] | undefined,
  selected: string,
  allLabel: string
): EligibilityState {
  if (!selected || selected === "All") return "eligible";
  const list = Array.isArray(values) ? values.map((v) => v.trim()).filter(Boolean) : [];
  if (
    list.length === 0 ||
    list.some((v) => v.toLowerCase().includes("check eligibility"))
  ) {
    return "unclear";
  }
  if (list.includes(allLabel) || list.includes(selected)) {
    return "eligible";
  }
  return "ineligible";
}

export function evaluateStudentFit(
  ev: HackathonEvent,
  profile: StudentFitProfile
): FitEvaluation {
  const degreeState = evaluateEligibility(ev.degrees, profile.degree, "All Degrees");
  const yearState = evaluateEligibility(ev.years, profile.year, "All Years");
  const reasons: string[] = [];

  if (degreeState === "ineligible") {
    reasons.push(`Degree mismatch (${(ev.degrees || []).join(", ")})`);
  } else if (degreeState === "unclear" && profile.degree !== "All") {
    reasons.push("Degree eligibility needs manual check");
  }

  if (yearState === "ineligible") {
    reasons.push(`Year mismatch (${(ev.years || []).join(", ")})`);
  } else if (yearState === "unclear" && profile.year !== "All") {
    reasons.push("Study year needs manual check");
  }

  if (profile.preferredMode !== "any" && ev.mode !== profile.preferredMode) {
    reasons.push(`Mode is ${ev.mode} (prefer ${profile.preferredMode})`);
  } else if (profile.preferredMode !== "any") {
    reasons.push(`Matches ${ev.mode} format`);
  }

  const cityQuery = profile.city.trim().toLowerCase();
  if (cityQuery && ev.mode !== "online") {
    if (ev.city.toLowerCase().includes(cityQuery)) {
      reasons.push(`In ${ev.city}`);
    } else {
      reasons.push(`Location: ${ev.city}`);
    }
  }

  const profileTokens = profile.skills
    .split(/[,/|\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 2);
  if (profileTokens.length > 0) {
    const match = computeSkillMatch(ev.skills || [], profileTokens);
    if (match.matched.length > 0) {
      reasons.push(`Matches skills: ${match.matched.slice(0, 3).join(", ")}`);
    }
  }

  if (degreeState === "ineligible" || yearState === "ineligible") {
    return {
      status: "mismatch",
      label: "Not Eligible",
      degreeState,
      yearState,
      reasons,
    };
  }

  if (degreeState === "unclear" || yearState === "unclear") {
    return {
      status: "verify",
      label: "Verify Eligibility",
      degreeState,
      yearState,
      reasons: reasons.length ? reasons : ["Check organizer page for exact eligibility"],
    };
  }

  return {
    status: "strong",
    label: "Confirmed Fit",
    degreeState,
    yearState,
    reasons: reasons.length ? reasons : ["Matches your selected filters"],
  };
}

export function buildReportListingUrl(ev: HackathonEvent): string {
  const title = `[Radar Listing] Incorrect details: ${ev.title}`;
  const body = [
    "Please review this Hackathon Radar listing:",
    "",
    `- **Title:** ${ev.title}`,
    `- **Platform:** ${ev.platform}`,
    `- **URL:** ${ev.url}`,
    `- **City / Mode:** ${ev.city} (${ev.mode})`,
    `- **Deadline shown:** ${ev.deadline}`,
    "",
    "**What is wrong?** (e.g., expired, wrong city, wrong deadline, not a hackathon)",
    "- ",
  ].join("\n");

  const params = new URLSearchParams({ title, body });
  return `https://github.com/akhleshprajapati/proofos/issues/new?${params.toString()}`;
}

export function computeSkillMatch(
  eventSkills: string[],
  resumeTokens: string[]
): { percent: number; matched: string[] } {
  if (!eventSkills.length || !resumeTokens.length) {
    return { percent: 0, matched: [] };
  }

  const matched: string[] = [];

  for (const rawSkill of eventSkills) {
    const skillLow = rawSkill.toLowerCase().trim();
    if (skillLow === "open innovation") continue;

    const expanded = SKILL_SYNONYMS[skillLow] ?? [skillLow];
    const isHit = resumeTokens.some((tok) =>
      expanded.some((kw) => tok.includes(kw) || kw.includes(tok))
    );

    if (isHit) {
      matched.push(rawSkill);
    }
  }

  const denominator = eventSkills.filter(
    (s) => s.toLowerCase().trim() !== "open innovation"
  ).length;
  if (denominator === 0) return { percent: 0, matched: [] };

  const percent = Math.min(100, Math.round((matched.length / denominator) * 100));
  return { percent, matched };
}

export function getDaysLeft(deadline: string): number {
  if (!isConfirmedDeadline(deadline)) return Number.POSITIVE_INFINITY;
  const target = new Date(`${deadline}T23:59:59`);
  if (Number.isNaN(target.getTime())) return Number.POSITIVE_INFINITY;
  return Math.ceil((target.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function escapeIcsText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

export function downloadHackathonIcs(ev: HackathonEvent) {
  const parsedStart = isConfirmedDeadline(ev.deadline)
    ? new Date(`${ev.deadline}T00:00:00Z`)
    : new Date(NaN);
  const baseDate = Number.isNaN(parsedStart.getTime()) ? new Date() : parsedStart;
  const startDate = baseDate.toISOString().slice(0, 10).replace(/-/g, "");
  const endObj = new Date(baseDate.getTime());
  endObj.setUTCDate(endObj.getUTCDate() + 1);
  const endDate = endObj.toISOString().slice(0, 10).replace(/-/g, "");

  const safeUid = (ev.id || "event").replace(/[^a-zA-Z0-9._-]/g, "");
  const safeUrl = /^https?:\/\//i.test(ev.url || "") ? ev.url.replace(/[\r\n]+/g, "").trim() : "";
  const stamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ProofOS//Hackathon Radar//EN",
    "BEGIN:VEVENT",
    `UID:${safeUid}@proofos.local`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${startDate}`,
    `DTEND;VALUE=DATE:${endDate}`,
    `SUMMARY:${escapeIcsText(`Deadline: ${ev.title} (${ev.platform})`)}`,
    `LOCATION:${escapeIcsText(`${ev.mode.toUpperCase()} - ${ev.city}`)}`,
    `DESCRIPTION:${escapeIcsText(`Prize: ${ev.prize}\nSkills: ${ev.skills.join(", ")}\nLink: ${safeUrl || "N/A"}`)}`,
    ...(safeUrl ? [`URL:${safeUrl}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${ev.id.slice(0, 32)}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
