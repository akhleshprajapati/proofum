"use client";

import { safeStorage } from "@/lib/safe-storage";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  GraduationCap,
  Calculator,
  Calendar,
  Gift,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  CheckSquare,
  Square,
  Sparkles,
  BookOpen,
} from "lucide-react";
import {
  type AttendanceSubject,
  type GpaCourse,
  type CampusExam,
  GRADE_SCALE,
  STUDENT_PERKS,
  calculateAttendanceStats,
} from "@/lib/campus-helpers";

interface TrackedHackInfo {
  id: string;
  title: string;
  deadline: string;
}

const DEFAULT_SUBJECTS: AttendanceSubject[] = [];

const DEFAULT_COURSES: GpaCourse[] = [
  { id: "c-1", name: "Core Subject 1", credits: 4, gradePoint: 9 },
  { id: "c-2", name: "Core Subject 2", credits: 4, gradePoint: 8 },
  { id: "c-3", name: "Lab / Seminar", credits: 2, gradePoint: 10 },
];

export default function CampusSurvivalPage() {
  const [activeTab, setActiveTab] = useState<"attendance" | "gpa" | "exams" | "perks">("attendance");

  // 1. Attendance state
  const [subjects, setSubjects] = useState<AttendanceSubject[]>([]);
  const [subName, setSubName] = useState("");
  const [subAttended, setSubAttended] = useState("0");
  const [subTotal, setSubTotal] = useState("0");
  const [subTarget, setSubTarget] = useState("75");

  // 2. SGPA / CGPA state
  const [courses, setCourses] = useState<GpaCourse[]>([]);
  const [prevCgpa, setPrevCgpa] = useState("");
  const [prevCredits, setPrevCredits] = useState("");

  // 3. Exams & Hackathon Collisions
  const [exams, setExams] = useState<CampusExam[]>([]);
  const [examTitle, setExamTitle] = useState("");
  const [examDate, setExamDate] = useState("");
  const [examType, setExamType] = useState<CampusExam["type"]>("Midterm");
  const [trackedHacks, setTrackedHacks] = useState<TrackedHackInfo[]>([]);

  // 4. Student Perks Vault
  const [claimedPerks, setClaimedPerks] = useState<Record<string, boolean>>({});
  const [perkFilter, setPerkFilter] = useState<string>("All");

  useEffect(() => {
    async function loadCampusData() {
      try {
        const sRaw = safeStorage.getItem("proofum_campus_attendance");
        setSubjects(sRaw ? JSON.parse(sRaw) : DEFAULT_SUBJECTS);

        const gRaw = safeStorage.getItem("proofum_campus_gpa");
        if (gRaw) {
          const parsed = JSON.parse(gRaw);
          setCourses(Array.isArray(parsed.courses) ? parsed.courses : DEFAULT_COURSES);
          setPrevCgpa(parsed.prevCgpa || "");
          setPrevCredits(parsed.prevCredits || "");
        } else {
          setCourses(DEFAULT_COURSES);
        }

        const eRaw = safeStorage.getItem("proofum_campus_exams");
        if (eRaw) setExams(JSON.parse(eRaw));

        const pRaw = safeStorage.getItem("proofum_campus_perks");
        if (pRaw) setClaimedPerks(JSON.parse(pRaw));

        // Load tracked hackathons for collision detection
        const savedHackMapRaw = safeStorage.getItem("proofum_saved_hackathons");
        if (savedHackMapRaw) {
          const map: Record<string, string> = JSON.parse(savedHackMapRaw);
          const customRaw = safeStorage.getItem("proofum_custom_hackathons");
          const customList: TrackedHackInfo[] = customRaw ? JSON.parse(customRaw) : [];
          const res = await fetch("/hackathons.json");
          const liveList: TrackedHackInfo[] = res.ok ? await res.json() : [];
          const combined = [...customList, ...liveList];
          setTrackedHacks(combined.filter((h) => Boolean(map[h.id])));
        }
      } catch (err) {
        console.error("Failed to load campus data:", err);
      }
    }
    loadCampusData();
  }, []);

  function saveSubjects(next: AttendanceSubject[]) {
    setSubjects(next);
    safeStorage.setItem("proofum_campus_attendance", JSON.stringify(next));
  }

  function handleAddSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!subName.trim()) return;
    const total = Math.max(0, parseInt(subTotal, 10) || 0);
    const attended = Math.max(0, Math.min(total, parseInt(subAttended, 10) || 0));
    const target = Math.max(50, Math.min(100, parseInt(subTarget, 10) || 75));

    saveSubjects([
      ...subjects,
      { id: `sub-${Date.now()}`, name: subName.trim(), attended, total, target },
    ]);
    setSubName("");
  }

  function markClass(id: string, attendedDelta: number, totalDelta: number) {
    saveSubjects(
      subjects.map((s) => {
        if (s.id !== id) return s;
        const nextTotal = Math.max(0, s.total + totalDelta);
        const nextAttended = Math.max(0, Math.min(nextTotal, s.attended + attendedDelta));
        return { ...s, attended: nextAttended, total: nextTotal };
      })
    );
  }

  function removeSubject(id: string) {
    saveSubjects(subjects.filter((s) => s.id !== id));
  }

  function saveGpaState(nextCourses: GpaCourse[], nextPrevCgpa = prevCgpa, nextPrevCredits = prevCredits) {
    setCourses(nextCourses);
    setPrevCgpa(nextPrevCgpa);
    setPrevCredits(nextPrevCredits);
    safeStorage.setItem(
      "proofum_campus_gpa",
      JSON.stringify({ courses: nextCourses, prevCgpa: nextPrevCgpa, prevCredits: nextPrevCredits })
    );
  }

  function addCourseRow() {
    saveGpaState([
      ...courses,
      { id: `c-${Date.now()}`, name: `Course ${courses.length + 1}`, credits: 3, gradePoint: 8 },
    ]);
  }

  function updateCourse(id: string, patch: Partial<GpaCourse>) {
    saveGpaState(courses.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }

  function removeCourse(id: string) {
    saveGpaState(courses.filter((c) => c.id !== id));
  }

  function handleAddExam(e: React.FormEvent) {
    e.preventDefault();
    if (!examTitle.trim() || !examDate) return;
    const next = [...exams, { id: `ex-${Date.now()}`, title: examTitle.trim(), date: examDate, type: examType }].sort(
      (a, b) => a.date.localeCompare(b.date)
    );
    setExams(next);
    safeStorage.setItem("proofum_campus_exams", JSON.stringify(next));
    setExamTitle("");
    setExamDate("");
  }

  function removeExam(id: string) {
    const next = exams.filter((e) => e.id !== id);
    setExams(next);
    safeStorage.setItem("proofum_campus_exams", JSON.stringify(next));
  }

  function togglePerkClaimed(id: string) {
    const next = { ...claimedPerks, [id]: !claimedPerks[id] };
    if (!next[id]) delete next[id];
    setClaimedPerks(next);
    safeStorage.setItem("proofum_campus_perks", JSON.stringify(next));
  }

  // Computed GPA
  const gpaSummary = useMemo(() => {
    const semCredits = courses.reduce((sum, c) => sum + Math.max(0, Number(c.credits) || 0), 0);
    const semPoints = courses.reduce(
      (sum, c) => sum + Math.max(0, Number(c.credits) || 0) * (Number(c.gradePoint) || 0),
      0
    );
    const sgpa = semCredits > 0 ? semPoints / semCredits : 0;

    const pCgpa = parseFloat(prevCgpa);
    const pCred = parseFloat(prevCredits);
    let projectedCgpa: number | null = null;
    if (!Number.isNaN(pCgpa) && !Number.isNaN(pCred) && pCred > 0 && semCredits > 0) {
      projectedCgpa = (pCgpa * pCred + semPoints) / (pCred + semCredits);
    }

    return {
      semCredits,
      sgpa: sgpa.toFixed(2),
      projectedCgpa: projectedCgpa !== null ? projectedCgpa.toFixed(2) : null,
    };
  }, [courses, prevCgpa, prevCredits]);

  // Computed Exam vs. Tracked Hackathon Collisions (within +/- 3 days)
  const collisions = useMemo(() => {
    const alerts: { exam: CampusExam; hack: TrackedHackInfo; gapDays: number }[] = [];
    for (const exam of exams) {
      const exTime = new Date(`${exam.date}T00:00:00`).getTime();
      if (Number.isNaN(exTime)) continue;
      for (const hack of trackedHacks) {
        const hkTime = new Date(`${hack.deadline}T00:00:00`).getTime();
        if (Number.isNaN(hkTime)) continue;
        const diffDays = Math.round(Math.abs(hkTime - exTime) / (1000 * 60 * 60 * 24));
        if (diffDays <= 3) {
          alerts.push({ exam, hack, gapDays: diffDays });
        }
      }
    }
    return alerts;
  }, [exams, trackedHacks]);

  return (
    <main className="max-w-6xl mx-auto px-4 py-10 animate-fade-up">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium mb-3">
            <GraduationCap className="w-3.5 h-3.5" />
            100% Local-First Semester Utilities
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Campus <span className="text-emerald-700">Survival Kit</span>
          </h1>
          <p className="text-slate-600 text-sm mt-1">
            Protect your attendance margin, forecast SGPA/CGPA, catch exam vs. deadline clashes, and claim free student dev tools.
          </p>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs max-w-3xl">
            {[
              { step: "1", text: "Add your subjects in Attendance to see how many classes you can safely miss." },
              { step: "2", text: "Enter credits and expected grades in SGPA/CGPA to forecast your semester score." },
              { step: "3", text: "Log exam dates to flag hackathon clashes, then browse free student dev perks." },
            ].map((g) => (
              <div
                key={g.step}
                className="flex items-start gap-2.5 rounded-xl bg-white/90 dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 px-3.5 py-2.5"
              >
                <span className="h-5 w-5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {g.step}
                </span>
                <p className="text-slate-600 dark:text-slate-300 leading-snug">{g.text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-white border border-[#DBEAFE]">
          {(
            [
              ["attendance", "Attendance", BookOpen],
              ["gpa", "SGPA / CGPA", Calculator],
              ["exams", `Exams${collisions.length ? ` (${collisions.length}!)` : ""}`, Calendar],
              ["perks", "Freebies Vault", Gift],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeTab === key
                  ? "bg-[#1D4ED8] text-white"
                  : "text-slate-600 hover:text-[#0F172A]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: ATTENDANCE SAFE-SKIP CALCULATOR */}
      {activeTab === "attendance" && (
        <section className="space-y-6">
          <form
            onSubmit={handleAddSubject}
            className="bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <label className="space-y-1 text-xs text-slate-600 lg:col-span-2">
              <span>Subject / Course Name</span>
              <input
                required
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="e.g., Discrete Structures or Probability"
                className="w-full rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] px-3.5 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
              />
            </label>
            <label className="space-y-1 text-xs text-slate-600">
              <span>Attended / Total</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  value={subAttended}
                  onChange={(e) => setSubAttended(e.target.value)}
                  className="w-full rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] px-3 py-2 text-xs text-[#0F172A]"
                />
                <span className="text-slate-500">/</span>
                <input
                  type="number"
                  min={0}
                  value={subTotal}
                  onChange={(e) => setSubTotal(e.target.value)}
                  className="w-full rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] px-3 py-2 text-xs text-[#0F172A]"
                />
              </div>
            </label>
            <label className="space-y-1 text-xs text-slate-600">
              <span>Target %</span>
              <input
                type="number"
                min={50}
                max={100}
                value={subTarget}
                onChange={(e) => setSubTarget(e.target.value)}
                className="w-full rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] px-3 py-2 text-xs text-[#0F172A]"
              />
            </label>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-bold bg-[#1D4ED8] hover:bg-[#0F172A] text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Subject
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {subjects.length === 0 && (
              <div className="md:col-span-2 rounded-2xl border border-dashed border-[#DBEAFE] bg-[#F8FAFF] p-8 text-center text-sm text-slate-600">
                No subjects tracked yet. Add your first subject above to calculate safe skips and recovery classes.
              </div>
            )}
            {subjects.map((sub) => {
              const stats = calculateAttendanceStats(sub.attended, sub.total, sub.target);
              return (
                <article
                  key={sub.id}
                  className={`rounded-2xl p-5 border space-y-4 ${
                    !stats.hasClasses || stats.isSafe
                      ? "bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border-[#DBEAFE]"
                      : "bg-red-50/80 border-red-200"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-[#0F172A]">{sub.name}</h2>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {sub.attended} / {sub.total} classes attended • Target: {sub.target}%
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-2xl font-black font-mono ${
                          !stats.hasClasses
                            ? "text-slate-600"
                            : stats.isSafe
                              ? "text-emerald-700"
                              : "text-red-700"
                        }`}
                      >
                        {stats.hasClasses ? `${stats.percent}%` : "—"}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${sub.name}`}
                        onClick={() => removeSubject(sub.id)}
                        className="text-slate-500 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-2 rounded-full bg-[#F8FAFF] overflow-hidden border border-[#DBEAFE]">
                    <div
                      className={`h-full transition-all ${
                        !stats.hasClasses
                          ? "bg-slate-200"
                          : stats.isSafe
                            ? "bg-emerald-600"
                            : "bg-red-500"
                      }`}
                      style={{ width: `${stats.hasClasses ? Math.min(100, stats.percent) : 0}%` }}
                    />
                  </div>

                  {/* Safe-skip or recovery callout */}
                  <div
                    className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 ${
                      !stats.hasClasses
                        ? "bg-slate-100 border border-[#BFDBFE] text-slate-700"
                        : stats.isSafe
                          ? "bg-emerald-50 border border-emerald-200 text-emerald-700"
                          : "bg-red-50 border border-red-200 text-red-800"
                    }`}
                  >
                    {!stats.hasClasses ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-slate-600" />
                        <span>
                          No classes logged yet. Tap <strong>+1 Present</strong> or <strong>+1 Missed</strong> once classes begin.
                        </span>
                      </>
                    ) : stats.isSafe ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          {stats.canSkip > 0
                            ? `Safe cushion: You can skip the next ${stats.canSkip} class${stats.canSkip > 1 ? "es" : ""} and stay at or above ${sub.target}%.`
                            : `Right on the edge (${sub.target}%). Attend the next class to build a skip buffer.`}
                        </span>
                      </>
                    ) : stats.mustAttend < 0 ? (
                      <>
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>
                          100% target cannot be recovered after a missed class. Lower your target or keep tracking attendance.
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>
                          Below {sub.target}%! Attend the next{" "}
                          <strong>{stats.mustAttend} consecutive</strong> class
                          {stats.mustAttend > 1 ? "es" : ""} to recover.
                        </span>
                      </>
                    )}
                  </div>

                  {/* Quick Log Buttons */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => markClass(sub.id, 1, 1)}
                      className="flex-1 py-2 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-pointer"
                    >
                      +1 Present
                    </button>
                    <button
                      type="button"
                      onClick={() => markClass(sub.id, 0, 1)}
                      className="flex-1 py-2 rounded-xl text-xs font-bold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 cursor-pointer"
                    >
                      +1 Missed
                    </button>
                    <button
                      type="button"
                      onClick={() => markClass(sub.id, -1, -1)}
                      className="px-3 py-2 rounded-xl text-xs bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 text-slate-700 cursor-pointer"
                      title="Undo 1 attended class"
                    >
                      -1
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 2: SGPA & CGPA PREDICTOR */}
      {activeTab === "gpa" && (
        <section className="space-y-6">
          {/* Live Score Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] rounded-2xl p-5">
              <p className="text-xs uppercase tracking-wider text-slate-600">Predicted SGPA</p>
              <p className="text-4xl font-black text-emerald-700 mt-1 font-mono">
                {gpaSummary.sgpa}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                Based on {gpaSummary.semCredits} semester credits (10-pt scale)
              </p>
            </div>

            <div className="bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] rounded-2xl p-5">
              <p className="text-xs uppercase tracking-wider text-slate-600">Projected Cumulative CGPA</p>
              <p className="text-4xl font-black text-[#1D4ED8] mt-1 font-mono">
                {gpaSummary.projectedCgpa ?? "—"}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                {gpaSummary.projectedCgpa
                  ? "Combined with previous semesters"
                  : "Enter previous CGPA & credits to project CGPA"}
              </p>
            </div>

            <div className="bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] rounded-2xl p-5 space-y-2">
              <p className="text-xs uppercase tracking-wider text-slate-600">Previous Record (Optional)</p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={10}
                  value={prevCgpa}
                  onChange={(e) => saveGpaState(courses, e.target.value, prevCredits)}
                  placeholder="Prev CGPA"
                  className="rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] px-3 py-2 text-xs text-[#0F172A]"
                />
                <input
                  type="number"
                  min={0}
                  value={prevCredits}
                  onChange={(e) => saveGpaState(courses, prevCgpa, e.target.value)}
                  placeholder="Prev Credits"
                  className="rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] px-3 py-2 text-xs text-[#0F172A]"
                />
              </div>
            </div>
          </div>

          {/* Course Rows */}
          <div className="bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#DBEAFE]">
              <h2 className="text-base font-bold text-[#0F172A]">Semester Courses</h2>
              <button
                type="button"
                onClick={addCourseRow}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#1D4ED8] hover:bg-[#0F172A] text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Course
              </button>
            </div>

            {courses.map((course) => (
              <div
                key={course.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center bg-[#F8FAFF] border border-[#DBEAFE] rounded-xl p-3"
              >
                <input
                  value={course.name}
                  onChange={(e) => updateCourse(course.id, { name: e.target.value })}
                  placeholder="Course name"
                  className="sm:col-span-5 rounded-lg bg-white border border-[#DBEAFE] px-3 py-2 text-xs text-[#0F172A]"
                />
                <label className="sm:col-span-3 flex items-center gap-2 text-xs text-slate-600">
                  <span>Credits:</span>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={course.credits}
                    onChange={(e) =>
                      updateCourse(course.id, { credits: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full rounded-lg bg-white border border-[#DBEAFE] px-2.5 py-2 text-xs text-[#0F172A]"
                  />
                </label>
                <select
                  value={course.gradePoint}
                  onChange={(e) =>
                    updateCourse(course.id, { gradePoint: parseFloat(e.target.value) })
                  }
                  className="sm:col-span-3 rounded-lg bg-white border border-[#DBEAFE] px-2.5 py-2 text-xs text-[#0F172A]"
                >
                  {GRADE_SCALE.map((g) => (
                    <option key={g.points} value={g.points}>
                      {g.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => removeCourse(course.id)}
                  className="sm:col-span-1 flex justify-end text-slate-500 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 3: EXAM & HACKATHON COLLISION DETECTOR */}
      {activeTab === "exams" && (
        <section className="space-y-6">
          {/* Collision Warnings */}
          {collisions.length > 0 ? (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-5 space-y-2.5">
              <h2 className="text-sm font-bold text-amber-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                {collisions.length} Deadline Collision Alert{collisions.length > 1 ? "s" : ""} Detected!
              </h2>
              <p className="text-[11px] text-amber-800/80">
                Compares logged exam dates against tracked hackathon submission deadlines (within &plusmn;3 days). Verify actual event dates on the official page.
              </p>
              {collisions.map((c, idx) => (
                <div
                  key={idx}
                  className="text-xs text-[#0F172A] bg-[#F8FAFF] border border-amber-200 rounded-xl p-3 flex flex-wrap justify-between gap-2"
                >
                  <span>
                    <strong>{c.exam.title}</strong> ({c.exam.date}) clashes with tracked hackathon{" "}
                    <strong className="text-emerald-700">{c.hack.title}</strong> (Deadline: {c.hack.deadline})
                  </span>
                  <span className="font-mono text-amber-700 font-bold">
                    {c.gapDays === 0 ? "SAME DAY" : `${c.gapDays} day(s) apart`}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-xs text-emerald-700 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                No deadline collisions detected between your {exams.length} logged exam(s) and {trackedHacks.length} tracked hackathon deadline(s).
              </span>
            </div>
          )}

          {/* Add Exam Form */}
          <form
            onSubmit={handleAddExam}
            className="bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <label className="space-y-1 text-xs text-slate-600 sm:col-span-2">
              <span>Exam / Quiz / Lab Viva Name</span>
              <input
                required
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                placeholder="e.g., Discrete Structures Midterm"
                className="w-full rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] px-3.5 py-2 text-xs text-[#0F172A]"
              />
            </label>
            <label className="space-y-1 text-xs text-slate-600">
              <span>Date &amp; Type</span>
              <div className="flex gap-1.5">
                <input
                  required
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="w-full rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] px-2.5 py-2 text-xs text-[#0F172A]"
                />
                <select
                  value={examType}
                  onChange={(e) => setExamType(e.target.value as CampusExam["type"])}
                  className="rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] px-2 py-2 text-xs text-[#0F172A]"
                >
                  <option value="Midterm">Midterm</option>
                  <option value="Endsem">Endsem</option>
                  <option value="Quiz">Quiz</option>
                  <option value="Lab">Lab</option>
                </select>
              </div>
            </label>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-bold bg-[#1D4ED8] hover:bg-[#0F172A] text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Log Exam
            </button>
          </form>

          {/* Exam List */}
          <div className="bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] rounded-2xl p-5 space-y-2.5">
            <div className="flex items-center justify-between pb-2 border-b border-[#DBEAFE]">
              <h2 className="text-base font-bold text-[#0F172A]">Upcoming Academic Dates</h2>
              <Link href="/radar" className="text-xs text-emerald-700 hover:underline">
                Manage Tracked Hackathons →
              </Link>
            </div>
            {exams.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No exams added yet. Log your midterm or quiz dates above to automatically check for exam vs. deadline clashes.
              </p>
            ) : (
              exams.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="px-2 py-0.5 rounded bg-[#DBEAFE] text-[#1D4ED8] font-semibold">
                      {ex.type}
                    </span>
                    <span className="font-semibold text-[#0F172A]">{ex.title}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-slate-600">{ex.date}</span>
                    <button
                      type="button"
                      onClick={() => removeExam(ex.id)}
                      className="text-slate-500 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* TAB 4: STUDENT FREEBIES & PERKS VAULT */}
      {activeTab === "perks" && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {["All", "Code & AI", "Cloud", "Design", "Productivity"].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setPerkFilter(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
                    perkFilter === cat
                      ? "bg-[#1D4ED8] text-white"
                      : "bg-white border border-[#DBEAFE] text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-600 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
              Claimed:{" "}
              <strong className="text-emerald-700">
                {Object.values(claimedPerks).filter(Boolean).length} / {STUDENT_PERKS.length}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {STUDENT_PERKS.filter((p) => perkFilter === "All" || p.category === perkFilter).map(
              (perk) => {
                const isClaimed = Boolean(claimedPerks[perk.id]);
                return (
                  <article
                    key={perk.id}
                    className={`rounded-2xl p-5 border flex flex-col justify-between gap-4 transition ${
                      isClaimed
                        ? "bg-emerald-50 border-emerald-200"
                        : "bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border-[#DBEAFE] hover:border-[#3B82F6]"
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]">
                            {perk.category}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 border border-slate-200 text-slate-600">
                            {perk.costModel}
                          </span>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700">
                          {perk.value}
                        </span>
                      </div>
                      <h2 className="text-base font-bold text-[#0F172A]">{perk.name}</h2>
                      <p className="text-xs text-slate-700 mt-1.5 leading-relaxed">{perk.summary}</p>
                      <div className="mt-2.5 space-y-1 text-[11px] text-slate-500">
                        <p>
                          <strong>Verification:</strong> {perk.eligibility}
                        </p>
                        <p>
                          <strong>Eligibility:</strong> {perk.regionAge}
                        </p>
                        <p>
                          <strong>Renewal / limits:</strong> {perk.renewal}
                        </p>
                        <p className="font-mono text-[10px] text-slate-400">
                          Last verified: {perk.lastVerified}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-[#DBEAFE]">
                      <button
                        type="button"
                        onClick={() => togglePerkClaimed(perk.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#1D4ED8] cursor-pointer"
                      >
                        {isClaimed ? (
                          <>
                            <CheckSquare className="w-4 h-4 text-emerald-700" />
                            Claimed
                          </>
                        ) : (
                          <>
                            <Square className="w-4 h-4 text-slate-500" />
                            Mark Claimed
                          </>
                        )}
                      </button>

                      <a
                        href={perk.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-[#1D4ED8]"
                      >
                        Claim Offer <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </article>
                );
              }
            )}
          </div>
        </section>
      )}
    </main>
  );
}
