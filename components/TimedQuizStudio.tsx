"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Flame,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  Timer,
  Trophy,
  XCircle,
  Zap,
} from "lucide-react";
import { safeStorage } from "@/lib/safe-storage";
import type { PrepTrack } from "@/lib/prep-sheets";
import {
  DEFAULT_QUIZ_STATE,
  QUIZ_BANK,
  QUIZ_STORAGE_KEY,
  type QuizDifficulty,
  type QuizQuestion,
  type QuizStorageState,
} from "@/lib/quiz-bank";

type QuizPhase = "lobby" | "active" | "result";
type QuizModeId = "mixed" | "dsa-core" | "core-cs" | "weak-spots";

interface QuizModeConfig {
  id: QuizModeId;
  label: string;
  desc: string;
  count: number;
  durationSec: number;
}

interface TimedQuizStudioProps {
  prepTracks?: PrepTrack[];
}

const QUICK_TOPIC_CHIPS = [
  "React & Next.js",
  "SQL & DBMS",
  "Python",
  "JavaScript & TypeScript",
  "Computer Networks",
  "Operating Systems",
  "System Design",
  "Linux & Git",
  "OOPs",
  "Machine Learning Basics",
];

const QUIZ_MODES: QuizModeConfig[] = [
  {
    id: "mixed",
    label: "5-Min Mixed Sprint",
    desc: "10 randomized DSA + Core CS questions under interview clock.",
    count: 10,
    durationSec: 300,
  },
  {
    id: "dsa-core",
    label: "DSA Core Patterns",
    desc: "8 pattern-recognition drills covering sliding window to DP.",
    count: 8,
    durationSec: 240,
  },
  {
    id: "core-cs",
    label: "Core CS & Linux",
    desc: "8 systems questions on OS, DBMS, Git, Linux, and API security.",
    count: 8,
    durationSec: 240,
  },
  {
    id: "weak-spots",
    label: "Weak-Spot Review",
    desc: "Re-test built-in and custom questions you missed until mastered.",
    count: 10,
    durationSec: 300,
  },
];

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatClock(sec: number): string {
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const rem = clamped % 60;
  return `${mins}:${rem.toString().padStart(2, "0")}`;
}

