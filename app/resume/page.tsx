"use client";

import { safeStorage } from "@/lib/safe-storage";

import { useState, useRef, useEffect } from "react";
import {
  Flame,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
  ArrowRight,
  FileText,
  RefreshCw,
  Upload,
  Wand2,
  Printer,
  CheckCircle2,
  BookmarkCheck,
  Plus,
  Trash2,
  Target,
  Award,
  Download,
  FolderOpen,
  X,
} from "lucide-react";
import { analyzeResumeLocally, type LocalAnalysis } from "@/lib/slop-scorer";
import { extractTextFromFile } from "@/lib/file-extract";
import {
  type FixedResume,
  type SavedResumeVersion,
  type TailorTarget,
  resumeToPlainText,
  countPendingMetrics,
  computeTargetMatch,
  downloadScorecardPng,
} from "@/lib/resume-helpers";

interface RewriteItem {
  before: string;
  after: string;
  why: string;
}

interface RoastResult {
  localAnalysis: LocalAnalysis;
  aiFeedback: {
    roastOneLiner: string;
    redFlags: string[];
    rewrites: RewriteItem[];
  } | null;
  warning?: string;
}

const SAMPLE_SLOP_RESUME = `RAHUL SHARMA | rahul.dev@example.com | +91 98765 43210
Passionate, results-driven Computer Science student seeking a dynamic role in a fast-paced environment.

EDUCATION
B.Tech Computer Science, ABC Institute of Technology (2024 - 2028)

PROJECTS
Smart E-Commerce Platform (React, Node.js, Docker, Kubernetes, PyTorch)
- Spearheaded the development of a cutting-edge, robust, and seamless web application.
- Leveraged innovative modern technologies to deliver a game-changer user experience.
- Collaborated as a detail-oriented team player and utilized best practices.

EXPERIENCE
Web Development Intern, Local Tech Studio (May 2026 - Jul 2026)
- Orchestrated frontend improvements and fostered synergy across the engineering team.
- Worked on backend APIs and improved overall website performance.`;

