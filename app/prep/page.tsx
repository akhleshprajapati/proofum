"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  FileCode2,
  Layers,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Terminal,
  Timer,
  Download,
  Mic,
  MicOff,
  Check,
  Copy,
  FileText,
  Trash2,
} from "lucide-react";
import { PREP_TRACKS, type PrepTrack } from "@/lib/prep-sheets";
import { downloadProofCardPng } from "@/lib/proof-card";
import type { InspectionReceipt } from "@/lib/github-repo";
import type { TailorTarget } from "@/lib/resume-helpers";

type MainTab = "repo" | "sheets";
type RepoMode = "explore" | "grill";
type Persona = "interviewer" | "judge";
type Difficulty = "fresher" | "sde1" | "senior";

interface RepoOverview {
  oneLiner: string;
  howItWorks: string;
  techStack: string[];
  architectureFlow: string[];
  keyFiles: { path: string; role: string }[];
  resumeBullets?: string[];
}

interface RepoExploreResult {
  repoMeta: {
    repoName: string;
    language: string;
    defaultBranch: string;
    fileCount: number;
    inspection?: InspectionReceipt;
  };
  codePaths: string[];
  overview: RepoOverview;
}

interface DeepDiveResult {
  filePath: string;
  summary: string;
  keyParts: string[];
  edgeCases: string[];
  interviewAngle: string;
}

interface GrillQuestion {
  id: number;
  category: string;
  groundedIn?: string;
  question: string;
  whatGoodLooksLike: string;
}

interface GrillRubric {
  architecture: number;
  edgeCases: number;
  tradeoffs: number;
  clarity: number;
}

interface GrillGrade {
  score: number;
  verdict: string;
  rubric: GrillRubric;
  strengths: string[];
  gaps: string[];
  modelAnswer: string;
}

interface GrillAttempt {
  id: string;
  repoLabel: string;
  persona: Persona;
  difficulty: Difficulty;
  avgScore: number;
  rubric: GrillRubric;
  date: string;
}

const PROGRESS_KEY = "proofos_prep_progress";
const CUSTOM_TRACKS_KEY = "proofos_custom_prep_tracks";
const HIDDEN_TRACKS_KEY = "proofos_hidden_prep_tracks";
const GRILL_HISTORY_KEY = "proofos_grill_history";

