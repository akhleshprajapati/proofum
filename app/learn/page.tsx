"use client";

import { safeStorage } from "@/lib/safe-storage";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Timer,
  HelpCircle,
  CheckCircle2,
  Circle,
  Plus,
  Sparkles,
  Trash2,
  Eye,
  EyeOff,
  RotateCcw,
  Loader2,
  Clock,
  Terminal,
  ArrowRight,
  AlertTriangle,
} from "lucide-react";
import { PREP_TRACKS, type PrepTrack } from "@/lib/prep-sheets";

type LearnTab = "tips" | "sheets" | "quiz";
type CreatorMode = "ai" | "manual";

const PROGRESS_KEY = "proofum_prep_progress";
const CUSTOM_TRACKS_KEY = "proofum_custom_prep_tracks";
const HIDDEN_TRACKS_KEY = "proofum_hidden_prep_tracks";

export default function PrepAndQuizPage() {
  const [activeTab, setActiveTab] = useState<LearnTab>("tips");
  const [progress, setProgress] = useState<Record<string, boolean>>({});
  const [customTracks, setCustomTracks] = useState<PrepTrack[]>([]);
  const [hiddenTrackIds, setHiddenTrackIds] = useState<string[]>([]);

  // Custom Prep Sheet Creator
  const [showCreator, setShowCreator] = useState(false);
  const [creatorMode, setCreatorMode] = useState<CreatorMode>("ai");
  const [aiTopic, setAiTopic] = useState("");
  const [aiLevel, setAiLevel] = useState("Intermediate");
  const [generatingSheet, setGeneratingSheet] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualSubtitle, setManualSubtitle] = useState("");
  const [manualLines, setManualLines] = useState("");
  const [sheetError, setSheetError] = useState("");

  useEffect(() => {
    try {
      const p = safeStorage.getItem(PROGRESS_KEY);
      if (p) setProgress(JSON.parse(p));
      const c = safeStorage.getItem(CUSTOM_TRACKS_KEY);
      if (c) setCustomTracks(JSON.parse(c));
      const h = safeStorage.getItem(HIDDEN_TRACKS_KEY);
      if (h) setHiddenTrackIds(JSON.parse(h));
    } catch {
      // Ignore malformed localStorage
    }
  }, []);

  const sprintTrack = useMemo(
    () => PREP_TRACKS.find((t) => t.id === "hack-sprint") || PREP_TRACKS[PREP_TRACKS.length - 1],
    []
  );

  const studyStarterTracks = useMemo(
    () => PREP_TRACKS.filter((t) => t.id !== "hack-sprint"),
    []
  );

  const visibleStudyTracks = useMemo(() => {
    const starters = studyStarterTracks.filter((t) => !hiddenTrackIds.includes(t.id));
    return [...customTracks, ...starters];
  }, [customTracks, studyStarterTracks, hiddenTrackIds]);

  function toggleItem(itemId: string) {
    const next = { ...progress, [itemId]: !progress[itemId] };
    setProgress(next);
    safeStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
  }

  function resetTrackProgress(track: PrepTrack) {
    const next = { ...progress };
    track.items.forEach((item) => {
      delete next[item.id];
    });
    setProgress(next);
    safeStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
  }

  function toggleHiddenTrack(trackId: string) {
    const next = hiddenTrackIds.includes(trackId)
      ? hiddenTrackIds.filter((id) => id !== trackId)
      : [...hiddenTrackIds, trackId];
    setHiddenTrackIds(next);
    safeStorage.setItem(HIDDEN_TRACKS_KEY, JSON.stringify(next));
  }

  function deleteCustomTrack(trackId: string) {
    const next = customTracks.filter((t) => t.id !== trackId);
    setCustomTracks(next);
    safeStorage.setItem(CUSTOM_TRACKS_KEY, JSON.stringify(next));
  }

  async function handleGenerateAiSheet(e: React.FormEvent) {
    e.preventDefault();
    setSheetError("");
    if (aiTopic.trim().length < 2) {
      setSheetError("Enter a topic (for example: System Design, Embedded C, or React Hooks).");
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
      if (!res.ok || !data?.track) {
        throw new Error(data?.error || "Could not generate prep sheet right now.");
      }

      const next = [data.track as PrepTrack, ...customTracks];
      setCustomTracks(next);
      safeStorage.setItem(CUSTOM_TRACKS_KEY, JSON.stringify(next));
      setAiTopic("");
      setShowCreator(false);
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : "Failed to generate prep sheet.");
    } finally {
      setGeneratingSheet(false);
    }
  }

  function handleCreateManualSheet(e: React.FormEvent) {
    e.preventDefault();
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

    const id = `custom-${Date.now()}`;
    const newTrack: PrepTrack = {
      id,
      name: title,
      subtitle: manualSubtitle.trim() || "Custom personal prep checklist.",
      items: lines.slice(0, 20).map((line, idx) => ({
        id: `${id}-${idx + 1}`,
        title: line,
        tag: "Custom",
        hint: "Personal study item saved in your browser.",
      })),
    };

    const next = [newTrack, ...customTracks];
    setCustomTracks(next);
    safeStorage.setItem(CUSTOM_TRACKS_KEY, JSON.stringify(next));
    setManualTitle("");
    setManualSubtitle("");
    setManualLines("");
    setShowCreator(false);
  }

  const sprintDoneCount = sprintTrack.items.filter((i) => progress[i.id]).length;
  const sprintPct = Math.round((sprintDoneCount / sprintTrack.items.length) * 100);

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      {/* Page Header */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400 font-semibold">
              Prep &amp; Quiz Hub
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
              Hackathon Playbooks, Study Sheets &amp; Quizzes
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
              Follow a proven 24-hour hackathon timeline, track high-ROI DSA &amp; Core CS prep sheets, or build custom checklists saved locally in your browser.
            </p>
          </div>
        </div>

        {/* Compact 3-Step Guide */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          {[
            { step: "1", text: "Open 24-Hr Tips before a hackathon to follow an hour-by-hour shipping plan." },
            { step: "2", text: "Use Prep Sheets to tick off DSA/Core CS topics or generate a custom sheet." },
            { step: "3", text: "Test your recall with timed skill quizzes (launching soon)." },
          ].map((g) => (
            <div
              key={g.step}
              className="flex items-start gap-2.5 rounded-xl bg-white/90 dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 px-3.5 py-2.5"
            >
              <span className="h-5 w-5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                {g.step}
              </span>
              <p className="text-slate-600 dark:text-slate-300 leading-snug">{g.text}</p>
            </div>
          ))}
        </div>

        {/* 3 Sub-Tabs */}
        <div className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab("tips")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeTab === "tips"
                ? "bg-amber-500 text-white shadow-xs"
                : "text-slate-600 dark:text-slate-300 hover:bg-[#EFF6FF] dark:hover:bg-slate-800"
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            24-Hr Tips
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("sheets")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeTab === "sheets"
                ? "bg-[#1D4ED8] text-white shadow-xs"
                : "text-slate-600 dark:text-slate-300 hover:bg-[#EFF6FF] dark:hover:bg-slate-800"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Prep Sheets
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("quiz")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeTab === "quiz"
                ? "bg-[#0F172A] dark:bg-violet-600 text-white shadow-xs"
                : "text-slate-600 dark:text-slate-300 hover:bg-[#EFF6FF] dark:hover:bg-slate-800"
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            Quiz
            <span className="ml-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-violet-100 dark:bg-violet-950/70 text-violet-700 dark:text-violet-300">
              Soon
            </span>
          </button>
        </div>
      </section>

      {/* ==================== TAB 1: 24-HR TIPS ==================== */}
      {activeTab === "tips" && (
        <section className="rounded-3xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-6 sm:p-7 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DBEAFE] dark:border-slate-800 pb-5">
            <div className="space-y-1">
              <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white">
                {sprintTrack.name}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                {sprintTrack.subtitle}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right">
                <p className="text-xs font-bold text-[#0F172A] dark:text-white">
                  {sprintDoneCount}/{sprintTrack.items.length} done ({sprintPct}%)
                </p>
                <div className="w-28 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden mt-1">
                  <div
                    className="h-full bg-amber-500 transition-all duration-300"
                    style={{ width: `${sprintPct}%` }}
                  />
                </div>
              </div>
              {sprintDoneCount > 0 && (
                <button
                  type="button"
                  onClick={() => resetTrackProgress(sprintTrack)}
                  title="Reset 24-hr checklist"
                  className="p-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 text-slate-500 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            {sprintTrack.items.map((item) => {
              const checked = Boolean(progress[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  className={`w-full text-left flex items-start gap-3 p-4 rounded-2xl border transition cursor-pointer ${
                    checked
                      ? "bg-emerald-50/60 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-900/50"
                      : "bg-[#F8FAFF] dark:bg-slate-900/70 border-[#DBEAFE] dark:border-slate-800 hover:border-amber-400"
                  }`}
                >
                  {checked ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          checked
                            ? "line-through text-slate-500 dark:text-slate-400"
                            : "text-[#0F172A] dark:text-white"
                        }`}
                      >
                        {item.title}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                        {item.tag}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.hint}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F8FAFF] dark:bg-slate-900/80 border border-[#DBEAFE] dark:border-slate-800 p-4">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Ready to practice Hour 23–24 judge questions on your own project?
            </p>
            <Link
              href="/prep"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#1D4ED8] hover:bg-[#0F172A] text-white transition"
            >
              <Terminal className="w-3.5 h-3.5" />
              Open Repo Studio
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>
      )}

      {/* ==================== TAB 2: PREP SHEETS ==================== */}
      {activeTab === "sheets" && (
        <div className="space-y-5">
          {/* Controls Bar */}
          <section className="rounded-3xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
                Starter Sheets:
              </span>
              {studyStarterTracks.map((track) => {
                const hidden = hiddenTrackIds.includes(track.id);
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => toggleHiddenTrack(track.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      hidden
                        ? "bg-slate-100 dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-800"
                        : "bg-[#EFF6FF] dark:bg-[#1D4ED8]/20 text-[#1D4ED8] dark:text-[#93C5FD] border-[#BFDBFE] dark:border-blue-900/60"
                    }`}
                  >
                    {hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {track.id === "dsa-core" ? "DSA Core Patterns" : "Core CS & Linux"}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowCreator((v) => !v);
                setSheetError("");
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#1D4ED8] hover:bg-[#0F172A] text-white transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {showCreator ? "Close Creator" : "New Custom Sheet"}
            </button>
          </section>

          {/* Creator Panel */}
          {showCreator && (
            <section className="rounded-3xl bg-white dark:bg-[#111A2E] border border-[#BFDBFE] dark:border-slate-700 p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-[#0F172A] dark:text-white">
                  Create a Prep Sheet
                </h2>
                <div className="inline-flex p-1 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setCreatorMode("ai")}
                    className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                      creatorMode === "ai"
                        ? "bg-[#1D4ED8] text-white"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    AI Topic Sheet
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreatorMode("manual")}
                    className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                      creatorMode === "manual"
                        ? "bg-[#0F172A] dark:bg-slate-700 text-white"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    Manual Checklist
                  </button>
                </div>
              </div>

              {sheetError && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{sheetError}</span>
                </div>
              )}

              {creatorMode === "ai" ? (
                <form onSubmit={handleGenerateAiSheet} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={aiTopic}
                      onChange={(e) => setAiTopic(e.target.value)}
                      placeholder="Topic (e.g., DBMS Viva, Next.js, Embedded ESP32)"
                      className="sm:col-span-2 px-4 py-2.5 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-sm text-[#0F172A] dark:text-white"
                    />
                    <select
                      value={aiLevel}
                      onChange={(e) => setAiLevel(e.target.value)}
                      className="px-4 py-2.5 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-sm text-[#0F172A] dark:text-white"
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                    </select>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Opt-in AI notice: sends only your topic &amp; level to NVIDIA NIM; saved locally.
                    </p>
                    <button
                      type="submit"
                      disabled={generatingSheet}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#1D4ED8] hover:bg-[#0F172A] disabled:opacity-60 text-white transition cursor-pointer"
                    >
                      {generatingSheet ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {generatingSheet ? "Generating..." : "Generate Prep Sheet"}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleCreateManualSheet} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={manualTitle}
                      onChange={(e) => setManualTitle(e.target.value)}
                      placeholder="Sheet title (e.g., Robotics Viva Checklist)"
                      className="px-4 py-2.5 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-sm text-[#0F172A] dark:text-white"
                    />
                    <input
                      type="text"
                      value={manualSubtitle}
                      onChange={(e) => setManualSubtitle(e.target.value)}
                      placeholder="Short description (optional)"
                      className="px-4 py-2.5 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-sm text-[#0F172A] dark:text-white"
                    />
                  </div>
                  <textarea
                    rows={4}
                    value={manualLines}
                    onChange={(e) => setManualLines(e.target.value)}
                    placeholder="Paste one checklist item per line..."
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-sm text-[#0F172A] dark:text-white"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#0F172A] dark:bg-[#1D4ED8] hover:opacity-90 text-white transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Save Manual Sheet
                  </button>
                </form>
              )}
            </section>
          )}

          {/* Visible Study Sheets */}
          {visibleStudyTracks.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-[#0F172A] dark:text-white">
                No prep sheets are visible right now.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Toggle a starter sheet above or create your own custom checklist.
              </p>
            </div>
          ) : (
            visibleStudyTracks.map((track) => {
              const isCustom = customTracks.some((c) => c.id === track.id);
              const done = track.items.filter((i) => progress[i.id]).length;
              const pct = track.items.length
                ? Math.round((done / track.items.length) * 100)
                : 0;

              return (
                <section
                  key={track.id}
                  className="rounded-3xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-6 shadow-xs space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DBEAFE] dark:border-slate-800 pb-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h2 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-white">
                          {track.name}
                        </h2>
                        {isCustom && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#EFF6FF] dark:bg-blue-950/60 text-[#1D4ED8] dark:text-[#93C5FD]">
                            Custom
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {track.subtitle}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <p className="text-xs font-bold text-[#0F172A] dark:text-white">
                          {done}/{track.items.length} ({pct}%)
                        </p>
                        <div className="w-24 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden mt-1">
                          <div
                            className="h-full bg-[#1D4ED8] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      {done > 0 && (
                        <button
                          type="button"
                          onClick={() => resetTrackProgress(track)}
                          title="Reset progress"
                          className="p-2 rounded-xl border border-[#DBEAFE] dark:border-slate-700 text-slate-500 hover:text-[#0F172A] dark:hover:text-white transition cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {isCustom && (
                        <button
                          type="button"
                          onClick={() => deleteCustomTrack(track.id)}
                          title="Delete custom sheet"
                          className="p-2 rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {track.items.map((item) => {
                      const checked = Boolean(progress[item.id]);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleItem(item.id)}
                          className={`text-left flex items-start gap-3 p-3.5 rounded-2xl border transition cursor-pointer ${
                            checked
                              ? "bg-emerald-50/60 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-900/50"
                              : "bg-[#F8FAFF] dark:bg-slate-900/70 border-[#DBEAFE] dark:border-slate-800 hover:border-[#3B82F6]"
                          }`}
                        >
                          {checked ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`text-xs sm:text-sm font-semibold ${
                                  checked
                                    ? "line-through text-slate-500 dark:text-slate-400"
                                    : "text-[#0F172A] dark:text-white"
                                }`}
                              >
                                {item.title}
                              </span>
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-[#93C5FD]">
                                {item.tag}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                              {item.hint}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </div>
      )}

      {/* ==================== TAB 3: QUIZ (COMING SOON) ==================== */}
      {activeTab === "quiz" && (
        <section className="rounded-3xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-8 sm:p-10 shadow-xs space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-50 dark:bg-violet-950/50 border border-violet-200 dark:border-violet-900/60 text-violet-700 dark:text-violet-300 text-xs font-semibold">
            <Clock className="w-3.5 h-3.5" />
            Coming Soon
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-[#0F172A] dark:text-white">
              Interactive Technical Quizzes
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              Timed MCQ and concept-check quizzes for DSA patterns, OS, DBMS, Computer Networks, and hackathon pitching—scored instantly in your browser so you know what to revise next.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            {[
              { title: "5-Min Topic Drills", desc: "Fast multiple-choice sets tied directly to each Prep Sheet topic." },
              { title: "Instant Explanations", desc: "Clear breakdowns of why the right option works and where common traps sit." },
              { title: "Weak-Spot Tracker", desc: "Local score history highlighting which concepts need another pass." },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl bg-[#F8FAFF] dark:bg-slate-900/70 border border-[#DBEAFE] dark:border-slate-800 p-4 space-y-1.5"
              >
                <p className="text-sm font-bold text-[#0F172A] dark:text-white">{item.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setActiveTab("sheets")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#1D4ED8] hover:bg-[#0F172A] text-white transition cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Study Prep Sheets Meanwhile
            </button>
            <Link
              href="/prep"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#EFF6FF] dark:bg-slate-800 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 text-[#1D4ED8] dark:text-[#93C5FD] border border-[#BFDBFE] dark:border-slate-700 transition"
            >
              Practice Repo Defense
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
