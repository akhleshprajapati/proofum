"use client";

import { useEffect, useState } from "react";
import {
  Terminal,
  GitBranch,
  Gavel,
  Code2,
  Timer,
  Play,
  RotateCcw,
  Send,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ListChecks,
  CheckSquare,
  Square,
  ShieldAlert,
  Trophy,
} from "lucide-react";
import { PREP_TRACKS } from "@/lib/prep-sheets";

interface GrillQuestion {
  id: number;
  category: string;
  question: string;
  whatGoodLooksLike: string;
}

interface RepoMeta {
  repoName: string;
  language: string;
  fileCount: number;
  files: string[];
}

interface GradeResult {
  score: number;
  verdict: string;
  strengths: string[];
  gaps: string[];
  modelAnswer: string;
}

export default function PrepHubPage() {
  const [activeTab, setActiveTab] = useState<"griller" | "sheets">("griller");

  // Griller state
  const [persona, setPersona] = useState<"interviewer" | "judge">("interviewer");
  const [repoUrl, setRepoUrl] = useState("");
  const [manualNotes, setManualNotes] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  const [repoMeta, setRepoMeta] = useState<RepoMeta | null>(null);
  const [projectSummary, setProjectSummary] = useState("");
  const [questions, setQuestions] = useState<GrillQuestion[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);

  // 60-second Defense Timer & Grading
  const [timeLeft, setTimeLeft] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [grades, setGrades] = useState<Record<number, GradeResult>>({});
  const [grading, setGrading] = useState(false);

  // Prep Checklists (localStorage)
  const [completed, setCompleted] = useState<Record<string, boolean>>({});
  const [selectedTrackId, setSelectedTrackId] = useState(PREP_TRACKS[0].id);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("proofos_prep_progress");
      if (saved) setCompleted(JSON.parse(saved));
    } catch (err) {
      console.error("Failed to load prep progress:", err);
    }
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    if (timeLeft <= 0) {
      setTimerRunning(false);
      return;
    }
    const id = setInterval(() => {
      setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, timeLeft]);

  function toggleChecklistItem(itemId: string) {
    const next = { ...completed, [itemId]: !completed[itemId] };
    if (!next[itemId]) delete next[itemId];
    setCompleted(next);
    localStorage.setItem("proofos_prep_progress", JSON.stringify(next));
  }

  async function handleStartGrill(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setGenerating(true);
    setQuestions([]);
    setGrades({});
    setAnswers({});
    setActiveIdx(0);
    setTimerRunning(false);
    setTimeLeft(60);

    try {
      const res = await fetch("/api/grill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate",
          persona,
          repoUrl,
          manualNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to generate defense questions.");
        return;
      }
      setRepoMeta(data.repoMeta || null);
      setProjectSummary(data.projectSummary || "");
      setQuestions(data.questions || []);
      if (Array.isArray(data.questions) && data.questions.length > 0) {
        setTimeLeft(60);
        setTimerRunning(true);
      }
    } catch {
      setError("Request timed out or lost connection. Please try again in a moment.");
    } finally {
      setGenerating(false);
    }
  }

  function selectQuestion(idx: number) {
    setActiveIdx(idx);
    setTimeLeft(60);
    setTimerRunning(false);
  }

  async function handleGradeAnswer() {
    const currentQ = questions[activeIdx];
    if (!currentQ) return;
    const answerText = (answers[activeIdx] || "").trim();
    if (answerText.length < 15) {
      setError("Write at least a brief technical defense (15+ characters) before grading.");
      return;
    }

    setError("");
    setTimerRunning(false);
    setGrading(true);

    try {
      const res = await fetch("/api/grill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "grade",
          persona,
          projectSummary,
          question: currentQ.question,
          answer: answerText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to grade answer.");
        return;
      }
      if (data.grade) {
        setGrades((prev) => ({ ...prev, [activeIdx]: data.grade }));
      }
    } catch {
      setError("Network error while grading defense.");
    } finally {
      setGrading(false);
    }
  }

  const totalItems = PREP_TRACKS.reduce((acc, t) => acc + t.items.length, 0);
  const doneCount = Object.values(completed).filter(Boolean).length;
  const overallPercent = totalItems ? Math.round((doneCount / totalItems) * 100) : 0;
  const activeQuestion = questions[activeIdx] || null;
  const activeGrade = grades[activeIdx] || null;
  const currentTrack =
    PREP_TRACKS.find((t) => t.id === selectedTrackId) ?? PREP_TRACKS[0];

  return (
    <main className="max-w-6xl mx-auto px-4 py-10 animate-fade-up">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-xs font-medium mb-3">
            <Terminal className="w-3.5 h-3.5 text-[#1D4ED8]" />
            Live Repo Inspection • 60-Second Defense Drills • Zero-Bloat Prep
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Prep Hub &amp; <span className="text-[#1D4ED8]">Repo Griller</span>
          </h1>
          <p className="text-slate-600 text-sm mt-1">
            Prove you actually built your GitHub projects before an interviewer or hackathon judge calls your bluff.
          </p>
        </div>

        {/* Main Tab Switcher */}
        <div className="inline-flex p-1 rounded-xl bg-white border border-[#DBEAFE]">
          <button
            type="button"
            onClick={() => setActiveTab("griller")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeTab === "griller"
                ? "bg-[#1D4ED8] text-white"
                : "text-slate-600 hover:text-[#0F172A]"
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            GitHub-to-Griller
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("sheets")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeTab === "sheets"
                ? "bg-[#1D4ED8] text-white"
                : "text-slate-600 hover:text-[#0F172A]"
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            Prep Sheets ({overallPercent}%)
          </button>
        </div>
      </div>

      {/* TAB 1: GITHUB-TO-GRILLER & HACKATHON JUDGE SIMULATOR */}
      {activeTab === "griller" && (
        <section className="space-y-6">
          <form
            onSubmit={handleStartGrill}
            className="bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] rounded-2xl p-5 sm:p-6 space-y-4"
          >
            {/* Persona Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPersona("interviewer")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    persona === "interviewer"
                      ? "bg-[#DBEAFE] border-[#3B82F6] text-[#1D4ED8]"
                      : "bg-[#F8FAFF] border-[#DBEAFE] text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  <Code2 className="w-4 h-4" />
                  Senior Engineer Interviewer
                </button>
                <button
                  type="button"
                  onClick={() => setPersona("judge")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    persona === "judge"
                      ? "bg-[#DBEAFE] border-[#1D4ED8] text-[#1D4ED8]"
                      : "bg-[#F8FAFF] border-[#DBEAFE] text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  <Gavel className="w-4 h-4" />
                  Hackathon Judge Simulator
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setRepoUrl("https://github.com/akhleshprajapati/proofos");
                  setManualNotes("");
                  setError("");
                }}
                className="text-xs px-3 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 text-[#1D4ED8] cursor-pointer"
              >
                Test on ProofOS Repo
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Public GitHub Repository URL (inspects real files &amp; README)
                </label>
                <div className="relative">
                  <GitBranch className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    placeholder="https://github.com/username/project-repo"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Or paste architecture / project notes (required if repo is private)
                </label>
                <textarea
                  rows={3}
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  placeholder="Optional extra context: hardware used, API trade-offs, bottlenecks, or private repo description..."
                  className="w-full rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] p-3.5 text-xs text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Reads public GitHub metadata via free API • Generates 5 tailored defense questions
              </span>
              <button
                type="submit"
                disabled={generating || (!repoUrl.trim() && manualNotes.trim().length < 30)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-[#1D4ED8] text-white hover:bg-[#0F172A] disabled:opacity-40 transition cursor-pointer"
              >
                {generating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Inspecting Repo &amp; Generating Drill...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Start 60-Sec Defense Drill
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Inspected Repo Summary */}
          {questions.length > 0 && (
            <div className="space-y-5">
              <div className="bg-white border border-[#DBEAFE] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                    {repoMeta ? `${repoMeta.repoName} (${repoMeta.language})` : "Project Scope"}
                  </p>
                  <p className="text-sm text-[#0F172A] mt-1">{projectSummary}</p>
                </div>
                {repoMeta && repoMeta.files.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 max-w-md">
                    {repoMeta.files.slice(0, 8).map((f) => (
                      <span
                        key={f}
                        className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[#F8FAFF] border border-[#DBEAFE] text-slate-600"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Question Selector Pills */}
              <div className="flex flex-wrap gap-2">
                {questions.map((q, idx) => {
                  const graded = grades[idx];
                  const isCurrent = idx === activeIdx;
                  return (
                    <button
                      key={q.id || idx}
                      type="button"
                      onClick={() => selectQuestion(idx)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-2 ${
                        isCurrent
                          ? "bg-[#1D4ED8] border-[#3B82F6] text-white"
                          : graded
                          ? "bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]"
                          : "bg-white border-[#DBEAFE] text-slate-600 hover:text-[#0F172A]"
                      }`}
                    >
                      <span>Q{idx + 1}</span>
                      <span className="opacity-75 font-normal hidden sm:inline">
                        {q.category}
                      </span>
                      {graded && (
                        <span className="px-1.5 py-0.5 rounded bg-[#F8FAFF] text-[10px]">
                          {graded.score}/100
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Active Defense Arena */}
              {activeQuestion && (
                <div className="bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#BFDBFE] rounded-2xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
                      Question {activeIdx + 1} of {questions.length} • {activeQuestion.category}
                    </span>

                    {/* 60s Countdown Controls */}
                    <div className="flex items-center gap-2">
                      <span
                        role="timer"
                        aria-live="polite"
                        aria-atomic="true"
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-sm font-black border ${
                          timeLeft <= 15
                            ? "bg-red-50 border-red-200 text-red-700"
                            : "bg-[#F8FAFF] border-[#DBEAFE] text-[#1D4ED8]"
                        }`}
                      >
                        <Timer className="w-4 h-4" aria-hidden="true" />
                        00:{String(timeLeft).padStart(2, "0")}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTimerRunning((r) => !r)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 text-[#0F172A] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        {timerRunning ? "Pause" : "Start"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTimeLeft(60);
                          setTimerRunning(false);
                        }}
                        className="p-1.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 text-slate-700 cursor-pointer"
                        title="Reset 60s timer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] leading-snug">
                    {activeQuestion.question}
                  </h2>

                  <textarea
                    rows={5}
                    value={answers[activeIdx] || ""}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [activeIdx]: e.target.value }))
                    }
                    placeholder="Defend your design decision like you are speaking to a senior engineer or hackathon judge. Mention concrete files, trade-offs, or edge cases..."
                    className="w-full rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] p-4 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8]"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-slate-500">
                      Tip: Answer out loud while typing key points before the 60s clock hits zero.
                    </p>
                    <button
                      type="button"
                      onClick={handleGradeAnswer}
                      disabled={grading}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#1D4ED8] text-white hover:bg-[#0F172A] disabled:opacity-40 cursor-pointer"
                    >
                      {grading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          Grading Defense...
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          Grade My Defense
                        </>
                      )}
                    </button>
                  </div>

                  {/* AI Grade Card */}
                  {activeGrade && (
                    <div className="mt-4 pt-5 border-t border-[#DBEAFE] space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="text-3xl font-black text-[#1D4ED8]">
                            {activeGrade.score}/100
                          </span>
                          <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#DBEAFE] text-[#1D4ED8] border border-[#BFDBFE]">
                            {activeGrade.verdict}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-1.5">
                          <p className="text-xs font-bold text-[#1D4ED8] flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5" /> What Landed Well
                          </p>
                          {activeGrade.strengths.map((s, i) => (
                            <p key={i} className="text-xs text-[#0F172A]">
                              • {s}
                            </p>
                          ))}
                        </div>

                        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
                          <p className="text-xs font-bold text-amber-700 flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5" /> Gaps / Follow-Up Risks
                          </p>
                          {activeGrade.gaps.map((g, i) => (
                            <p key={i} className="text-xs text-[#0F172A]">
                              • {g}
                            </p>
                          ))}
                        </div>
                      </div>

                      <div className="p-4 rounded-xl bg-[#F8FAFF] border border-[#DBEAFE]">
                        <p className="text-xs font-bold text-[#1D4ED8] mb-1">
                          Model Senior-Level Defense Answer
                        </p>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          {activeGrade.modelAnswer}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: STRUCTURED PREP CHECKLISTS */}
      {activeTab === "sheets" && (
        <section className="space-y-6">
          {/* Overall Progress Bar */}
          <div className="bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] rounded-2xl p-5">
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="font-bold text-[#0F172A] flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#1D4ED8]" />
                Overall Prep Completion
              </span>
              <span className="font-mono text-[#1D4ED8] font-bold">
                {doneCount} / {totalItems} ({overallPercent}%)
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#F8FAFF] overflow-hidden border border-[#DBEAFE]">
              <div
                className="h-full bg-gradient-to-r from-[#1D4ED8] to-[#3B82F6] transition-all duration-300"
                style={{ width: `${overallPercent}%` }}
              />
            </div>
          </div>

          {/* Track Selector */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {PREP_TRACKS.map((track) => {
              const trackDone = track.items.filter((it) => completed[it.id]).length;
              const isSelected = track.id === currentTrack.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => setSelectedTrackId(track.id)}
                  className={`p-4 rounded-2xl text-left border transition cursor-pointer ${
                    isSelected
                      ? "bg-[#EFF6FF] border-[#3B82F6]"
                      : "bg-white border-[#DBEAFE] hover:border-[#93C5FD]"
                  }`}
                >
                  <p className="text-sm font-bold text-[#0F172A]">{track.name}</p>
                  <p className="text-xs text-[#1D4ED8] font-mono mt-1">
                    {trackDone}/{track.items.length} completed
                  </p>
                </button>
              );
            })}
          </div>

          {/* Active Checklist Items */}
          <div className="bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] rounded-2xl p-5 sm:p-6 space-y-3">
            <div className="pb-3 border-b border-[#DBEAFE]">
              <h2 className="text-lg font-bold text-[#0F172A]">{currentTrack.name}</h2>
              <p className="text-xs text-slate-600 mt-0.5">{currentTrack.subtitle}</p>
            </div>

            {currentTrack.items.map((item) => {
              const isDone = Boolean(completed[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleChecklistItem(item.id)}
                  className={`w-full flex items-start gap-3 p-3.5 rounded-xl border text-left transition cursor-pointer ${
                    isDone
                      ? "bg-[#EFF6FF] border-[#BFDBFE]"
                      : "bg-[#F8FAFF] border-[#DBEAFE] hover:border-[#93C5FD]"
                  }`}
                >
                  {isDone ? (
                    <CheckSquare className="w-5 h-5 text-[#1D4ED8] shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          isDone ? "line-through text-slate-600" : "text-[#0F172A]"
                        }`}
                      >
                        {item.title}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#EFF6FF] text-[#1D4ED8]">
                        {item.tag}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{item.hint}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
