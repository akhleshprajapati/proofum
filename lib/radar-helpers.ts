export interface HackathonEvent {
  id: string;
  title: string;
  platform: string;
  organizer?: string;
  url: string;
  mode: "online" | "offline" | "hybrid";
  city: string;
  deadline: string;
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
  const target = new Date(`${deadline}T23:59:59`);
  if (Number.isNaN(target.getTime())) return 0;
  return Math.ceil((target.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function escapeIcsText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

export function downloadHackathonIcs(ev: HackathonEvent) {
  const parsedStart = new Date(`${ev.deadline}T00:00:00Z`);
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