export default function ResumeStudioPage() {
  const [resumeText, setResumeText] = useState("");
  const [extractStatus, setExtractStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [fixing, setFixing] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<RoastResult | null>(null);
  const [fixedResume, setFixedResume] = useState<FixedResume | null>(null);
  const [afterScore, setAfterScore] = useState<LocalAnalysis | null>(null);

  // Upgrade #1: Multi-Version Browser Vault
  const [vault, setVault] = useState<SavedResumeVersion[]>([]);
  const [versionLabel, setVersionLabel] = useState("Main ATS Resume");
  const [savedBanner, setSavedBanner] = useState("");

  // Upgrade #4 + Hackathon Tailoring
  const [showTailor, setShowTailor] = useState(false);
  const [targetSource, setTargetSource] = useState<"hackathon" | "jd">("jd");
  const [targetTitle, setTargetTitle] = useState("");
  const [targetSkillsText, setTargetSkillsText] = useState("");
  const [targetDescription, setTargetDescription] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const rawVault = safeStorage.getItem("proofum_resume_vault");
      if (rawVault) {
        const parsed: SavedResumeVersion[] = JSON.parse(rawVault);
        setVault(parsed);
        if (parsed.length > 0) {
          setFixedResume(parsed[0].resume);
          setResumeText(resumeToPlainText(parsed[0].resume));
          setVersionLabel(parsed[0].label);
        }
      } else {
        const legacy = safeStorage.getItem("proofum_latest_resume");
        if (legacy) {
          const parsed: FixedResume = JSON.parse(legacy);
          setFixedResume(parsed);
          setResumeText(resumeToPlainText(parsed));
        }
      }

      // Auto-load target if student clicked "Tailor Resume" from Hackathon Radar
      const rawTarget = safeStorage.getItem("proofum_tailor_target");
      if (rawTarget) {
        const t: TailorTarget = JSON.parse(rawTarget);
        setTargetSource(t.source || "hackathon");
        setTargetTitle(t.title || "");
        setTargetSkillsText((t.skills || []).join(", "));
        setTargetDescription(t.description || "");
        setShowTailor(true);
        if (t.title) {
          setVersionLabel(`${t.title.slice(0, 26)} Resume`);
        }
        safeStorage.removeItem("proofum_tailor_target");
      }
    } catch (err) {
      console.error("Failed to load local vault:", err);
    }
  }, []);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError("");
    setExtractStatus("Preparing file...");
    try {
      const extracted = await extractTextFromFile(file, (msg) => setExtractStatus(msg));
      if (extracted.length < 20) {
        setError("Could not read enough text from that file. Try a sharper photo or a text PDF.");
      } else {
        setResumeText(extracted);
        setResult(null);
        setAfterScore(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to read uploaded file.");
    } finally {
      setExtractStatus("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleRoast() {
    setError("");
    setLoading(true);
    setAfterScore(null);
    try {
      const res = await fetch("/api/roast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to analyze resume.");
        return;
      }
      setResult(data);
    } catch {
      setError("Request timed out or lost connection. Please try again in a moment.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerateFixedResume() {
    if (resumeText.trim().length < 40) {
      setError("Paste or upload your resume first before generating a tailored ATS version.");
      return;
    }

    setError("");
    setFixing(true);
    setAfterScore(null);

    const foundEmail = resumeText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0];
    const foundPhone = resumeText.match(/(\+?\d[\d\s()-]{8,15}\d)/)?.[0];

    const parsedSkills = targetSkillsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const tailorTarget: TailorTarget | null = targetTitle.trim()
      ? {
          source: targetSource,
          title: targetTitle.trim(),
          skills: parsedSkills,
          description: targetDescription.trim(),
        }
      : null;

    try {
      const res = await fetch("/api/fix-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText,
          redFlags: result?.aiFeedback?.redFlags ?? [],
          tailorTarget,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to rebuild resume.");
        return;
      }

      const rebuilt: FixedResume = data.fixedResume;
      const foundGithub = resumeText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9_-]+/i)?.[0];
      const foundLinkedin = resumeText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+/i)?.[0];
      const existingParts = (rebuilt.contactLine || "")
        .split("|")
        .map((s) => s.trim())
        .filter((s) => s && !/redacted|yourusername|example\.com/i.test(s));

      const mergedParts: string[] = [];
      for (const item of [foundEmail, foundPhone, foundGithub, foundLinkedin, ...existingParts]) {
        if (item && !mergedParts.some((entry) => entry.toLowerCase() === item.toLowerCase())) {
          mergedParts.push(item);
        }
      }
      if (mergedParts.length > 0) {
        rebuilt.contactLine = mergedParts.join(" | ");
      }
      setFixedResume(rebuilt);
      setAfterScore(analyzeResumeLocally(resumeToPlainText(rebuilt)));
    } catch {
      setError("Network error while rebuilding resume.");
    } finally {
      setFixing(false);
    }
  }

  function handleSaveVersion() {
    if (!fixedResume) return;
    const label = versionLabel.trim() || "Untitled ATS Resume";
    const existingIdx = vault.findIndex(
      (v) => v.label.toLowerCase() === label.toLowerCase()
    );
    const entry: SavedResumeVersion = {
      id: existingIdx >= 0 ? vault[existingIdx].id : `ver_${Date.now()}`,
      label,
      updatedAt: new Date().toLocaleDateString(),
      targetName: targetTitle.trim() || undefined,
      resume: fixedResume,
    };

    const nextVault =
      existingIdx >= 0
        ? [entry, ...vault.filter((_, i) => i !== existingIdx)]
        : [entry, ...vault];

    setVault(nextVault);
    safeStorage.setItem("proofum_resume_vault", JSON.stringify(nextVault));
    safeStorage.setItem("proofum_latest_resume", JSON.stringify(fixedResume));
    setSavedBanner(`Saved "${label}" to browser vault!`);
    setTimeout(() => setSavedBanner(""), 3000);
  }

  function handleLoadVersion(ver: SavedResumeVersion) {
    setFixedResume(ver.resume);
    setResumeText(resumeToPlainText(ver.resume));
    setVersionLabel(ver.label);
    setAfterScore(analyzeResumeLocally(resumeToPlainText(ver.resume)));
    safeStorage.setItem("proofum_latest_resume", JSON.stringify(ver.resume));
  }

  function handleDeleteVersion(id: string) {
    const nextVault = vault.filter((v) => v.id !== id);
    setVault(nextVault);
    safeStorage.setItem("proofum_resume_vault", JSON.stringify(nextVault));
    if (nextVault.length > 0) {
      safeStorage.setItem("proofum_latest_resume", JSON.stringify(nextVault[0].resume));
    } else {
      safeStorage.removeItem("proofum_latest_resume");
    }
  }

  function handleReScoreFixed() {
    if (!fixedResume) return;
    setAfterScore(analyzeResumeLocally(resumeToPlainText(fixedResume)));
  }

  // Upgrade #2: Full Editor Mutations
  function addSkillRow() {
    if (!fixedResume) return;
    setFixedResume({
      ...fixedResume,
      skills: [...fixedResume.skills, { category: "Tools", items: "Git, Linux" }],
    });
  }

  function removeSkillRow(idx: number) {
    if (!fixedResume) return;
    setFixedResume({
      ...fixedResume,
      skills: fixedResume.skills.filter((_, i) => i !== idx),
    });
  }

  function addProject() {
    if (!fixedResume) return;
    setFixedResume({
      ...fixedResume,
      projects: [
        ...fixedResume.projects,
        {
          name: "New Project Name",
          tech: "Tech Stack",
          link: "github.com/username/repo",
          bullets: ["Built [feature] using [tool], improving [ADD METRIC]"],
        },
      ],
    });
  }

  function removeProject(pIdx: number) {
    if (!fixedResume) return;
    setFixedResume({
      ...fixedResume,
      projects: fixedResume.projects.filter((_, i) => i !== pIdx),
    });
  }

  function addProjectBullet(pIdx: number) {
    if (!fixedResume) return;
    setFixedResume({
      ...fixedResume,
      projects: fixedResume.projects.map((p, i) =>
        i === pIdx ? { ...p, bullets: [...p.bullets, "Implemented [detail] with [ADD METRIC]"] } : p
      ),
    });
  }

  function removeProjectBullet(pIdx: number, bIdx: number) {
    if (!fixedResume) return;
    setFixedResume({
      ...fixedResume,
      projects: fixedResume.projects.map((p, i) =>
        i === pIdx ? { ...p, bullets: p.bullets.filter((_, j) => j !== bIdx) } : p
      ),
    });
  }

  function updateProjectBullet(pIdx: number, bIdx: number, value: string) {
    if (!fixedResume) return;
    setFixedResume({
      ...fixedResume,
      projects: fixedResume.projects.map((p, i) =>
        i === pIdx
          ? { ...p, bullets: p.bullets.map((b, j) => (j === bIdx ? value : b)) }
          : p
      ),
    });
  }

  function addExperience() {
    if (!fixedResume) return;
    setFixedResume({
      ...fixedResume,
      experience: [
        ...fixedResume.experience,
        {
          role: "Role Title",
          org: "Organization",
          period: "Month Year - Present",
          bullets: ["Delivered [task] resulting in [ADD METRIC]"],
        },
      ],
    });
  }

  function removeExperience(eIdx: number) {
    if (!fixedResume) return;
    setFixedResume({
      ...fixedResume,
      experience: fixedResume.experience.filter((_, i) => i !== eIdx),
    });
  }

  function addExperienceBullet(eIdx: number) {
    if (!fixedResume) return;
    setFixedResume({
      ...fixedResume,
      experience: fixedResume.experience.map((exp, i) =>
        i === eIdx
          ? { ...exp, bullets: [...exp.bullets, "Automated [workflow], saving [ADD METRIC]"] }
          : exp
      ),
    });
  }

  function removeExperienceBullet(eIdx: number, bIdx: number) {
    if (!fixedResume) return;
    setFixedResume({
      ...fixedResume,
      experience: fixedResume.experience.map((exp, i) =>
        i === eIdx ? { ...exp, bullets: exp.bullets.filter((_, j) => j !== bIdx) } : exp
      ),
    });
  }

  function updateExperienceBullet(eIdx: number, bIdx: number, value: string) {
    if (!fixedResume) return;
    setFixedResume({
      ...fixedResume,
      experience: fixedResume.experience.map((exp, i) =>
        i === eIdx
          ? { ...exp, bullets: exp.bullets.map((b, j) => (j === bIdx ? value : b)) }
          : exp
      ),
    });
  }

  function addEducation() {
    if (!fixedResume) return;
    setFixedResume({
      ...fixedResume,
      education: [
        ...fixedResume.education,
        {
          degree: "Degree / Program",
          school: "University Name",
          period: "2026 - 2030",
          details: "Relevant coursework or GPA",
        },
      ],
    });
  }

  function removeEducation(idx: number) {
    if (!fixedResume) return;
    setFixedResume({
      ...fixedResume,
      education: fixedResume.education.filter((_, i) => i !== idx),
    });
  }

  const parsedTargetSkills = targetSkillsText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const activeTextForMatch = fixedResume ? resumeToPlainText(fixedResume) : resumeText;
  const targetMatch = computeTargetMatch(
    activeTextForMatch,
    parsedTargetSkills,
    targetDescription
  );
  const pendingMetrics = fixedResume ? countPendingMetrics(fixedResume) : 0;
  const beforeScore = result?.localAnalysis ?? (resumeText.length >= 40 ? analyzeResumeLocally(resumeText) : null);

  return (
    <div className="min-h-screen bg-[#F8FAFF] text-[#0F172A] selection:bg-[#DBEAFE] print:bg-white print:text-black">
      <main className="max-w-5xl mx-auto px-4 py-10 print:p-0 print:max-w-none animate-fade-up">
        <div className="print:hidden">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fuchsia-50 dark:bg-fuchsia-950/40 border border-fuchsia-200 dark:border-fuchsia-800/60 text-fuchsia-700 dark:text-fuchsia-300 text-xs font-medium mb-4">
              <ShieldCheck className="w-3.5 h-3.5 text-fuchsia-700 dark:text-fuchsia-400" />
              Zero Database • Multi-Version Vault • Hackathon &amp; JD Tailoring
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight mb-3">
              Roast the slop.{" "}
              <span className="bg-gradient-to-r from-fuchsia-700 to-pink-600 dark:from-fuchsia-400 dark:to-pink-400 bg-clip-text text-transparent">
                Tailor real proof.
              </span>
            </h1>
            <p className="text-slate-600 text-base">
              Upload a PDF or photo, roast generic fluff, tailor for any specific hackathon
              or internship role, and export an ATS-clean vector PDF.
            </p>
          </div>

          {/* Compact 3-Step Guide */}
          <div className="mb-6 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            {[
              { step: "1", text: "Upload a PDF/photo or paste your resume text—parsed locally in your browser." },
              { step: "2", text: "Click Roast & Fix to strip vague fluff and tailor bullets to a hackathon or JD." },
              { step: "3", text: "Save versions in your local vault and export an ATS-clean vector PDF." },
            ].map((g) => (
              <div
                key={g.step}
                className="flex items-start gap-2.5 rounded-xl bg-white/90 dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 px-3.5 py-2.5"
              >
                <span className="h-5 w-5 rounded-full bg-fuchsia-100 dark:bg-fuchsia-950/60 text-fuchsia-700 dark:text-fuchsia-300 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {g.step}
                </span>
                <p className="text-slate-600 dark:text-slate-300 leading-snug">{g.text}</p>
              </div>
            ))}
          </div>

          {/* Upgrade #1: Multi-Version Browser Vault Bar */}
          {vault.length > 0 && (
            <section className="mb-6 bg-white border border-[#DBEAFE] rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <FolderOpen className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  Saved Resume Vault ({vault.length} local versions)
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {vault.map((ver) => (
                  <div
                    key={ver.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => handleLoadVersion(ver)}
                      className="text-[#0F172A] hover:text-[#1D4ED8] font-medium cursor-pointer"
                    >
                      {ver.label}
                      <span className="text-slate-500 ml-1.5">({ver.updatedAt})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteVersion(ver.id)}
                      title="Delete version"
                      className="text-slate-500 hover:text-red-700 cursor-pointer ml-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Upgrade #4 + Hackathon-Specific Resume Tailoring */}
          <section className="mb-6 bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#BFDBFE] rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-fuchsia-700" />
                <span className="text-sm font-bold text-[#0F172A]">
                  {targetTitle
                    ? `Tailoring for: ${targetTitle}`
                    : "Tailor for a Specific Hackathon or Job Description (Optional)"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {targetTitle && (
                  <button
                    type="button"
                    onClick={() => {
                      setTargetTitle("");
                      setTargetSkillsText("");
                      setTargetDescription("");
                    }}
                    className="text-xs px-2.5 py-1 rounded-lg bg-fuchsia-50 text-slate-600 hover:text-red-700 cursor-pointer"
                  >
                    Clear Target
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowTailor((prev) => !prev)}
                  className="text-xs px-3 py-1.5 rounded-lg bg-[#DBEAFE] text-[#1D4ED8] border border-[#BFDBFE] hover:bg-[#DBEAFE] cursor-pointer"
                >
                  {showTailor ? "Hide Panel" : "Configure Target"}
                </button>
              </div>
            </div>

            {showTailor && (
              <div className="mt-4 pt-4 border-t border-[#DBEAFE] space-y-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setTargetSource("hackathon")}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      targetSource === "hackathon"
                        ? "bg-[#0F172A] text-white"
                        : "bg-[#F8FAFF] text-slate-600 border border-[#DBEAFE]"
                    }`}
                  >
                    Hackathon Screening Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetSource("jd")}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      targetSource === "jd"
                        ? "bg-[#0F172A] text-white"
                        : "bg-[#F8FAFF] text-slate-600 border border-[#DBEAFE]"
                    }`}
                  >
                    Internship / Job Description
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={targetTitle}
                    onChange={(e) => setTargetTitle(e.target.value)}
                    placeholder="e.g., Smart Campus IoT Hack or Frontend Intern"
                    className="rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] px-3.5 py-2 text-xs text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <input
                    value={targetSkillsText}
                    onChange={(e) => setTargetSkillsText(e.target.value)}
                    placeholder="Required skills (comma-separated: Python, ESP32, React)"
                    className="rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] px-3.5 py-2 text-xs text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <textarea
                  rows={3}
                  value={targetDescription}
                  onChange={(e) => setTargetDescription(e.target.value)}
                  placeholder="Paste the hackathon problem statement, judging criteria, or job description here..."
                  className="w-full rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] p-3 text-xs text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8]"
                />

                {(targetMatch.matched.length > 0 || targetMatch.missing.length > 0) && (
                  <div className="p-3 rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 font-medium">
                        Live Keyword Alignment
                      </span>
                      <span className="font-bold text-[#1D4ED8]">
                        {targetMatch.score}% Match
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {targetMatch.matched.map((kw) => (
                        <span
                          key={kw}
                          className="px-2 py-0.5 text-[11px] rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]"
                        >
                          ✓ {kw}
                        </span>
                      ))}
                      {targetMatch.missing.map((kw) => (
                        <span
                          key={kw}
                          className="px-2 py-0.5 text-[11px] rounded-md bg-amber-50 border border-amber-200 text-amber-700"
                        >
                          Missing: {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Input Card */}
          <section className="bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] rounded-2xl p-5 sm:p-6 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-4 border-b border-[#DBEAFE]">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  aria-label="Upload resume file (PDF, image, or text)"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={Boolean(extractStatus)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#1D4ED8] hover:bg-[#0F172A] text-white transition cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-4 h-4" />
                  Upload PDF or Photo (JPG/PNG)
                </button>
                {extractStatus && (
                  <span className="text-xs text-[#1D4ED8] flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    {extractStatus}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setResumeText(SAMPLE_SLOP_RESUME);
                  setError("");
                }}
                className="text-xs px-3 py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 text-[#1D4ED8] transition cursor-pointer"
              >
                Load Sample Slop Resume
              </button>
            </div>

            <label htmlFor="resume-input" className="text-xs font-medium text-slate-600 flex items-center gap-1.5 mb-2">
              <FileText className="w-3.5 h-3.5 text-[#1D4ED8]" />
              Base resume text (auto-loaded from vault if saved, or paste/upload fresh)
            </label>

            <textarea
              id="resume-input"
              rows={8}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              placeholder="Upload a PDF/photo above, or paste your resume bullets here..."
              className="w-full rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] p-4 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] resize-y font-mono"
            />

            {error && (
              <div className="mt-3 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
                {error}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                {resumeText.length} characters • Opt-in AI sends text to NVIDIA NIM after email/phone scrubbing (remove other sensitive details first)
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleRoast}
                  disabled={loading || Boolean(extractStatus) || resumeText.trim().length < 40}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm bg-[#0F172A] text-white hover:bg-[#1D4ED8] disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Roasting...
                    </>
                  ) : (
                    <>
                      <Flame className="w-4 h-4" />
                      Roast My Resume
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleGenerateFixedResume}
                  disabled={fixing || Boolean(extractStatus) || resumeText.trim().length < 40}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm bg-[#1D4ED8] text-white hover:bg-[#0F172A] disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  {fixing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Building ATS Resume...
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" />
                      {targetTitle ? "Generate Tailored Resume" : "Generate Fixed ATS Resume"}
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>

          {/* Roast Results */}
          {result && (
            <section className="mt-8 space-y-6">
              {result.warning && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-sm">
                  {result.warning}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] rounded-2xl p-5">
                  <p className="text-xs uppercase tracking-wider text-slate-600">Resume Fluff Indicator</p>
                  <p className="text-4xl font-black text-[#1D4ED8] mt-1">
                    {result.localAnalysis.slopScore}%
                  </p>
                  <p className="text-sm font-medium text-slate-700 mt-2">
                    {result.localAnalysis.verdict}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Writing-quality heuristic (buzzwords &amp; metrics), not an employer ATS score.
                  </p>
                </div>

                <div className="bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] rounded-2xl p-5">
                  <p className="text-xs uppercase tracking-wider text-slate-600">Human Proof Score</p>
                  <p className="text-4xl font-black text-[#1D4ED8] mt-1">
                    {result.localAnalysis.humanProofScore}%
                  </p>
                  <p className="text-xs text-slate-600 mt-2">
                    {result.localAnalysis.metricCount} metric-backed lines out of{" "}
                    {result.localAnalysis.bulletCount} analyzed
                  </p>
                </div>

                <div className="bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] rounded-2xl p-5">
                  <p className="text-xs uppercase tracking-wider text-slate-600">Clichés Detected</p>
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {result.localAnalysis.foundBuzzwords.length > 0 ? (
                      result.localAnalysis.foundBuzzwords.map((word) => (
                        <span
                          key={word}
                          className="px-2 py-0.5 text-xs rounded-md bg-red-50 border border-red-200 text-red-700"
                        >
                          {word}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-[#1D4ED8]">Zero banned AI buzzwords!</span>
                    )}
                  </div>
                </div>
              </div>

              {result.aiFeedback && (
                <>
                  <div className="bg-gradient-to-r from-[#EFF6FF] to-[#F8FAFF] border border-[#BFDBFE] rounded-2xl p-6">
                    <p className="text-xs uppercase tracking-wider text-[#1D4ED8] font-semibold flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" />
                      Recruiter First-Impression Roast
                    </p>
                    <p className="text-lg sm:text-xl font-semibold text-[#0F172A] mt-2">
                      &ldquo;{result.aiFeedback.roastOneLiner}&rdquo;
                    </p>
                    <div className="mt-4 space-y-2">
                      {result.aiFeedback.redFlags.map((flag, i) => (
                        <div key={i} className="flex items-start gap-2 text-sm text-slate-700">
                          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                          <span>{flag}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-lg font-bold text-[#0F172A]">Top Bullet Upgrades</h3>
                    {result.aiFeedback.rewrites.map((item, idx) => (
                      <div
                        key={idx}
                        className="bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] rounded-2xl p-4 space-y-2"
                      >
                        <div className="text-sm text-red-700 line-through decoration-red-500/50">
                          {item.before}
                        </div>
                        <div className="flex items-start gap-2 text-sm text-[#1D4ED8] font-medium">
                          <ArrowRight className="w-4 h-4 shrink-0 mt-0.5 text-[#1D4ED8]" />
                          <span>{item.after}</span>
                        </div>
                        <p className="text-xs text-slate-600 border-t border-[#DBEAFE] pt-2">
                          Why this wins: {item.why}
                        </p>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          )}
        </div>

        {fixedResume && (
          <section className="mt-10 print:mt-0">
            {/* Upgrade #3: Before vs. After Proof & Shareable Scorecard */}
            {beforeScore && afterScore && (
              <div className="mb-5 bg-gradient-to-r from-white to-white border border-[#BFDBFE] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 print:hidden">
                <div className="flex flex-wrap items-center gap-6">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-slate-600">
                      Fluff Indicator Drop
                    </p>
                    <p className="text-xl font-black mt-0.5">
                      <span className="text-red-700">{beforeScore.slopScore}%</span>
                      <span className="text-slate-500 mx-2">→</span>
                      <span className="text-[#1D4ED8]">{afterScore.slopScore}%</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-slate-600">
                      Human Proof Gain
                    </p>
                    <p className="text-xl font-black mt-0.5">
                      <span className="text-[#1D4ED8]">{beforeScore.humanProofScore}%</span>
                      <span className="text-slate-500 mx-2">→</span>
                      <span className="text-[#1D4ED8]">{afterScore.humanProofScore}%</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleReScoreFixed}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 text-[#0F172A] cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    Re-Score Edits
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadScorecardPng({
                        beforeSlop: beforeScore.slopScore,
                        afterSlop: afterScore.slopScore,
                        beforeProof: beforeScore.humanProofScore,
                        afterProof: afterScore.humanProofScore,
                        buzzwordsRemoved: Math.max(
                          0,
                          beforeScore.foundBuzzwords.length - afterScore.foundBuzzwords.length
                        ),
                        targetName: targetTitle.trim() || undefined,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#0F172A] hover:bg-[#1D4ED8] text-white cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Scorecard PNG
                  </button>
                </div>
              </div>
            )}

            {/* Before vs. After Comparison + Honesty Check */}
            <details className="mb-5 rounded-2xl bg-white border border-[#DBEAFE] p-4 print:hidden">
              <summary className="text-xs font-bold text-[#0F172A] cursor-pointer flex flex-wrap items-center justify-between gap-2">
                <span>Compare Before vs. After Rewrite (Verify Every Claim)</span>
                <span className="font-mono text-[11px] text-[#1D4ED8]">
                  Click to expand diff
                </span>
              </summary>
              <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                  <p className="font-mono text-[11px] font-bold text-slate-600">
                    BEFORE (Original Input)
                  </p>
                  <pre className="whitespace-pre-wrap font-sans text-slate-600 max-h-60 overflow-y-auto leading-relaxed">
                    {resumeText.trim() || "No original text available."}
                  </pre>
                </div>
                <div className="rounded-xl bg-[#F8FAFF] border border-[#BFDBFE] p-3 space-y-1.5">
                  <p className="font-mono text-[11px] font-bold text-[#1D4ED8]">
                    AFTER (Current Rewritten Draft)
                  </p>
                  <pre className="whitespace-pre-wrap font-sans text-[#0F172A] max-h-60 overflow-y-auto leading-relaxed">
                    {resumeToPlainText(fixedResume)}
                  </pre>
                </div>
              </div>
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mt-3">
                Honesty check: review every rewritten bullet and make sure it reflects real work and verified numbers you can defend in an interview.
              </p>
            </details>

            {/* Pre-Export ATS Sanity Check + Removed Buzzwords Explanation */}
            {(() => {
              const plain = resumeToPlainText(fixedResume);
              const wordCount = plain.trim() ? plain.trim().split(/\s+/).length : 0;
              const liveAnalysis = afterScore ?? analyzeResumeLocally(plain);
              const removedBuzzwords = (beforeScore?.foundBuzzwords || []).filter(
                (w) => !liveAnalysis.foundBuzzwords.includes(w)
              );
              const checks = [
                {
                  label: "Single-column semantic PDF layout",
                  ok: true,
                  detail: "ATS-safe print sheet (no tables/columns)",
                },
                {
                  label: "No unfinished [ADD METRIC] placeholders",
                  ok: pendingMetrics === 0,
                  detail:
                    pendingMetrics === 0
                      ? "All placeholders resolved"
                      : `${pendingMetrics} placeholder(s) still need real numbers`,
                },
                {
                  label: "Zero flagged fluff buzzwords",
                  ok: liveAnalysis.foundBuzzwords.length === 0,
                  detail:
                    liveAnalysis.foundBuzzwords.length === 0
                      ? "Clean technical phrasing"
                      : `Still present: ${liveAnalysis.foundBuzzwords.slice(0, 4).join(", ")}`,
                },
                {
                  label: "1-page length range (220–650 words)",
                  ok: wordCount >= 220 && wordCount <= 650,
                  detail: `${wordCount} words detected`,
                },
                {
                  label: "Header name & metric-backed lines",
                  ok: Boolean(fixedResume.fullName.trim()) && liveAnalysis.metricCount >= 2,
                  detail: `${liveAnalysis.metricCount} metric-backed line(s) found`,
                },
              ];
              const passed = checks.filter((c) => c.ok).length;

              return (
                <div className="mb-5 rounded-2xl bg-white border border-[#DBEAFE] p-4 space-y-3 print:hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#0F172A]">
                      Pre-Export ATS Sanity Check
                    </p>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold border ${
                        passed === checks.length
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}
                    >
                      {passed}/{checks.length} checks passed
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                    {checks.map((c) => (
                      <div
                        key={c.label}
                        className={`rounded-xl px-3 py-2 border ${
                          c.ok
                            ? "bg-emerald-50/50 border-emerald-200/70 text-emerald-900"
                            : "bg-amber-50/60 border-amber-200 text-amber-900"
                        }`}
                      >
                        <p className="font-semibold">
                          {c.ok ? "✓" : "!"} {c.label}
                        </p>
                        <p className="text-[11px] opacity-80 mt-0.5">{c.detail}</p>
                      </div>
                    ))}
                  </div>

                  {removedBuzzwords.length > 0 && (
                    <p className="text-[11px] text-slate-600 pt-1 border-t border-slate-100">
                      <strong className="text-[#0F172A]">Why it improved:</strong> removed{" "}
                      {removedBuzzwords.length} generic buzzword(s) (
                      <span className="font-mono text-[#1D4ED8]">
                        {removedBuzzwords.join(", ")}
                      </span>
                      ) in favor of concrete stack &amp; project actions.
                    </p>
                  )}
                </div>
              );
            })()}

            {/* Toolbar + Metric Gate + Vault Version Name */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4 print:hidden">
              <div>
                <h2 className="text-xl font-bold text-[#0F172A] flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-[#1D4ED8]" />
                  Live ATS Resume Editor
                </h2>
                <p className="text-xs mt-1">
                  {pendingMetrics > 0 ? (
                    <span className="text-amber-700 font-medium">
                      ⚠ {pendingMetrics} [ADD METRIC] placeholder(s) remaining — replace with real numbers before exporting PDF.
                    </span>
                  ) : (
                    <span className="text-[#1D4ED8] font-medium">
                      ✓ Zero unfinished placeholders — clean and ready for ATS PDF export.
                    </span>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={versionLabel}
                  onChange={(e) => setVersionLabel(e.target.value)}
                  placeholder="Version name..."
                  className="px-3 py-2 rounded-xl text-xs bg-white border border-[#BFDBFE] text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] w-44"
                />
                <button
                  type="button"
                  onClick={handleSaveVersion}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 text-[#0F172A] border border-[#BFDBFE] cursor-pointer"
                >
                  <BookmarkCheck className="w-4 h-4 text-[#1D4ED8]" />
                  Save Version
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      pendingMetrics > 0 &&
                      !window.confirm(
                        `You still have ${pendingMetrics} [ADD METRIC] placeholder(s). Replace them with real numbers before sending to recruiters. Export anyway?`
                      )
                    ) {
                      return;
                    }
                    window.print();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#1D4ED8] hover:bg-[#0F172A] text-white cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Download Clean ATS PDF
                </button>
              </div>
            </div>

            {savedBanner && (
              <div className="mb-4 p-2.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-xs font-medium print:hidden">
                {savedBanner}
              </div>
            )}

            {/* White Single-Column Paper Sheet */}
            <div className="bg-white text-zinc-900 rounded-2xl p-8 sm:p-10 shadow-2xl border border-zinc-200 print:shadow-none print:border-none print:rounded-none print:p-0">
              <div className="border-b-2 border-zinc-900 pb-3 mb-4">
                <input
                  value={fixedResume.fullName}
                  onChange={(e) => setFixedResume({ ...fixedResume, fullName: e.target.value })}
                  className="w-full text-2xl font-extrabold tracking-tight text-zinc-900 bg-transparent focus:outline-none focus:bg-[#EFF6FF] rounded px-1"
                />
                <input
                  value={fixedResume.headline}
                  onChange={(e) => setFixedResume({ ...fixedResume, headline: e.target.value })}
                  className="w-full text-sm font-medium text-zinc-700 bg-transparent focus:outline-none focus:bg-[#EFF6FF] rounded px-1 mt-0.5"
                />
                <input
                  value={fixedResume.contactLine}
                  onChange={(e) => setFixedResume({ ...fixedResume, contactLine: e.target.value })}
                  className="w-full text-xs text-zinc-600 bg-transparent focus:outline-none focus:bg-[#EFF6FF] rounded px-1 mt-1"
                />
              </div>

              {/* Summary */}
              <div className="mb-4">
                <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-900 border-b border-zinc-300 pb-0.5 mb-1.5">
                  Summary
                </h3>
                <textarea
                  rows={2}
                  value={fixedResume.summary}
                  onChange={(e) => setFixedResume({ ...fixedResume, summary: e.target.value })}
                  className="w-full text-xs leading-relaxed text-zinc-800 bg-transparent resize-y focus:outline-none focus:bg-[#EFF6FF] rounded p-1 print:hidden"
                />
                <p className="hidden print:block text-xs leading-relaxed text-zinc-900">
                  {fixedResume.summary}
                </p>
              </div>

              {/* Technical Skills */}
              <div className="mb-4">
                <div className="flex items-center justify-between border-b border-zinc-300 pb-0.5 mb-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-900">
                    Technical Skills
                  </h3>
                  <button
                    type="button"
                    onClick={addSkillRow}
                    className="text-[11px] text-[#1D4ED8] hover:underline inline-flex items-center gap-0.5 cursor-pointer print:hidden"
                  >
                    <Plus className="w-3 h-3" /> Add Skill Row
                  </button>
                </div>
                <div className="space-y-1 text-xs">
                  {fixedResume.skills.map((skill, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        value={skill.category}
                        onChange={(e) => {
                          const skills = fixedResume.skills.map((s, i) =>
                            i === idx ? { ...s, category: e.target.value } : s
                          );
                          setFixedResume({ ...fixedResume, skills });
                        }}
                        className="font-bold text-zinc-900 bg-transparent focus:outline-none focus:bg-[#EFF6FF] rounded px-1 w-32 shrink-0"
                      />
                      <input
                        value={skill.items}
                        onChange={(e) => {
                          const skills = fixedResume.skills.map((s, i) =>
                            i === idx ? { ...s, items: e.target.value } : s
                          );
                          setFixedResume({ ...fixedResume, skills });
                        }}
                        className="w-full text-zinc-800 bg-transparent focus:outline-none focus:bg-[#EFF6FF] rounded px-1"
                      />
                      <button
                        type="button"
                        onClick={() => removeSkillRow(idx)}
                        className="text-slate-600 hover:text-red-600 cursor-pointer print:hidden"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Projects */}
              <div className="mb-4">
                <div className="flex items-center justify-between border-b border-zinc-300 pb-0.5 mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-900">
                    Projects
                  </h3>
                  <button
                    type="button"
                    onClick={addProject}
                    className="text-[11px] text-[#1D4ED8] hover:underline inline-flex items-center gap-0.5 cursor-pointer print:hidden"
                  >
                    <Plus className="w-3 h-3" /> Add Project
                  </button>
                </div>
                <div className="space-y-3">
                  {fixedResume.projects.map((proj, pIdx) => (
                    <div key={pIdx}>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-1 flex-1">
                          <input
                            value={proj.name}
                            onChange={(e) => {
                              const projects = fixedResume.projects.map((p, i) =>
                                i === pIdx ? { ...p, name: e.target.value } : p
                              );
                              setFixedResume({ ...fixedResume, projects });
                            }}
                            className="font-bold text-zinc-900 bg-transparent focus:outline-none focus:bg-[#EFF6FF] rounded px-1"
                          />
                          <span className="text-slate-600">|</span>
                          <input
                            value={proj.tech}
                            onChange={(e) => {
                              const projects = fixedResume.projects.map((p, i) =>
                                i === pIdx ? { ...p, tech: e.target.value } : p
                              );
                              setFixedResume({ ...fixedResume, projects });
                            }}
                            className="text-zinc-600 bg-transparent focus:outline-none focus:bg-[#EFF6FF] rounded px-1 flex-1 min-w-32"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            value={proj.link}
                            onChange={(e) => {
                              const projects = fixedResume.projects.map((p, i) =>
                                i === pIdx ? { ...p, link: e.target.value } : p
                              );
                              setFixedResume({ ...fixedResume, projects });
                            }}
                            className="text-zinc-600 text-right bg-transparent focus:outline-none focus:bg-[#EFF6FF] rounded px-1 w-40"
                          />
                          <button
                            type="button"
                            onClick={() => removeProject(pIdx)}
                            title="Delete project"
                            className="text-slate-600 hover:text-red-600 cursor-pointer print:hidden"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <ul className="list-disc pl-5 mt-1 space-y-1">
                        {proj.bullets.map((bullet, bIdx) => {
                          const needsMetric = /\[ADD/i.test(bullet);
                          return (
                            <li key={bIdx} className="text-xs text-zinc-800">
                              <div className="flex items-start gap-1 print:hidden">
                                <input
                                  value={bullet}
                                  onChange={(e) => updateProjectBullet(pIdx, bIdx, e.target.value)}
                                  className={`w-full bg-transparent focus:outline-none focus:bg-[#EFF6FF] rounded px-1 ${
                                    needsMetric ? "bg-amber-100 text-amber-950 font-medium" : ""
                                  }`}
                                />
                                <button
                                  type="button"
                                  onClick={() => removeProjectBullet(pIdx, bIdx)}
                                  className="text-slate-600 hover:text-red-600 cursor-pointer mt-0.5"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                              <span className="hidden print:inline text-xs text-zinc-900">
                                {bullet}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                      <button
                        type="button"
                        onClick={() => addProjectBullet(pIdx)}
                        className="mt-1 ml-5 text-[11px] text-emerald-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer print:hidden"
                      >
                        <Plus className="w-3 h-3" /> Add Bullet
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Experience */}
              <div className="mb-4">
                <div className="flex items-center justify-between border-b border-zinc-300 pb-0.5 mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-900">
                    Experience
                  </h3>
                  <button
                    type="button"
                    onClick={addExperience}
                    className="text-[11px] text-[#1D4ED8] hover:underline inline-flex items-center gap-0.5 cursor-pointer print:hidden"
                  >
                    <Plus className="w-3 h-3" /> Add Experience
                  </button>
                </div>
                <div className="space-y-3">
                  {fixedResume.experience.map((exp, eIdx) => (
                    <div key={eIdx}>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-1 flex-1">
                          <input
                            value={exp.role}
                            onChange={(e) => {
                              const experience = fixedResume.experience.map((ex, i) =>
                                i === eIdx ? { ...ex, role: e.target.value } : ex
                              );
                              setFixedResume({ ...fixedResume, experience });
                            }}
                            className="font-bold text-zinc-900 bg-transparent focus:outline-none focus:bg-[#EFF6FF] rounded px-1"
                          />
                          <span>—</span>
                          <input
                            value={exp.org}
                            onChange={(e) => {
                              const experience = fixedResume.experience.map((ex, i) =>
                                i === eIdx ? { ...ex, org: e.target.value } : ex
                              );
                              setFixedResume({ ...fixedResume, experience });
                            }}
                            className="font-medium text-zinc-700 bg-transparent focus:outline-none focus:bg-[#EFF6FF] rounded px-1"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            value={exp.period}
                            onChange={(e) => {
                              const experience = fixedResume.experience.map((ex, i) =>
                                i === eIdx ? { ...ex, period: e.target.value } : ex
                              );
                              setFixedResume({ ...fixedResume, experience });
                            }}
                            className="text-zinc-600 text-right bg-transparent focus:outline-none focus:bg-[#EFF6FF] rounded px-1 w-36"
                          />
                          <button
                            type="button"
                            onClick={() => removeExperience(eIdx)}
                            className="text-slate-600 hover:text-red-600 cursor-pointer print:hidden"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <ul className="list-disc pl-5 mt-1 space-y-1">
                        {exp.bullets.map((bullet, bIdx) => {
                          const needsMetric = /\[ADD/i.test(bullet);
                          return (
                            <li key={bIdx} className="text-xs text-zinc-800">
                              <div className="flex items-start gap-1 print:hidden">
                                <input
                                  value={bullet}
                                  onChange={(e) => updateExperienceBullet(eIdx, bIdx, e.target.value)}
                                  className={`w-full bg-transparent focus:outline-none focus:bg-[#EFF6FF] rounded px-1 ${
                                    needsMetric ? "bg-amber-100 text-amber-950 font-medium" : ""
                                  }`}
                                />
                                <button
                                  type="button"
                                  onClick={() => removeExperienceBullet(eIdx, bIdx)}
                                  className="text-slate-600 hover:text-red-600 cursor-pointer mt-0.5"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                              <span className="hidden print:inline text-xs text-zinc-900">
                                {bullet}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                      <button
                        type="button"
                        onClick={() => addExperienceBullet(eIdx)}
                        className="mt-1 ml-5 text-[11px] text-emerald-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer print:hidden"
                      >
                        <Plus className="w-3 h-3" /> Add Bullet
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Education */}
              <div>
                <div className="flex items-center justify-between border-b border-zinc-300 pb-0.5 mb-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-900">
                    Education
                  </h3>
                  <button
                    type="button"
                    onClick={addEducation}
                    className="text-[11px] text-[#1D4ED8] hover:underline inline-flex items-center gap-0.5 cursor-pointer print:hidden"
                  >
                    <Plus className="w-3 h-3" /> Add Education
                  </button>
                </div>
                <div className="space-y-1.5 text-xs">
                  {fixedResume.education.map((edu, idx) => (
                    <div key={idx} className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1 flex-1">
                        <input
                          value={edu.degree}
                          onChange={(e) => {
                            const education = fixedResume.education.map((ed, i) =>
                              i === idx ? { ...ed, degree: e.target.value } : ed
                            );
                            setFixedResume({ ...fixedResume, education });
                          }}
                          className="font-bold text-zinc-900 bg-transparent focus:outline-none focus:bg-[#EFF6FF] rounded px-1"
                        />
                        <input
                          value={edu.school}
                          onChange={(e) => {
                            const education = fixedResume.education.map((ed, i) =>
                              i === idx ? { ...ed, school: e.target.value } : ed
                            );
                            setFixedResume({ ...fixedResume, education });
                          }}
                          className="text-zinc-700 bg-transparent focus:outline-none focus:bg-[#EFF6FF] rounded px-1"
                        />
                        <input
                          value={edu.details}
                          onChange={(e) => {
                            const education = fixedResume.education.map((ed, i) =>
                              i === idx ? { ...ed, details: e.target.value } : ed
                            );
                            setFixedResume({ ...fixedResume, education });
                          }}
                          className="text-zinc-600 bg-transparent focus:outline-none focus:bg-[#EFF6FF] rounded px-1 flex-1 min-w-28"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          value={edu.period}
                          onChange={(e) => {
                            const education = fixedResume.education.map((ed, i) =>
                              i === idx ? { ...ed, period: e.target.value } : ed
                            );
                            setFixedResume({ ...fixedResume, education });
                          }}
                          className="text-zinc-600 text-right bg-transparent focus:outline-none focus:bg-[#EFF6FF] rounded px-1 w-28"
                        />
                        <button
                          type="button"
                          onClick={() => removeEducation(idx)}
                          className="text-slate-600 hover:text-red-600 cursor-pointer print:hidden"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