export default function PrepHubPage() {
  const [mainTab, setMainTab] = useState<MainTab>("repo");
  const [repoMode, setRepoMode] = useState<RepoMode>("explore");

  // Shared Repo Inputs
  const [repoUrl, setRepoUrl] = useState("");
  const [manualNotes, setManualNotes] = useState("");
  const [repoError, setRepoError] = useState("");

  // Repo Explorer State
  const [exploring, setExploring] = useState(false);
  const [exploreResult, setExploreResult] = useState<RepoExploreResult | null>(null);
  const [selectedFile, setSelectedFile] = useState<string>("");
  const [deepLoading, setDeepLoading] = useState(false);
  const [deepDive, setDeepDive] = useState<DeepDiveResult | null>(null);

  // Repo Griller State
  const [persona, setPersona] = useState<Persona>("interviewer");
  const [difficulty, setDifficulty] = useState<Difficulty>("sde1");
  const [grilling, setGrilling] = useState(false);
  const [projectSummary, setProjectSummary] = useState("");
  const router = useRouter();
  const [grillRepoName, setGrillRepoName] = useState("");
  const [grillInspection, setGrillInspection] = useState<InspectionReceipt | null>(null);
  const [copiedCaseStudy, setCopiedCaseStudy] = useState(false);
  const [copiedPitch, setCopiedPitch] = useState(false);
  const [questions, setQuestions] = useState<GrillQuestion[]>([]);
  const [activeQIndex, setActiveQIndex] = useState(0);
  const [answerText, setAnswerText] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [grading, setGrading] = useState(false);
  const [gradesByIdx, setGradesByIdx] = useState<Record<number, GrillGrade>>({});
  const [history, setHistory] = useState<GrillAttempt[]>([]);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  // Prep Sheets State
  const [progress, setProgress] = useState<Record<string, boolean>>({});
  const [customTracks, setCustomTracks] = useState<PrepTrack[]>([]);
  const [hiddenTrackIds, setHiddenTrackIds] = useState<string[]>([]);
  const [showCreator, setShowCreator] = useState(false);
  const [creatorMode, setCreatorMode] = useState<"ai" | "manual">("ai");
  const [aiTopic, setAiTopic] = useState("");
  const [aiLevel, setAiLevel] = useState("Student / Builder");
  const [generatingSheet, setGeneratingSheet] = useState(false);
  const [sheetError, setSheetError] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [manualSubtitle, setManualSubtitle] = useState("");
  const [manualLines, setManualLines] = useState("");

  // Load local storage state
  useEffect(() => {
    try {
      const p = localStorage.getItem(PROGRESS_KEY);
      if (p) setProgress(JSON.parse(p));
      const c = localStorage.getItem(CUSTOM_TRACKS_KEY);
      if (c) setCustomTracks(JSON.parse(c));
      const h = localStorage.getItem(HIDDEN_TRACKS_KEY);
      if (h) setHiddenTrackIds(JSON.parse(h));
      const g = localStorage.getItem(GRILL_HISTORY_KEY);
      if (g) setHistory(JSON.parse(g));
    } catch {
      // Ignore malformed local storage
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    if (typeof window !== "undefined" && (w.SpeechRecognition || w.webkitSpeechRecognition)) {
      setSpeechSupported(true);
    }
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  // 60-second countdown timer
  useEffect(() => {
    if (!timerRunning || secondsLeft <= 0) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, secondsLeft]);

  function saveProgress(next: Record<string, boolean>) {
    setProgress(next);
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
  }

  function toggleItem(itemId: string) {
    saveProgress({ ...progress, [itemId]: !progress[itemId] });
  }

  function toggleTrack(trackId: string) {
    const next = hiddenTrackIds.includes(trackId)
      ? hiddenTrackIds.filter((id) => id !== trackId)
      : [...hiddenTrackIds, trackId];
    setHiddenTrackIds(next);
    localStorage.setItem(HIDDEN_TRACKS_KEY, JSON.stringify(next));
  }

  function deleteCustomTrack(trackId: string) {
    const next = customTracks.filter((t) => t.id !== trackId);
    setCustomTracks(next);
    localStorage.setItem(CUSTOM_TRACKS_KEY, JSON.stringify(next));
  }

  async function handleExploreRepo() {
    setRepoError("");
    setDeepDive(null);
    setSelectedFile("");
    if (!repoUrl.trim()) {
      setRepoError("Paste a public GitHub repo URL first (e.g., https://github.com/user/repo).");
      return;
    }

    setExploring(true);
    try {
      const res = await fetch("/api/repo-explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "overview", repoUrl: repoUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not analyze repository.");
      setExploreResult(data);
    } catch (err) {
      setRepoError(err instanceof Error ? err.message : "Failed to inspect repo.");
    } finally {
      setExploring(false);
    }
  }

  async function handleDeepDive(filePath: string) {
    if (!repoUrl.trim() || !filePath) return;
    setSelectedFile(filePath);
    setDeepLoading(true);
    setRepoError("");
    try {
      const res = await fetch("/api/repo-explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "deep-dive",
          repoUrl: repoUrl.trim(),
          filePath,
          repoSummary: exploreResult?.overview.oneLiner || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load file deep dive.");
      setDeepDive(data.deepDive);
    } catch (err) {
      setRepoError(err instanceof Error ? err.message : "Failed to explain file.");
    } finally {
      setDeepLoading(false);
    }
  }

  async function handleGenerateGrill(overrideUrl?: string) {
    const targetUrl = (overrideUrl ?? repoUrl).trim();
    setRepoError("");
    if (!targetUrl && manualNotes.trim().length < 30) {
      setRepoError("Enter a public GitHub repo URL or paste at least 30 characters of project notes.");
      return;
    }

    setGrilling(true);
    setQuestions([]);
    setGrillInspection(null);
    setGradesByIdx({});
    setActiveQIndex(0);
    setAnswerText("");
    setSecondsLeft(60);
    setTimerRunning(false);

    try {
      const res = await fetch("/api/grill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate",
          repoUrl: targetUrl,
          manualNotes: manualNotes.trim(),
          persona,
          difficulty,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not generate questions.");

      setProjectSummary(data.projectSummary || "");
      setGrillRepoName(data.repoMeta?.repoName || "Custom Project");
      setGrillInspection(data.repoMeta?.inspection || null);
      setQuestions(Array.isArray(data.questions) ? data.questions : []);
      setSecondsLeft(60);
      setTimerRunning(true);
    } catch (err) {
      setRepoError(err instanceof Error ? err.message : "Failed to start Repo Griller.");
    } finally {
      setGrilling(false);
    }
  }

  function handleSendRepoToResume() {
    if (!exploreResult) return;
    const bullets = exploreResult.overview.resumeBullets || [];
    const target: TailorTarget = {
      source: "jd",
      title: `Project: ${exploreResult.repoMeta.repoName}`,
      skills: exploreResult.overview.techStack || [exploreResult.repoMeta.language],
      description: [
        exploreResult.overview.oneLiner,
        exploreResult.overview.howItWorks,
        bullets.length ? `Verified Repo Bullets:\n- ${bullets.join("\n- ")}` : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
    };
    localStorage.setItem("proofos_tailor_target", JSON.stringify(target));
    router.push("/resume");
  }

  async function handleCopyCaseStudy() {
    if (!exploreResult) return;
    const { repoMeta, overview } = exploreResult;
    const lines = [
      `# ${repoMeta.repoName}`,
      "",
      overview.oneLiner,
      "",
      "## How It Works",
      overview.howItWorks,
      "",
      `## Tech Stack`,
      overview.techStack.join(", "),
      "",
      "## Architecture Flow",
      ...overview.architectureFlow.map((s, i) => `${i + 1}. ${s}`),
      ...(overview.resumeBullets?.length
        ? ["", "## Resume Bullets (Verify Metrics Before Exporting)", ...overview.resumeBullets.map((b) => `- ${b}`)]
        : []),
      ...(repoMeta.inspection ? ["", `> ${repoMeta.inspection.scopeNote}`] : []),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedCaseStudy(true);
      setTimeout(() => setCopiedCaseStudy(false), 2500);
    } catch {
      setRepoError("Could not copy to clipboard. Check browser clipboard permissions.");
    }
  }

  async function handleCopyPitchOutline() {
    if (!exploreResult) return;
    const { repoMeta, overview } = exploreResult;
    const slides = [
      `# 5-Slide Pitch Outline: ${repoMeta.repoName}`,
      "",
      "## Slide 1 — Problem & One-Liner",
      `- ${overview.oneLiner}`,
      "",
      "## Slide 2 — How It Works (Architecture)",
      `- ${overview.howItWorks}`,
      ...overview.architectureFlow.slice(0, 4).map((step, i) => `  ${i + 1}. ${step}`),
      "",
      "## Slide 3 — Tech Stack & Key Files",
      `- Stack: ${overview.techStack.join(", ")}`,
      ...overview.keyFiles.slice(0, 3).map((f) => `- ${f.path}: ${f.role}`),
      "",
      "## Slide 4 — Verified Engineering Proof",
      ...(overview.resumeBullets?.length
        ? overview.resumeBullets.map((b) => `- ${b}`)
        : ["- Add 2-3 verified engineering milestones or demo metrics here."]),
      "",
      "## Slide 5 — Live Demo & Trade-offs",
      "- Demo flow: show happy path + 1 handled edge case.",
      "- Next milestone: list 1 known limitation and how you plan to solve it.",
    ];
    try {
      await navigator.clipboard.writeText(slides.join("\n"));
      setCopiedPitch(true);
      setTimeout(() => setCopiedPitch(false), 2500);
    } catch {
      setRepoError("Could not copy pitch outline. Check browser clipboard permissions.");
    }
  }

  function stopVoiceDefense() {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    recognitionRef.current = null;
    setIsListening(false);
  }

  function toggleVoiceDefense() {
    if (isListening) {
      stopVoiceDefense();
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setRepoError("Voice Defense needs Chrome, Edge, or Brave (Web Speech API).");
      return;
    }

    setRepoError("");
    const recognition = new SpeechRec();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = false;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      let spoken = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          spoken += event.results[i][0].transcript + " ";
        }
      }
      if (spoken.trim()) {
        setAnswerText((prev) => (prev ? `${prev.trim()} ${spoken.trim()}` : spoken.trim()));
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
    if (!timerRunning && secondsLeft > 0) {
      setTimerRunning(true);
    }
  }

  async function handleGradeAnswer() {
    stopVoiceDefense();
    const currentQ = questions[activeQIndex];
    if (!currentQ || answerText.trim().length < 15) {
      setRepoError("Write at least a short technical answer (15+ characters) before grading.");
      return;
    }

    setRepoError("");
    setTimerRunning(false);
    setGrading(true);

    try {
      const res = await fetch("/api/grill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "grade",
          persona,
          difficulty,
          projectSummary,
          question: currentQ.question,
          answer: answerText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to grade answer.");

      const nextGrades = { ...gradesByIdx, [activeQIndex]: data.grade as GrillGrade };
      setGradesByIdx(nextGrades);

      // Save/update local scorecard when at least 1 answer is graded
      const allGrades = Object.values(nextGrades);
      const count = allGrades.length;
      if (count > 0) {
        const avg = (fn: (g: GrillGrade) => number) =>
          Math.round(allGrades.reduce((acc, g) => acc + fn(g), 0) / count);

        const attempt: GrillAttempt = {
          id: `${grillRepoName}-${persona}-${difficulty}-${new Date().toISOString().slice(0, 10)}`,
          repoLabel: grillRepoName || "Project Drill",
          persona,
          difficulty,
          avgScore: avg((g) => g.score),
          rubric: {
            architecture: avg((g) => g.rubric?.architecture ?? g.score),
            edgeCases: avg((g) => g.rubric?.edgeCases ?? g.score),
            tradeoffs: avg((g) => g.rubric?.tradeoffs ?? g.score),
            clarity: avg((g) => g.rubric?.clarity ?? g.score),
          },
          date: new Date().toLocaleDateString(),
        };

        const nextHistory = [attempt, ...history.filter((h) => h.id !== attempt.id)].slice(0, 8);
        setHistory(nextHistory);
        localStorage.setItem(GRILL_HISTORY_KEY, JSON.stringify(nextHistory));
      }
    } catch (err) {
      setRepoError(err instanceof Error ? err.message : "Failed to grade answer.");
    } finally {
      setGrading(false);
    }
  }

  async function handleGenerateAiSheet() {
    setSheetError("");
    if (aiTopic.trim().length < 3) {
      setSheetError("Enter a topic (e.g., ESP32 & Embedded, System Design, Next.js Auth).");
      return;
    }

    setGeneratingSheet(true);
    try {
      const res = await fetch("/api/prep-sheet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: aiTopic.trim(), level: aiLevel }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate custom sheet.");

      const next = [data.track as PrepTrack, ...customTracks];
      setCustomTracks(next);
      localStorage.setItem(CUSTOM_TRACKS_KEY, JSON.stringify(next));
      setAiTopic("");
      setShowCreator(false);
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : "Could not generate sheet.");
    } finally {
      setGeneratingSheet(false);
    }
  }

  function handleCreateManualSheet() {
    setSheetError("");
    const title = manualTitle.trim();
    const lines = manualLines
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    if (title.length < 2 || lines.length === 0) {
      setSheetError("Enter a sheet title and at least one checklist item (one per line).");
      return;
    }

    const id = `custom-manual-${Date.now().toString(36)}`;
    const newTrack: PrepTrack = {
      id,
      name: title,
      subtitle: manualSubtitle.trim() || "Custom personal checklist.",
      items: lines.slice(0, 20).map((line, idx) => ({
        id: `${id}-${idx + 1}`,
        title: line,
        tag: "Custom",
        hint: "Self-added milestone.",
      })),
    };

    const next = [newTrack, ...customTracks];
    setCustomTracks(next);
    localStorage.setItem(CUSTOM_TRACKS_KEY, JSON.stringify(next));
    setManualTitle("");
    setManualSubtitle("");
    setManualLines("");
    setShowCreator(false);
  }

  const allTracks = useMemo(() => [...customTracks, ...PREP_TRACKS], [customTracks]);
  const visibleTracks = useMemo(
    () => allTracks.filter((t) => !hiddenTrackIds.includes(t.id)),
    [allTracks, hiddenTrackIds]
  );

  const activeQuestion = questions[activeQIndex];
  const activeGrade = gradesByIdx[activeQIndex];

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-16 space-y-8">
      {/* Header + Primary Tab Switch */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#BFDBFE] text-[#1D4ED8] text-xs font-semibold shadow-2xs">
            <Terminal className="w-3.5 h-3.5" />
            Repo Explorer, Defense Griller &amp; Custom Prep
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F172A]">
            Prep Hub &amp; <span className="text-[#1D4ED8]">Repo Studio</span>
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Understand any public GitHub repo in seconds, drill into individual files, rehearse
            60-second code defenses, and build your own study sheets.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-full bg-white border border-[#DBEAFE] shadow-2xs self-start">
          <button
            type="button"
            onClick={() => setMainTab("repo")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              mainTab === "repo"
                ? "bg-[#0F172A] text-white shadow-xs"
                : "text-slate-600 hover:text-[#0F172A]"
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Repo Explorer &amp; Griller
          </button>
          <button
            type="button"
            onClick={() => setMainTab("sheets")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              mainTab === "sheets"
                ? "bg-[#1D4ED8] text-white shadow-xs"
                : "text-slate-600 hover:text-[#0F172A]"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Prep Sheets &amp; 24-Hr Tips
          </button>
        </div>
      </section>

      {/* ==================== TAB 1: REPO EXPLORER & GRILLER ==================== */}
      {mainTab === "repo" && (
        <div className="space-y-6">
          {/* Unified Input + Mode Switch Card */}
          <section className="rounded-3xl bg-white border border-[#DBEAFE] p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex p-1 rounded-full bg-[#EFF6FF] border border-[#DBEAFE]">
                <button
                  type="button"
                  onClick={() => setRepoMode("explore")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    repoMode === "explore"
                      ? "bg-[#1D4ED8] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  Understand Repo
                </button>
                <button
                  type="button"
                  onClick={() => setRepoMode("grill")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    repoMode === "grill"
                      ? "bg-[#0F172A] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  <Terminal className="w-3.5 h-3.5" />
                  Grill Me (60s Defense)
                </button>
              </div>

              {repoMode === "grill" && (
                <div className="flex flex-wrap items-center gap-2">
                  {/* Persona Toggle */}
                  <div className="inline-flex p-0.5 rounded-lg bg-slate-100 border border-slate-200 text-xs">
                    {(["interviewer", "judge"] as Persona[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPersona(p)}
                        className={`px-2.5 py-1 rounded-md font-semibold capitalize transition cursor-pointer ${
                          persona === p ? "bg-white text-[#0F172A] shadow-2xs" : "text-slate-600"
                        }`}
                      >
                        {p === "interviewer" ? "Interviewer" : "Hack Judge"}
                      </button>
                    ))}
                  </div>

                  {/* Difficulty Toggle */}
                  <div className="inline-flex p-0.5 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] text-xs">
                    {(
                      [
                        { id: "fresher", label: "Fresher" },
                        { id: "sde1", label: "SDE-1" },
                        { id: "senior", label: "Brutal Senior" },
                      ] as { id: Difficulty; label: string }[]
                    ).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDifficulty(d.id)}
                        className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                          difficulty === d.id
                            ? "bg-[#1D4ED8] text-white shadow-2xs"
                            : "text-slate-600 hover:text-[#0F172A]"
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="url"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/username/repository"
                className="flex-1 px-4 py-2.5 rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] text-sm text-[#0F172A] placeholder:text-slate-400"
              />
              {repoMode === "explore" ? (
                <button
                  type="button"
                  disabled={exploring}
                  onClick={handleExploreRepo}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#1D4ED8] hover:bg-[#0F172A] disabled:opacity-60 text-white transition cursor-pointer shrink-0"
                >
                  {exploring ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  {exploring ? "Scanning Repo..." : "Explain Repo"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={grilling}
                  onClick={() => handleGenerateGrill()}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#0F172A] hover:bg-[#1D4ED8] disabled:opacity-60 text-white transition cursor-pointer shrink-0"
                >
                  {grilling ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                  {grilling ? "Reading Source..." : "Start 60s Grill"}
                </button>
              )}
            </div>

            {repoMode === "grill" && (
              <textarea
                rows={2}
                value={manualNotes}
                onChange={(e) => setManualNotes(e.target.value)}
                placeholder="Optional: paste private repo notes or extra context (auto-scrubbed for PII)..."
                className="w-full px-4 py-2.5 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs text-[#0F172A] placeholder:text-slate-400"
              />
            )}

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500 font-medium">Try a sample repo:</span>
              {[
                { label: "akhleshprajapati/proofos", url: "https://github.com/akhleshprajapati/proofos" },
                { label: "shadcn-ui/ui", url: "https://github.com/shadcn-ui/ui" },
              ].map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => setRepoUrl(sample.url)}
                  className="px-2.5 py-1 rounded-lg font-mono text-[11px] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] border border-[#BFDBFE] transition cursor-pointer"
                >
                  {sample.label}
                </button>
              ))}
            </div>

            <p className="text-[11px] text-slate-500">
              Opt-in AI notice: public repo files are fetched from GitHub and submitted text is scrubbed for email/phone before calling NVIDIA NIM.
            </p>

            {repoError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {repoError}
              </div>
            )}
          </section>

          {/* ---- MODE A: UNDERSTAND REPO (OVERVIEW + DEEP DIVE) ---- */}
          {repoMode === "explore" && exploreResult && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 7 cols: Overview & Architecture */}
              <div className="lg:col-span-7 space-y-5">
                <div className="rounded-3xl bg-white border border-[#DBEAFE] p-6 space-y-4 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs text-[#1D4ED8] font-semibold">
                        {exploreResult.repoMeta.repoName}
                      </p>
                      <h2 className="text-xl font-extrabold text-[#0F172A] mt-0.5">
                        What This Repo Does
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setRepoMode("grill");
                        handleGenerateGrill(repoUrl);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#0F172A] hover:bg-[#1D4ED8] text-white transition cursor-pointer"
                    >
                      Grill Me on This Repo
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-sm font-medium text-[#0F172A] leading-relaxed bg-[#F8FAFF] border border-[#DBEAFE] rounded-2xl p-4">
                    {exploreResult.overview.oneLiner}
                  </p>

                  <div className="space-y-1.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      How It Works
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {exploreResult.overview.howItWorks}
                    </p>

                  {exploreResult.repoMeta.inspection && (
                    <div className="rounded-2xl bg-[#F8FAFF] border border-[#DBEAFE] p-4 space-y-2 text-xs">
                      <p className="font-bold text-[#0F172A]">
                        Repository Inspection Receipt
                      </p>
                      <p className="text-slate-600">
                        {exploreResult.repoMeta.inspection.scopeNote}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {exploreResult.repoMeta.inspection.inspectedSources.map((f) => (
                          <span
                            key={f}
                            className="px-2 py-0.5 rounded-md font-mono text-[11px] bg-white border border-[#BFDBFE] text-[#1D4ED8]"
                          >
                            {f}
                          </span>
                        ))}
                        {exploreResult.repoMeta.inspection.inspectedManifests.map((f) => (
                          <span
                            key={f}
                            className="px-2 py-0.5 rounded-md font-mono text-[11px] bg-emerald-50 border border-emerald-200 text-emerald-700"
                          >
                            {f}
                          </span>
                        ))}
                        {exploreResult.repoMeta.inspection.readmeInspected && (
                          <span className="px-2 py-0.5 rounded-md font-mono text-[11px] bg-slate-100 border border-slate-200 text-slate-700">
                            README
                          </span>
                        )}
                      </div>
                      {exploreResult.repoMeta.inspection.uninspectedFiles.length > 0 && (
                        <div className="pt-2 border-t border-[#DBEAFE]/80 space-y-1.5">
                          <p className="text-[11px] font-semibold text-slate-600">
                            Not sampled yet (click any file to deep-dive):
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {exploreResult.repoMeta.inspection.uninspectedFiles.map((f) => (
                              <button
                                key={f}
                                type="button"
                                onClick={() => handleDeepDive(f)}
                                className="px-2 py-0.5 rounded-md font-mono text-[11px] bg-amber-50/70 border border-amber-200 text-amber-800 hover:bg-amber-100 transition cursor-pointer"
                              >
                                + {f}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {exploreResult.overview.resumeBullets &&
                    exploreResult.overview.resumeBullets.length > 0 && (
                      <div className="rounded-2xl bg-white border border-[#BFDBFE] p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                            Evidence-Backed Resume Bullets
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={handleCopyCaseStudy}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#F8FAFF] border border-[#DBEAFE] text-[#0F172A] hover:border-[#3B82F6] transition cursor-pointer"
                            >
                              {copiedCaseStudy ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 text-[#1D4ED8]" />
                              )}
                              {copiedCaseStudy ? "Copied .md" : "Copy Case Study"}
                            </button>
                            <button
                              type="button"
                              onClick={handleCopyPitchOutline}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#F8FAFF] border border-[#DBEAFE] text-[#0F172A] hover:border-[#3B82F6] transition cursor-pointer"
                            >
                              {copiedPitch ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 text-[#1D4ED8]" />
                              )}
                              {copiedPitch ? "Copied Pitch" : "5-Slide Pitch"}
                            </button>
                            <button
                              type="button"
                              onClick={handleSendRepoToResume}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1D4ED8] hover:bg-[#0F172A] text-white transition cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              Send to Resume Studio
                            </button>
                          </div>
                        </div>
                        <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                          {exploreResult.overview.resumeBullets.map((b, i) => (
                            <li key={i} className="leading-relaxed">
                              {b}
                            </li>
                          ))}
                        </ul>
                        <p className="text-[11px] text-slate-500">
                          Verify every claim and replace any [ADD METRIC] placeholder with your own numbers before exporting.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Detected Stack
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {exploreResult.overview.techStack.map((tech) => (
                        <span
                          key={tech}
                          className="px-2.5 py-1 rounded-full text-xs font-mono font-semibold bg-[#EFF6FF] text-[#1D4ED8] border border-[#DBEAFE]"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>

                  {exploreResult.overview.architectureFlow.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Request / Data Flow
                      </h3>
                      <ol className="space-y-2">
                        {exploreResult.overview.architectureFlow.map((step, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700"
                          >
                            <span className="h-5 w-5 rounded-full bg-[#0F172A] text-white font-mono text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                              {i + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>

                {/* Clickable Key Files for Deep Dive */}
                <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                      <Layers className="w-4 h-4 text-[#1D4ED8]" />
                      Click Any Key File to Understand Deeply
                    </h3>
                    <span className="text-[11px] font-mono text-slate-500">
                      {exploreResult.repoMeta.fileCount} files indexed
                    </span>
                  </div>

                  <div className="space-y-2">
                    {exploreResult.overview.keyFiles.map((file) => {
                      const active = selectedFile === file.path;
                      return (
                        <button
                          key={file.path}
                          type="button"
                          onClick={() => handleDeepDive(file.path)}
                          className={`w-full text-left p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 cursor-pointer ${
                            active
                              ? "bg-[#EFF6FF] border-[#3B82F6]"
                              : "bg-[#F8FAFF] border-slate-200 hover:border-[#93C5FD]"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-mono text-xs font-bold text-[#0F172A] truncate">
                              {file.path}
                            </p>
                            <p className="text-xs text-slate-600 mt-0.5">{file.role}</p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right 5 cols: On-Demand File Deep Dive Panel */}
              <div className="lg:col-span-5">
                <div className="rounded-3xl bg-white border border-[#DBEAFE] p-6 shadow-xs sticky top-20 space-y-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                    <FileCode2 className="w-4 h-4 text-[#1D4ED8]" />
                    File Deep Dive
                  </div>

                  {deepLoading ? (
                    <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
                      <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8]" />
                      Reading <span className="font-mono">{selectedFile}</span>...
                    </div>
                  ) : deepDive ? (
                    <div className="space-y-4 text-xs sm:text-sm">
                      <div className="px-3 py-1.5 rounded-lg bg-[#0F172A] text-[#93C5FD] font-mono text-xs truncate">
                        {deepDive.filePath}
                      </div>
                      <p className="text-slate-700 leading-relaxed">{deepDive.summary}</p>

                      {deepDive.keyParts.length > 0 && (
                        <div className="space-y-1.5">
                          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Key Functions &amp; Logic
                          </h4>
                          <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                            {deepDive.keyParts.map((part, i) => (
                              <li key={i}>{part}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {deepDive.edgeCases.length > 0 && (
                        <div className="rounded-2xl bg-amber-50/70 border border-amber-200/80 p-3.5 space-y-1.5">
                          <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                            <ShieldAlert className="w-3.5 h-3.5" />
                            Edge Cases &amp; Trade-offs
                          </h4>
                          <ul className="space-y-1 text-xs text-amber-950 list-disc pl-4">
                            {deepDive.edgeCases.map((edge, i) => (
                              <li key={i}>{edge}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] p-3.5 space-y-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                          Likely Interview / Viva Question
                        </p>
                        <p className="text-xs font-medium text-[#0F172A]">
                          {deepDive.interviewAngle}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 leading-relaxed py-6">
                      Click any file on the left to fetch its real source code and break down its
                      logic, edge cases, and interview angles.
                    </p>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* ---- MODE B: REPO GRILLER (60s DEFENSE + 4-AXIS RUBRIC) ---- */}
          {repoMode === "grill" && (
            <div className="space-y-6">
              {questions.length > 0 && activeQuestion && (
                <section className="rounded-3xl bg-white border border-[#DBEAFE] p-6 space-y-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <p className="font-mono text-xs text-[#1D4ED8] font-semibold">
                        {grillRepoName} &bull; {difficulty.toUpperCase()}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{projectSummary}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-xs font-bold border ${
                          secondsLeft <= 15
                            ? "bg-red-50 text-red-700 border-red-200"
                            : "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]"
                        }`}
                      >
                        <Timer className="w-3.5 h-3.5" />
                        00:{String(secondsLeft).padStart(2, "0")}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSecondsLeft(60);
                          setTimerRunning(true);
                        }}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-[#0F172A] cursor-pointer"
                        title="Reset 60s timer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Question Pills */}
                  <div className="flex flex-wrap gap-2">
                    {questions.map((q, idx) => {
                      const graded = Boolean(gradesByIdx[idx]);
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => {
                            stopVoiceDefense();
                            setActiveQIndex(idx);
                            setAnswerText("");
                            setSecondsLeft(60);
                            setTimerRunning(false);
                          }}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                            idx === activeQIndex
                              ? "bg-[#0F172A] text-white border-[#0F172A]"
                              : graded
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-[#F8FAFF] text-slate-600 border-slate-200"
                          }`}
                        >
                          Q{idx + 1}: {q.category}
                          {graded ? ` (${gradesByIdx[idx].score})` : ""}
                        </button>
                      );
                    })}
                  </div>

                  {grillInspection && (
                    <div className="rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] px-3.5 py-2.5 text-[11px] text-slate-600 flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#0F172A]">Inspected:</span>
                      {[
                        ...grillInspection.inspectedSources,
                        ...grillInspection.inspectedManifests,
                        ...(grillInspection.readmeInspected ? ["README"] : []),
                      ].map((f) => (
                        <span
                          key={f}
                          className="px-2 py-0.5 rounded bg-white border border-[#DBEAFE] font-mono text-[#1D4ED8]"
                        >
                          {f}
                        </span>
                      ))}
                      <span className="text-slate-400">
                        ({grillInspection.totalFilesFound} total files)
                      </span>
                      {grillInspection.uninspectedFiles.length > 0 && (
                        <span className="w-full text-[10px] text-slate-500">
                          Not sampled in fast scan: {grillInspection.uninspectedFiles.slice(0, 4).join(", ")}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="rounded-2xl bg-[#0F172A] text-white p-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[#93C5FD] uppercase">
                        {activeQuestion.category}
                      </span>
                      {activeQuestion.groundedIn && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 font-mono text-[10px] text-slate-300">
                          Source: {activeQuestion.groundedIn}
                        </span>
                      )}
                    </div>
                    <p className="text-sm sm:text-base font-medium leading-relaxed">
                      {activeQuestion.question}
                    </p>
                  </div>

                  <textarea
                    rows={4}
                    value={answerText}
                    onChange={(e) => setAnswerText(e.target.value)}
                    placeholder="Type your 60-second technical defense here (mention specific files, trade-offs, and edge cases)..."
                    className="w-full px-4 py-3 rounded-2xl bg-[#F8FAFF] border border-[#DBEAFE] text-sm text-[#0F172A] placeholder:text-slate-400"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-slate-500">
                      Hint: {activeQuestion.whatGoodLooksLike}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={toggleVoiceDefense}
                        title={
                          speechSupported
                            ? "Speak your 60-second defense locally"
                            : "Voice Defense requires Chrome, Edge, or Brave"
                        }
                        className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold border transition cursor-pointer ${
                          isListening
                            ? "bg-red-50 text-red-700 border-red-200 animate-pulse"
                            : speechSupported
                            ? "bg-white text-[#0F172A] border-[#DBEAFE] hover:border-[#3B82F6]"
                            : "bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        {isListening ? (
                          <MicOff className="w-4 h-4" />
                        ) : (
                          <Mic className="w-4 h-4 text-[#1D4ED8]" />
                        )}
                        {isListening ? "Stop Mic" : "Speak Answer"}
                      </button>
                      <button
                        type="button"
                        disabled={grading}
                        onClick={handleGradeAnswer}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#1D4ED8] hover:bg-[#0F172A] disabled:opacity-60 text-white transition cursor-pointer"
                      >
                        {grading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Award className="w-4 h-4" />
                        )}
                        {grading ? "Grading..." : "Grade My Defense"}
                      </button>
                    </div>
                  </div>

                  {/* Graded 4-Axis Rubric Result */}
                  {activeGrade && (
                    <div className="rounded-2xl bg-[#F8FAFF] border border-[#BFDBFE] p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                            {activeGrade.verdict}
                          </span>
                          <p className="text-2xl font-extrabold text-[#0F172A]">
                            {activeGrade.score} / 100
                          </p>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                          {(
                            [
                              ["Architecture", activeGrade.rubric.architecture],
                              ["Edge Cases", activeGrade.rubric.edgeCases],
                              ["Trade-offs", activeGrade.rubric.tradeoffs],
                              ["Clarity", activeGrade.rubric.clarity],
                            ] as [string, number][]
                          ).map(([label, val]) => (
                            <div
                              key={label}
                              className="px-3 py-2 rounded-xl bg-white border border-[#DBEAFE]"
                            >
                              <p className="text-[10px] text-slate-500 font-semibold">{label}</p>
                              <p className="font-mono text-sm font-bold text-[#0F172A]">{val}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3.5 space-y-1">
                          <p className="font-bold text-emerald-800">What Worked</p>
                          <ul className="list-disc pl-4 space-y-1 text-emerald-950">
                            {activeGrade.strengths.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5 space-y-1">
                          <p className="font-bold text-amber-800">Gaps to Fix</p>
                          <ul className="list-disc pl-4 space-y-1 text-amber-950">
                            {activeGrade.gaps.map((g, i) => (
                              <li key={i}>{g}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="rounded-xl bg-white border border-slate-200 p-3.5 text-xs space-y-1">
                        <p className="font-bold text-[#0F172A]">Model Senior Defense</p>
                        <p className="text-slate-600 leading-relaxed">{activeGrade.modelAnswer}</p>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            downloadProofCardPng({
                              repoLabel: grillRepoName || "Custom Project",
                              persona,
                              difficulty,
                              score: activeGrade.score,
                              verdict: activeGrade.verdict,
                              rubric: activeGrade.rubric,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#0F172A] hover:bg-[#1D4ED8] text-white transition cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download Proof Card (PNG)
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* Local Attempt History */}
              {history.length > 0 && (
                <section className="rounded-3xl bg-white border border-slate-200 p-5 space-y-3">
                  <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#1D4ED8]" />
                    Saved Local Scorecards
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {history.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-2xl bg-[#F8FAFF] border border-[#DBEAFE] p-3.5 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-mono font-bold text-[#0F172A] truncate">
                            {item.repoLabel}
                          </p>
                          <span className="font-mono font-bold text-[#1D4ED8]">
                            {item.avgScore}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 capitalize">
                          {item.persona} &bull; {item.difficulty} &bull; {item.date}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            downloadProofCardPng({
                              repoLabel: item.repoLabel,
                              persona: item.persona,
                              difficulty: item.difficulty,
                              score: item.avgScore,
                              verdict: item.avgScore >= 75 ? "Strong Builder Proof" : "Needs Sharper Depth",
                              rubric: item.rubric,
                              date: item.date,
                            })
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:text-[#0F172A] cursor-pointer pt-1"
                        >
                          <Download className="w-3 h-3" />
                          Download PNG
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: CUSTOMIZABLE PREP SHEETS ==================== */}
      {mainTab === "sheets" && (
        <div className="space-y-6">
          {/* Controls Bar: Toggle Starter Sheets + Create Custom Sheet */}
          <section className="rounded-3xl bg-white border border-[#DBEAFE] p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500 mr-1">Your Sheets:</span>
              {allTracks.map((track) => {
                const isHidden = hiddenTrackIds.includes(track.id);
                const label =
                  track.id === "dsa-core"
                    ? "DSA Patterns"
                    : track.id === "core-cs"
                    ? "Core CS & Linux"
                    : track.id === "hack-sprint"
                    ? "24-Hr Hackathon"
                    : track.name;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => toggleTrack(track.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                      isHidden
                        ? "bg-slate-50 text-slate-500 border-slate-200"
                        : "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]"
                    }`}
                  >
                    {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowCreator((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#1D4ED8] hover:bg-[#0F172A] text-white transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {showCreator ? "Close Builder" : "Create Custom Sheet"}
            </button>
          </section>

          {/* Custom Sheet Builder Panel */}
          {showCreator && (
            <section className="rounded-3xl bg-white border border-[#BFDBFE] p-6 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-[#0F172A]">Build Your Own Prep Sheet</h2>
                <div className="inline-flex p-0.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-xs">
                  <button
                    type="button"
                    onClick={() => setCreatorMode("ai")}
                    className={`px-3 py-1 rounded-full font-semibold cursor-pointer ${
                      creatorMode === "ai" ? "bg-[#1D4ED8] text-white" : "text-slate-600"
                    }`}
                  >
                    Generate with AI
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreatorMode("manual")}
                    className={`px-3 py-1 rounded-full font-semibold cursor-pointer ${
                      creatorMode === "manual" ? "bg-[#0F172A] text-white" : "text-slate-600"
                    }`}
                  >
                    Manual Checklist
                  </button>
                </div>
              </div>

              {creatorMode === "ai" ? (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <input
                    type="text"
                    value={aiTopic}
                    onChange={(e) => setAiTopic(e.target.value)}
                    placeholder="Any topic: ESP32 & Embedded, System Design, Next.js Auth, PyTorch..."
                    className="sm:col-span-7 px-4 py-2.5 rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] text-sm text-[#0F172A]"
                  />
                  <input
                    type="text"
                    value={aiLevel}
                    onChange={(e) => setAiLevel(e.target.value)}
                    placeholder="Level (e.g., Beginner, SDE-1)"
                    className="sm:col-span-3 px-4 py-2.5 rounded-xl bg-[#F8FAFF] border border-slate-200 text-sm text-[#0F172A]"
                  />
                  <button
                    type="button"
                    disabled={generatingSheet}
                    onClick={handleGenerateAiSheet}
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#1D4ED8] hover:bg-[#0F172A] disabled:opacity-60 text-white transition cursor-pointer"
                  >
                    {generatingSheet ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    {generatingSheet ? "..." : "Create"}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={manualTitle}
                      onChange={(e) => setManualTitle(e.target.value)}
                      placeholder="Sheet title (e.g., Robotics Viva Checklist)"
                      className="px-4 py-2.5 rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] text-sm"
                    />
                    <input
                      type="text"
                      value={manualSubtitle}
                      onChange={(e) => setManualSubtitle(e.target.value)}
                      placeholder="Short subtitle (optional)"
                      className="px-4 py-2.5 rounded-xl bg-[#F8FAFF] border border-slate-200 text-sm"
                    />
                  </div>
                  <textarea
                    rows={4}
                    value={manualLines}
                    onChange={(e) => setManualLines(e.target.value)}
                    placeholder="Paste one checklist item per line..."
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F8FAFF] border border-slate-200 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleCreateManualSheet}
                    className="px-5 py-2 rounded-xl text-sm font-semibold bg-[#0F172A] hover:bg-[#1D4ED8] text-white transition cursor-pointer"
                  >
                    Save Custom Sheet
                  </button>
                </div>
              )}

              {sheetError && (
                <p className="text-xs font-semibold text-red-600">{sheetError}</p>
              )}
            </section>
          )}

          {/* Render Active Sheets */}
          <div className="space-y-5">
            {visibleTracks.length === 0 && (
              <div className="rounded-3xl bg-white border border-dashed border-[#BFDBFE] p-8 text-center text-sm text-slate-500">
                All sheets are hidden. Click any pill in <span className="font-semibold text-[#0F172A]">Your Sheets</span> above to open it, or create a new custom sheet.
              </div>
            )}
            {visibleTracks.map((track) => {
              const doneCount = track.items.filter((i) => progress[i.id]).length;
              const pct = track.items.length
                ? Math.round((doneCount / track.items.length) * 100)
                : 0;
              const isCustom = track.id.startsWith("custom-");
              const isPinned = track.id === "hack-sprint";

              return (
                <section
                  key={track.id}
                  className="rounded-3xl bg-white border border-slate-200/90 p-6 space-y-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-extrabold text-[#0F172A]">{track.name}</h2>
                        {isPinned && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Hackathon Guide
                          </span>
                        )}
                        {isCustom && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
                            Custom
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">{track.subtitle}</p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-bold text-[#1D4ED8] bg-[#EFF6FF] px-2.5 py-1 rounded-lg border border-[#DBEAFE]">
                        {doneCount}/{track.items.length} ({pct}%)
                      </span>
                      {isCustom && (
                        <button
                          type="button"
                          onClick={() => deleteCustomTrack(track.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                          title="Delete custom sheet"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="divide-y divide-slate-100">
                    {track.items.map((item) => {
                      const checked = Boolean(progress[item.id]);
                      return (
                        <label
                          key={item.id}
                          className="py-3 flex items-start gap-3 cursor-pointer group"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleItem(item.id)}
                            className="mt-1 h-4 w-4 rounded border-slate-300 accent-[#1D4ED8] cursor-pointer"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`text-sm font-semibold ${
                                  checked ? "line-through text-slate-400" : "text-[#0F172A]"
                                }`}
                              >
                                {item.title}
                              </span>
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-slate-100 text-slate-600">
                                {item.tag}
                              </span>
                            </div>
                            {item.hint && (
                              <p className="text-xs text-slate-500 mt-0.5">{item.hint}</p>
                            )}
                          </div>
                          {checked && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-1" />
                          )}
                        </label>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}
    </main>
  );
}
