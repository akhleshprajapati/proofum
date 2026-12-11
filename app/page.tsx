"use client";

import { useState, useRef } from "react";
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
} from "lucide-react";
import type { LocalAnalysis } from "@/lib/slop-scorer";
import type { FixedResume } from "@/app/api/fix-resume/route";
import { extractTextFromFile } from "@/lib/file-extract";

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

export default function HomePage() {
  const [resumeText, setResumeText] = useState("");
  const [extractStatus, setExtractStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [fixing, setFixing] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<RoastResult | null>(null);
  const [fixedResume, setFixedResume] = useState<FixedResume | null>(null);
  const [savedToVault, setSavedToVault] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
        setFixedResume(null);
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
    setFixedResume(null);
    setSavedToVault(false);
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
      setError("Network error. Make sure your dev server is running.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerateFixedResume() {
    setError("");
    setFixing(true);
    setSavedToVault(false);

    const foundEmail = resumeText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0];
    const foundPhone = resumeText.match(/(\+?\d[\d\s()-]{8,15}\d)/)?.[0];

    try {
      const res = await fetch("/api/fix-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText,
          redFlags: result?.aiFeedback?.redFlags ?? [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to rebuild resume.");
        return;
      }

      const rebuilt: FixedResume = data.fixedResume;
      if (foundEmail || foundPhone) {
        const parts = [foundEmail, foundPhone].filter(Boolean).join(" | ");
        rebuilt.contactLine = `${parts} | github.com/yourusername`;
      }
      setFixedResume(rebuilt);
    } catch {
      setError("Network error while rebuilding resume.");
    } finally {
      setFixing(false);
    }
  }

  function handleSaveToVault() {
    if (!fixedResume) return;
    localStorage.setItem("proofos_latest_resume", JSON.stringify(fixedResume));
    setSavedToVault(true);
  }

  function updateProjectBullet(projIdx: number, bulletIdx: number, value: string) {
    if (!fixedResume) return;
    const updated = { ...fixedResume };
    updated.projects = updated.projects.map((p, i) =>
      i === projIdx
        ? { ...p, bullets: p.bullets.map((b, j) => (j === bulletIdx ? value : b)) }
        : p
    );
    setFixedResume(updated);
  }

  function updateExperienceBullet(expIdx: number, bulletIdx: number, value: string) {
    if (!fixedResume) return;
    const updated = { ...fixedResume };
    updated.experience = updated.experience.map((exp, i) =>
      i === expIdx
        ? { ...exp, bullets: exp.bullets.map((b, j) => (j === bulletIdx ? value : b)) }
        : exp
    );
    setFixedResume(updated);
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 selection:bg-violet-500/30 print:bg-white print:text-black">
      <header className="border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur sticky top-0 z-10 print:hidden">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-lg tracking-tight">
            <span className="h-8 w-8 rounded-lg bg-gradient-to-br from-violet-500 to-emerald-400 flex items-center justify-center text-zinc-950 font-black">
              P
            </span>
            <span>
              Proof<span className="text-emerald-400">OS</span>
            </span>
          </div>
          <nav className="hidden sm:flex items-center gap-5 text-sm text-zinc-400">
            <span className="text-emerald-400 font-medium">Roaster &amp; Fixer</span>
            <span className="opacity-50">Master Vault (M2)</span>
            <span className="opacity-50">Repo Griller (M3)</span>
            <span className="opacity-50">Hackathon Radar (M2)</span>
          </nav>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-10 print:p-0 print:max-w-none">
        <div className="print:hidden">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/30 text-violet-300 text-xs font-medium mb-4">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Zero Login • PDF &amp; Photo OCR in Browser • Instant ATS Fixer
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight mb-3">
              Roast the slop.{" "}
              <span className="bg-gradient-to-r from-violet-400 to-emerald-400 bg-clip-text text-transparent">
                Build real proof.
              </span>
            </h1>
            <p className="text-zinc-400 text-base">
              Upload a PDF or photo of your resume (or paste text), expose AI fluff,
              and generate a clean, editable ATS resume right here.
            </p>
          </div>

          <section className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-4 border-b border-zinc-800">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={Boolean(extractStatus)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-violet-600 hover:bg-violet-500 text-white transition cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-4 h-4" />
                  Upload PDF or Photo (JPG/PNG)
                </button>
                {extractStatus && (
                  <span className="text-xs text-emerald-300 flex items-center gap-1.5">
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
                className="text-xs px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-emerald-300 transition cursor-pointer"
              >
                Load Sample Slop Resume
              </button>
            </div>

            <label htmlFor="resume-input" className="text-xs font-medium text-zinc-400 flex items-center gap-1.5 mb-2">
              <FileText className="w-3.5 h-3.5 text-violet-400" />
              Extracted or pasted resume text (you can edit before roasting)
            </label>

            <textarea
              id="resume-input"
              rows={8}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              placeholder="Upload a PDF/photo above, or paste your resume bullets here..."
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 p-4 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-violet-500 resize-y font-mono"
            />

            {error && (
              <div className="mt-3 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
                {error}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-zinc-500">
                {resumeText.length} characters • Emails &amp; phone numbers stay local on your device
              </span>
              <button
                type="button"
                onClick={handleRoast}
                disabled={loading || Boolean(extractStatus) || resumeText.trim().length < 40}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-sm bg-emerald-400 text-zinc-950 hover:bg-emerald-300 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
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
            </div>
          </section>

          {result && (
            <section className="mt-8 space-y-6">
              {result.warning && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-sm">
                  {result.warning}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-5">
                  <p className="text-xs uppercase tracking-wider text-zinc-400">AI-Slop Risk</p>
                  <p className="text-4xl font-black text-violet-400 mt-1">
                    {result.localAnalysis.slopScore}%
                  </p>
                  <p className="text-sm font-medium text-zinc-300 mt-2">
                    {result.localAnalysis.verdict}
                  </p>
                </div>

                <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-5">
                  <p className="text-xs uppercase tracking-wider text-zinc-400">Human Proof Score</p>
                  <p className="text-4xl font-black text-emerald-400 mt-1">
                    {result.localAnalysis.humanProofScore}%
                  </p>
                  <p className="text-xs text-zinc-400 mt-2">
                    {result.localAnalysis.metricCount} metric-backed lines out of{" "}
                    {result.localAnalysis.bulletCount} analyzed
                  </p>
                </div>

                <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-5">
                  <p className="text-xs uppercase tracking-wider text-zinc-400">Clichés Detected</p>
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {result.localAnalysis.foundBuzzwords.length > 0 ? (
                      result.localAnalysis.foundBuzzwords.map((word) => (
                        <span
                          key={word}
                          className="px-2 py-0.5 text-xs rounded-md bg-red-500/15 border border-red-500/30 text-red-300"
                        >
                          {word}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-emerald-400">Zero banned AI buzzwords!</span>
                    )}
                  </div>
                </div>
              </div>

              {result.aiFeedback && (
                <>
                  <div className="bg-gradient-to-r from-violet-950/60 to-zinc-900 border border-violet-500/30 rounded-2xl p-6">
                    <p className="text-xs uppercase tracking-wider text-violet-300 font-semibold flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" />
                      Recruiter First-Impression Roast
                    </p>
                    <p className="text-lg sm:text-xl font-semibold text-white mt-2">
                      &ldquo;{result.aiFeedback.roastOneLiner}&rdquo;
                    </p>
                    <div className="mt-4 space-y-2">
                      {result.aiFeedback.redFlags.map((flag, i) => (
                        <div key={i} className="flex items-start gap-2 text-sm text-zinc-300">
                          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          <span>{flag}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base font-bold text-emerald-300">
                        Want ProofOS to fix all red flags right now?
                      </h2>
                      <p className="text-xs text-zinc-300 mt-1">
                        Generates a clean, editable single-column ATS resume with zero buzzwords and clear metric prompts.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleGenerateFixedResume}
                      disabled={fixing}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm bg-emerald-400 text-zinc-950 hover:bg-emerald-300 disabled:opacity-50 transition cursor-pointer"
                    >
                      {fixing ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          Rebuilding ATS Resume...
                        </>
                      ) : (
                        <>
                          <Wand2 className="w-4 h-4" />
                          Generate Fixed ATS Resume
                        </>
                      )}
                    </button>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-lg font-bold text-zinc-100">Top Bullet Upgrades</h3>
                    {result.aiFeedback.rewrites.map((item, idx) => (
                      <div
                        key={idx}
                        className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-4 space-y-2"
                      >
                        <div className="text-sm text-red-300/90 line-through decoration-red-500/50">
                          {item.before}
                        </div>
                        <div className="flex items-start gap-2 text-sm text-emerald-300 font-medium">
                          <ArrowRight className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                          <span>{item.after}</span>
                        </div>
                        <p className="text-xs text-zinc-400 border-t border-zinc-800 pt-2">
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
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4 print:hidden">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  Your Anti-Slop ATS Resume (Click any text to edit)
                </h2>
                <p className="text-xs text-zinc-400">
                  Replace any highlighted [ADD METRIC] tags with real numbers before saving as PDF.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleSaveToVault}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 cursor-pointer"
                >
                  <BookmarkCheck className="w-4 h-4 text-emerald-400" />
                  {savedToVault ? "Saved Locally!" : "Save to Browser Vault"}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-violet-500 hover:bg-violet-400 text-white cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Download Clean ATS PDF
                </button>
              </div>
            </div>

            <div className="bg-white text-zinc-900 rounded-2xl p-8 sm:p-10 shadow-2xl border border-zinc-200 print:shadow-none print:border-none print:rounded-none print:p-0">
              <div className="border-b-2 border-zinc-900 pb-3 mb-4">
                <input
                  value={fixedResume.fullName}
                  onChange={(e) => setFixedResume({ ...fixedResume, fullName: e.target.value })}
                  className="w-full text-2xl font-extrabold tracking-tight text-zinc-900 bg-transparent focus:outline-none focus:bg-violet-50 rounded px-1"
                />
                <input
                  value={fixedResume.headline}
                  onChange={(e) => setFixedResume({ ...fixedResume, headline: e.target.value })}
                  className="w-full text-sm font-medium text-zinc-700 bg-transparent focus:outline-none focus:bg-violet-50 rounded px-1 mt-0.5"
                />
                <input
                  value={fixedResume.contactLine}
                  onChange={(e) => setFixedResume({ ...fixedResume, contactLine: e.target.value })}
                  className="w-full text-xs text-zinc-600 bg-transparent focus:outline-none focus:bg-violet-50 rounded px-1 mt-1"
                />
              </div>

              {fixedResume.summary && (
                <div className="mb-4">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-900 border-b border-zinc-300 pb-0.5 mb-1.5">
                    Summary
                  </h3>
                  <textarea
                    rows={2}
                    value={fixedResume.summary}
                    onChange={(e) => setFixedResume({ ...fixedResume, summary: e.target.value })}
                    className="w-full text-xs leading-relaxed text-zinc-800 bg-transparent resize-none focus:outline-none focus:bg-violet-50 rounded p-1"
                  />
                </div>
              )}

              {fixedResume.skills?.length > 0 && (
                <div className="mb-4">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-900 border-b border-zinc-300 pb-0.5 mb-1.5">
                    Technical Skills
                  </h3>
                  <div className="space-y-1 text-xs">
                    {fixedResume.skills.map((skill, idx) => (
                      <div key={idx} className="flex gap-2">
                        <span className="font-bold text-zinc-900 shrink-0">{skill.category}:</span>
                        <input
                          value={skill.items}
                          onChange={(e) => {
                            const skills = fixedResume.skills.map((s, i) =>
                              i === idx ? { ...s, items: e.target.value } : s
                            );
                            setFixedResume({ ...fixedResume, skills });
                          }}
                          className="w-full text-zinc-800 bg-transparent focus:outline-none focus:bg-violet-50 rounded px-1"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {fixedResume.projects?.length > 0 && (
                <div className="mb-4">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-900 border-b border-zinc-300 pb-0.5 mb-2">
                    Projects
                  </h3>
                  <div className="space-y-3">
                    {fixedResume.projects.map((proj, pIdx) => (
                      <div key={pIdx}>
                        <div className="flex flex-wrap justify-between items-baseline text-xs">
                          <span className="font-bold text-zinc-900">
                            {proj.name}{" "}
                            <span className="font-normal text-zinc-600">| {proj.tech}</span>
                          </span>
                          <span className="text-zinc-600">{proj.link}</span>
                        </div>
                        <ul className="list-disc pl-5 mt-1 space-y-1">
                          {proj.bullets.map((bullet, bIdx) => {
                            const needsMetric = bullet.includes("[ADD");
                            return (
                              <li key={bIdx} className="text-xs text-zinc-800">
                                <input
                                  value={bullet}
                                  onChange={(e) => updateProjectBullet(pIdx, bIdx, e.target.value)}
                                  className={`w-full bg-transparent focus:outline-none focus:bg-violet-50 rounded px-1 ${
                                    needsMetric
                                      ? "bg-amber-100 text-amber-950 font-medium print:bg-transparent print:text-black"
                                      : ""
                                  }`}
                                />
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {fixedResume.experience?.length > 0 && (
                <div className="mb-4">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-900 border-b border-zinc-300 pb-0.5 mb-2">
                    Experience
                  </h3>
                  <div className="space-y-3">
                    {fixedResume.experience.map((exp, eIdx) => (
                      <div key={eIdx}>
                        <div className="flex flex-wrap justify-between items-baseline text-xs">
                          <span className="font-bold text-zinc-900">
                            {exp.role} — <span className="font-medium">{exp.org}</span>
                          </span>
                          <span className="text-zinc-600">{exp.period}</span>
                        </div>
                        <ul className="list-disc pl-5 mt-1 space-y-1">
                          {exp.bullets.map((bullet, bIdx) => {
                            const needsMetric = bullet.includes("[ADD");
                            return (
                              <li key={bIdx} className="text-xs text-zinc-800">
                                <input
                                  value={bullet}
                                  onChange={(e) => updateExperienceBullet(eIdx, bIdx, e.target.value)}
                                  className={`w-full bg-transparent focus:outline-none focus:bg-violet-50 rounded px-1 ${
                                    needsMetric
                                      ? "bg-amber-100 text-amber-950 font-medium print:bg-transparent print:text-black"
                                      : ""
                                  }`}
                                />
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {fixedResume.education?.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-900 border-b border-zinc-300 pb-0.5 mb-1.5">
                    Education
                  </h3>
                  <div className="space-y-1.5 text-xs">
                    {fixedResume.education.map((edu, idx) => (
                      <div key={idx} className="flex flex-wrap justify-between">
                        <div>
                          <span className="font-bold text-zinc-900">{edu.degree}</span>,{" "}
                          <span className="text-zinc-700">{edu.school}</span>
                          {edu.details && (
                            <span className="text-zinc-600"> — {edu.details}</span>
                          )}
                        </div>
                        <span className="text-zinc-600">{edu.period}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