function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function yesterdayKey(): string {
  const d = new Date(Date.now() - 86_400_000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function TimedQuizStudio({ prepTracks = [] }: TimedQuizStudioProps) {
  const [store, setStore] = useState<QuizStorageState>(DEFAULT_QUIZ_STATE);
  const [phase, setPhase] = useState<QuizPhase>("lobby");
  const [activeModeLabel, setActiveModeLabel] = useState("");
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [totalDurationSec, setTotalDurationSec] = useState(300);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [lastDurationSec, setLastDurationSec] = useState(0);

  // On-demand topic generator state
  const [customTopic, setCustomTopic] = useState("");
  const [customDifficulty, setCustomDifficulty] =
    useState<QuizDifficulty>("Interview");
  const [customCount, setCustomCount] = useState<5 | 8>(5);
  const [generatingTopic, setGeneratingTopic] = useState<string | null>(null);
  const [genError, setGenError] = useState("");

  useEffect(() => {
    try {
      const raw = safeStorage.getItem(QUIZ_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<QuizStorageState>;
        setStore({
          weakQuestionIds: Array.isArray(parsed.weakQuestionIds)
            ? parsed.weakQuestionIds
            : [],
          masteredQuestionIds: Array.isArray(parsed.masteredQuestionIds)
            ? parsed.masteredQuestionIds
            : [],
          streakDays: typeof parsed.streakDays === "number" ? parsed.streakDays : 0,
          lastQuizDate:
            typeof parsed.lastQuizDate === "string" ? parsed.lastQuizDate : null,
          history: Array.isArray(parsed.history) ? parsed.history : [],
          customQuestions: Array.isArray(parsed.customQuestions)
            ? parsed.customQuestions
            : [],
        });
      }
    } catch {
      // Ignore malformed state
    }
  }, []);

  const persistStore = useCallback((next: QuizStorageState) => {
    setStore(next);
    safeStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(next));
  }, []);

  const allKnownQuestions = useMemo(() => {
    const map = new Map<string, QuizQuestion>();
    for (const q of QUIZ_BANK) map.set(q.id, q);
    for (const q of store.customQuestions) map.set(q.id, q);
    return Array.from(map.values());
  }, [store.customQuestions]);

  const builtInIds = useMemo(() => new Set(QUIZ_BANK.map((q) => q.id)), []);

  const activeWeakQuestions = useMemo(
    () =>
      allKnownQuestions.filter((q) => store.weakQuestionIds.includes(q.id)),
    [allKnownQuestions, store.weakQuestionIds]
  );

  const finalizeQuiz = useCallback(
    (finalAnswers: Record<string, number>, elapsedSec: number) => {
      if (questions.length === 0) return;

      let score = 0;
      const weakSet = new Set(store.weakQuestionIds);
      const masteredSet = new Set(store.masteredQuestionIds);

      for (const q of questions) {
        const chosen = finalAnswers[q.id];
        if (chosen === q.correctIndex) {
          score += 1;
          weakSet.delete(q.id);
          masteredSet.add(q.id);
        } else {
          weakSet.add(q.id);
          masteredSet.delete(q.id);
        }
      }

      // Cache custom questions locally (prioritize any weak spots, cap to 60 total)
      const customMap = new Map<string, QuizQuestion>();
      for (const q of store.customQuestions) {
        if (!builtInIds.has(q.id)) customMap.set(q.id, q);
      }
      for (const q of questions) {
        if (!builtInIds.has(q.id)) customMap.set(q.id, q);
      }
      const allCustom = Array.from(customMap.values());
      const weakCustom = allCustom.filter((q) => weakSet.has(q.id));
      const otherCustom = allCustom.filter((q) => !weakSet.has(q.id));
      const trimmedCustom = [
        ...weakCustom,
        ...otherCustom.slice(-Math.max(0, 60 - weakCustom.length)),
      ].slice(0, 60);

      const today = todayKey();
      let nextStreak = store.streakDays;
      if (store.lastQuizDate === today) {
        nextStreak = Math.max(1, store.streakDays);
      } else if (store.lastQuizDate === yesterdayKey()) {
        nextStreak = store.streakDays + 1;
      } else {
        nextStreak = 1;
      }

      const accuracy = Math.round((score / questions.length) * 100);
      const entry = {
        id: `quiz-${Date.now()}`,
        modeLabel: activeModeLabel,
        score,
        total: questions.length,
        accuracy,
        durationSec: Math.max(1, elapsedSec),
        completedAt: new Date().toISOString(),
      };

      persistStore({
        weakQuestionIds: Array.from(weakSet),
        masteredQuestionIds: Array.from(masteredSet),
        streakDays: nextStreak,
        lastQuizDate: today,
        history: [entry, ...store.history].slice(0, 8),
        customQuestions: trimmedCustom,
      });

      setLastDurationSec(Math.max(1, elapsedSec));
      setPhase("result");
    },
    [activeModeLabel, builtInIds, persistStore, questions, store]
  );

  // Countdown tick while quiz is active
  useEffect(() => {
    if (phase !== "active") return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Auto-submit when timer reaches 0
  useEffect(() => {
    if (phase === "active" && secondsLeft === 0) {
      finalizeQuiz(answers, totalDurationSec);
    }
  }, [answers, finalizeQuiz, phase, secondsLeft, totalDurationSec]);

  const launchSession = useCallback(
    (label: string, qs: QuizQuestion[], durationSec: number) => {
      setActiveModeLabel(label);
      setQuestions(qs);
      setCurrentIdx(0);
      setAnswers({});
      setTotalDurationSec(durationSec);
      setSecondsLeft(durationSec);
      setPhase("active");
    },
    []
  );

  const startBuiltInQuiz = useCallback(
    (modeId: QuizModeId) => {
      setGenError("");
      const cfg = QUIZ_MODES.find((m) => m.id === modeId) ?? QUIZ_MODES[0];
      let pool: QuizQuestion[] = [];

      if (modeId === "weak-spots") {
        pool = activeWeakQuestions;
      } else if (modeId === "dsa-core" || modeId === "core-cs") {
        pool = QUIZ_BANK.filter((q) => q.trackId === modeId);
      } else {
        pool = QUIZ_BANK;
      }

      if (pool.length === 0) return;

      const selected = shuffleArray(pool).slice(0, Math.min(cfg.count, pool.length));
      const duration =
        modeId === "weak-spots"
          ? Math.max(60, selected.length * 30)
          : cfg.durationSec;

      launchSession(cfg.label, selected, duration);
    },
    [activeWeakQuestions, launchSession]
  );

  const generateTopicQuiz = useCallback(
    async (topicInput: string, focusItems: string[] = []) => {
      const cleanTopic = topicInput.trim();
      setGenError("");
      if (cleanTopic.length < 2) {
        setGenError("Enter any topic (for example: React Hooks, SQL Joins, or OS Deadlocks).");
        return;
      }

      setGeneratingTopic(cleanTopic);
      try {
        const res = await fetch("/api/quiz-gen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topic: cleanTopic,
            difficulty: customDifficulty,
            count: customCount,
            focusItems,
          }),
        });
        const data = await res.json();
        if (!res.ok || !Array.isArray(data?.questions) || data.questions.length === 0) {
          throw new Error(data?.error || "Could not generate a quiz right now.");
        }

        const qs = data.questions as QuizQuestion[];
        const duration = Math.max(120, qs.length * 36);
        setCustomTopic("");
        launchSession(`${cleanTopic} (${customDifficulty})`, qs, duration);
      } catch (err) {
        setGenError(
          err instanceof Error ? err.message : "Failed to generate topic quiz."
        );
      } finally {
        setGeneratingTopic(null);
      }
    },
    [customCount, customDifficulty, launchSession]
  );

  const currentQuestion = questions[currentIdx];
  const currentChoice = currentQuestion ? answers[currentQuestion.id] : undefined;
  const isAnswered = currentChoice !== undefined;

  const selectOption = useCallback(
    (optionIdx: number) => {
      if (!currentQuestion || answers[currentQuestion.id] !== undefined) return;
      setAnswers((prev) => ({ ...prev, [currentQuestion.id]: optionIdx }));
    },
    [answers, currentQuestion]
  );

  const handleNext = useCallback(() => {
    if (!currentQuestion) return;
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((idx) => idx + 1);
    } else {
      finalizeQuiz(answers, totalDurationSec - secondsLeft);
    }
  }, [
    answers,
    currentIdx,
    currentQuestion,
    finalizeQuiz,
    questions.length,
    secondsLeft,
    totalDurationSec,
  ]);

  // Keyboard shortcuts (1-4 to pick option, Enter to advance)
  useEffect(() => {
    if (phase !== "active") return;
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (!isAnswered && ["1", "2", "3", "4"].includes(e.key)) {
        selectOption(Number(e.key) - 1);
      } else if (isAnswered && e.key === "Enter") {
        e.preventDefault();
        handleNext();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleNext, isAnswered, phase, selectOption]);

  const resultStats = useMemo(() => {
    let correct = 0;
    const missed: QuizQuestion[] = [];
    for (const q of questions) {
      if (answers[q.id] === q.correctIndex) {
        correct += 1;
      } else {
        missed.push(q);
      }
    }
    const accuracy =
      questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0;
    return { correct, total: questions.length, accuracy, missed };
  }, [answers, questions]);

  const isGenerating = generatingTopic !== null;

  // ==================== LOBBY VIEW ====================
  if (phase === "lobby") {
    return (
      <div className="space-y-6">
        {/* ON-DEMAND TOPIC QUIZ LAUNCHER */}
        <section className="rounded-3xl bg-white dark:bg-[#111A2E] border border-[#BFDBFE] dark:border-slate-700 p-6 sm:p-7 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Instant Any-Topic Quiz</span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white">
                Click a topic or type anything you want to drill
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Generates a fresh timed quiz on demand. Missed questions are cached locally in your Weak-Spot Queue.
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void generateTopicQuiz(customTopic);
            }}
            className="space-y-3"
          >
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                disabled={isGenerating}
                placeholder="Type any topic (e.g., React Hooks, SQL Indexing, Discrete Math, Docker, ESP32)..."
                className="flex-1 px-4 py-3 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8]"
              />
              <button
                type="submit"
                disabled={isGenerating}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs font-bold bg-[#1D4ED8] hover:bg-[#0F172A] disabled:opacity-60 text-white transition-colors cursor-pointer shrink-0"
              >
                {isGenerating ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Zap className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {isGenerating ? `Building ${generatingTopic}...` : "Generate & Start"}
                </span>
              </button>
            </div>

            {/* Difficulty + Length Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Level:
                </span>
                {(["Core", "Interview", "Tricky"] as QuizDifficulty[]).map(
                  (lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      disabled={isGenerating}
                      onClick={() => setCustomDifficulty(lvl)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                        customDifficulty === lvl
                          ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                          : "bg-[#F8FAFF] dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-[#DBEAFE] dark:border-slate-700 hover:border-[#3B82F6]"
                      }`}
                    >
                      {lvl}
                    </button>
                  )
                )}

                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 ml-2">
                  Length:
                </span>
                {([5, 8] as const).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => setCustomCount(cnt)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                      customCount === cnt
                        ? "bg-[#0F172A] dark:bg-slate-700 text-white border-[#0F172A] dark:border-slate-600"
                        : "bg-[#F8FAFF] dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-[#DBEAFE] dark:border-slate-700 hover:border-[#3B82F6]"
                    }`}
                  >
                    {cnt} Qs ({cnt === 5 ? "3m" : "5m"})
                  </button>
                ))}
              </div>

              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                Opt-in AI: sends only your topic &amp; level
              </span>
            </div>
          </form>

          {genError && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{genError}</span>
            </div>
          )}

          {/* 1-Click Chips: User's Active Prep Sheets */}
          {prepTracks.length > 0 && (
            <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                Quiz Your Active Prep Sheets (1-Click)
              </p>
              <div className="flex flex-wrap gap-2">
                {prepTracks.slice(0, 6).map((track) => (
                  <button
                    key={track.id}
                    type="button"
                    disabled={isGenerating}
                    onClick={() =>
                      void generateTopicQuiz(
                        track.name,
                        track.items.map((i) => i.title)
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-200/80 dark:border-amber-900/60 transition cursor-pointer disabled:opacity-50"
                  >
                    <Play className="w-3 h-3" aria-hidden="true" />
                    <span>{track.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 1-Click Chips: Popular Topics */}
          <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Or Tap Any Topic to Start Immediately
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_TOPIC_CHIPS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  disabled={isGenerating}
                  onClick={() => void generateTopicQuiz(topic)}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[#F8FAFF] dark:bg-slate-900 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-200 border border-[#DBEAFE] dark:border-slate-700 hover:border-[#1D4ED8] transition cursor-pointer disabled:opacity-50"
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Compact Stats Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Questions Mastered
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#0F172A] dark:text-white">
              {store.masteredQuestionIds.length}
            </p>
            <p className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
              Built-in + custom topics
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Weak Spots
            </p>
            <p
              className={`mt-1 text-2xl font-extrabold ${
                activeWeakQuestions.length > 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {activeWeakQuestions.length}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {activeWeakQuestions.length > 0
                ? "Cached for offline re-test"
                : "Clean slate"}
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Daily Streak
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#0F172A] dark:text-white inline-flex items-center gap-1.5">
              <Flame className="w-5 h-5 text-orange-500" aria-hidden="true" />
              {store.streakDays}d
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Saved locally
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Drills Logged
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#0F172A] dark:text-white">
              {store.history.length}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Zero login required
            </p>
          </div>
        </div>

        {/* Instant Offline Drills + Weak-Spot Queue */}
        <div className="space-y-3">
          <h3 className="text-xs font-mono uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
            Instant Offline Drills &amp; Weak-Spot Queue
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {QUIZ_MODES.map((mode) => {
              const isWeakMode = mode.id === "weak-spots";
              const weakDisabled = isWeakMode && activeWeakQuestions.length === 0;
              const actualCount = isWeakMode
                ? activeWeakQuestions.length
                : mode.count;

              return (
                <div
                  key={mode.id}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all ${
                    isWeakMode && activeWeakQuestions.length > 0
                      ? "bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60"
                      : "bg-white dark:bg-[#111A2E] border-[#DBEAFE] dark:border-slate-800"
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                        {mode.label}
                      </h3>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-900/60">
                        <Timer className="w-3 h-3" aria-hidden="true" />
                        {isWeakMode
                          ? `${actualCount} Qs`
                          : `${actualCount} Qs · ${Math.round(mode.durationSec / 60)}m`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {mode.desc}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={weakDisabled || isGenerating}
                    onClick={() => startBuiltInQuiz(mode.id)}
                    className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                      weakDisabled || isGenerating
                        ? "bg-slate-100 dark:bg-slate-800/70 text-slate-400 cursor-not-allowed"
                        : isWeakMode
                          ? "bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                          : "bg-[#0F172A] hover:bg-[#1D4ED8] dark:bg-slate-800 dark:hover:bg-[#2563EB] text-white cursor-pointer"
                    }`}
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {weakDisabled
                        ? "No weak spots to review yet"
                        : `Start ${mode.label}`}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent History */}
        {store.history.length > 0 && (
          <div className="rounded-2xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
                Recent Timed Drills
              </h3>
              <button
                type="button"
                onClick={() => persistStore(DEFAULT_QUIZ_STATE)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Reset Quiz Stats
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {store.history.slice(0, 5).map((h) => (
                <div
                  key={h.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0F172A] dark:text-white truncate">
                      {h.modeLabel}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {formatClock(h.durationSec)} elapsed
                    </p>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-1 rounded-full font-bold ${
                      h.accuracy >= 80
                        ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                        : h.accuracy >= 50
                          ? "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
                          : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
                    }`}
                  >
                    {h.score}/{h.total} ({h.accuracy}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== ACTIVE QUIZ VIEW ====================
  if (phase === "active" && currentQuestion) {
    const progressPct = Math.round(((currentIdx + 1) / questions.length) * 100);
    const lowTime = secondsLeft <= 60;

    return (
      <div className="rounded-3xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300">
              {currentQuestion.topic}
            </span>
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {currentQuestion.difficulty}
            </span>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              Q {currentIdx + 1} / {questions.length}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold ${
                lowTime
                  ? "bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 animate-pulse"
                  : "bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-[#93C5FD]"
              }`}
            >
              <Timer className="w-3.5 h-3.5" aria-hidden="true" />
              {formatClock(secondsLeft)}
            </span>

            <button
              type="button"
              onClick={() => setPhase("lobby")}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            >
              Exit
            </button>
          </div>
        </div>

        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#1D4ED8] dark:bg-[#60A5FA] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <h3 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white leading-snug">
          {currentQuestion.prompt}
        </h3>

        <div className="space-y-2.5">
          {currentQuestion.options.map((opt, idx) => {
            const isCorrect = idx === currentQuestion.correctIndex;
            const isSelected = idx === currentChoice;

            let styleClass =
              "bg-[#F8FAFF] dark:bg-slate-900/70 border-[#DBEAFE] dark:border-slate-700 hover:border-[#1D4ED8] text-[#0F172A] dark:text-white cursor-pointer";
            if (isAnswered) {
              if (isCorrect) {
                styleClass =
                  "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-emerald-200";
              } else if (isSelected && !isCorrect) {
                styleClass =
                  "bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-900 dark:text-rose-200";
              } else {
                styleClass =
                  "bg-slate-50/60 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500";
              }
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={isAnswered}
                onClick={() => selectOption(idx)}
                className={`w-full text-left rounded-2xl border p-4 flex items-start justify-between gap-3 transition-all ${styleClass}`}
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 h-6 w-6 rounded-lg bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="text-sm font-medium leading-relaxed">{opt}</span>
                </div>
                {isAnswered && isCorrect && (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                )}
                {isAnswered && isSelected && !isCorrect && (
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                )}
              </button>
            );
          })}
        </div>

        {isAnswered ? (
          <div className="rounded-2xl bg-[#F8FAFF] dark:bg-slate-900/80 border border-[#BFDBFE] dark:border-slate-700 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold">
              {currentChoice === currentQuestion.correctIndex ? (
                <span className="text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Correct — marked mastered
                </span>
              ) : (
                <span className="text-rose-700 dark:text-rose-300 inline-flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4" /> Missed — cached in Weak-Spot Queue
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {currentQuestion.explanation}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#1D4ED8] hover:bg-[#0F172A] text-white transition-colors cursor-pointer"
              >
                <span>
                  {currentIdx + 1 < questions.length
                    ? "Next Question"
                    : "Finish & Grade"}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            Tip: Press keys{" "}
            <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">
              1
            </kbd>
            –
            <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">
              4
            </kbd>{" "}
            to answer and{" "}
            <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">
              Enter
            </kbd>{" "}
            to advance.
          </p>
        )}
      </div>
    );
  }

  // ==================== RESULT VIEW ====================
  return (
    <div className="rounded-3xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
            <Trophy className="w-4 h-4" aria-hidden="true" />
            <span>{activeModeLabel} Complete</span>
          </div>
          <h3 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] dark:text-white">
            {resultStats.correct} / {resultStats.total} Correct (
            {resultStats.accuracy}%)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Completed in {formatClock(lastDurationSec)} &bull;{" "}
            {activeWeakQuestions.length} weak spot
            {activeWeakQuestions.length === 1 ? "" : "s"} queued locally
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeWeakQuestions.length > 0 && (
            <button
              type="button"
              onClick={() => startBuiltInQuiz("weak-spots")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
            >
              <Target className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Drill {activeWeakQuestions.length} Weak Spots</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setPhase("lobby")}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#EFF6FF] dark:bg-slate-800 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 text-[#1D4ED8] dark:text-[#93C5FD] cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Pick Another Topic</span>
          </button>
        </div>
      </div>

      {resultStats.missed.length > 0 ? (
        <div className="space-y-3">
          <h4 className="text-sm font-bold text-[#0F172A] dark:text-white">
            Review Missed Questions ({resultStats.missed.length})
          </h4>
          {resultStats.missed.map((q) => (
            <div
              key={q.id}
              className="rounded-2xl bg-rose-50/40 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-900/50 p-4 space-y-1.5"
            >
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300">
                  {q.topic}
                </span>
              </div>
              <p className="text-sm font-bold text-[#0F172A] dark:text-white">
                {q.prompt}
              </p>
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                Answer: {q.options[q.correctIndex]}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {q.explanation}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 p-5 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
          Perfect sweep—zero missed questions in this drill.
        </div>
      )}
    </div>
  );
}
