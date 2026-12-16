"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { safeStorage } from "@/lib/safe-storage";
import type { HackathonEvent } from "@/lib/radar-helpers";

const ADMIN_KEY_STORAGE = "proofum_admin_secret";

const TAG_OPTIONS = [
  { id: "free_entry", label: "Free Entry" },
  { id: "beginner", label: "Beginner Friendly" },
  { id: "no_ppt", label: "No PPT / Build First" },
  { id: "ppi_hiring", label: "PPI / Hiring" },
  { id: "resume_required", label: "Resume Required" },
  { id: "travel_covered", label: "Travel Covered" },
];

const QUICK_REJECT_REASONS = [
  "MCQ or quiz-only contest with no building or prototype round.",
  "Paid course, workshop, or webinar—not a real hackathon.",
  "Dead registration link or missing official organizer details.",
  "Expired deadline or duplicate of an existing Radar listing.",
];

interface CommunitySubmission {
  id: string;
  title: string;
  organizer: string;
  city: string;
  mode: string;
  deadline: string;
  prize: string;
  url: string;
  tags?: string[] | null;
  description?: string;
  verification_status: "pending" | "auto_verified" | "dev_verified" | "rejected";
  ai_score?: number | null;
  ai_reason?: string | null;
  created_at: string;
}

interface RadarOverride {
  event_id: string;
  hidden: boolean;
  dev_verified: boolean;
  edited_fields: Record<string, unknown>;
}

export default function AdminRadarPage() {
  const [secret, setSecret] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [tab, setTab] = useState<"queue" | "synced">("queue");
  const [community, setCommunity] = useState<CommunitySubmission[]>([]);
  const [synced, setSynced] = useState<HackathonEvent[]>([]);
  const [overrides, setOverrides] = useState<Record<string, RadarOverride>>({});
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [editing, setEditing] = useState<{
    kind: "community" | "synced";
    id: string;
    title: string;
    organizer: string;
    city: string;
    deadline: string;
    prize: string;
    tags: string[];
  } | null>(null);

  const [rejecting, setRejecting] = useState<{
    id: string;
    title: string;
    reason: string;
  } | null>(null);

  const loadBoard = useCallback(async (adminSecret: string) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/radar", {
        headers: { "x-admin-secret": adminSecret },
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setUnlocked(false);
        throw new Error(data?.error || "Unauthorized.");
      }

      safeStorage.setItem(ADMIN_KEY_STORAGE, adminSecret);
      setUnlocked(true);
      setCommunity(Array.isArray(data.community) ? data.community : []);
      setSynced(Array.isArray(data.synced) ? data.synced : []);

      const ovMap: Record<string, RadarOverride> = {};
      if (Array.isArray(data.overrides)) {
        for (const row of data.overrides as RadarOverride[]) {
          ovMap[row.event_id] = row;
        }
      }
      setOverrides(ovMap);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to unlock.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved = safeStorage.getItem(ADMIN_KEY_STORAGE);
    if (saved) {
      setSecret(saved);
      void loadBoard(saved);
    }
  }, [loadBoard]);

  async function updateCommunity(id: string, payload: Record<string, unknown>) {
    setBusyId(id);
    try {
      const res = await fetch("/api/admin/radar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-secret": secret,
        },
        body: JSON.stringify({ action: "update_community", id, ...payload }),
      });
      const data = await res.json();
      if (res.ok && data?.row) {
        setCommunity((prev) =>
          prev.map((item) =>
            item.id === id ? (data.row as CommunitySubmission) : item
          )
        );
      }
    } finally {
      setBusyId(null);
    }
  }

  async function deleteCommunity(id: string) {
    setBusyId(id);
    try {
      const res = await fetch("/api/admin/radar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-secret": secret,
        },
        body: JSON.stringify({ action: "delete_community", id }),
      });
      if (res.ok) {
        setCommunity((prev) => prev.filter((item) => item.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  }

  async function saveSyncedOverride(
    eventId: string,
    next: {
      hidden: boolean;
      devVerified: boolean;
      editedFields: Record<string, unknown>;
    }
  ) {
    setBusyId(eventId);
    try {
      const res = await fetch("/api/admin/radar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-secret": secret,
        },
        body: JSON.stringify({
          action: "upsert_override",
          eventId,
          ...next,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.override) {
        setOverrides((prev) => ({
          ...prev,
          [eventId]: data.override as RadarOverride,
        }));
      }
    } finally {
      setBusyId(null);
    }
  }

  function toggleEditTag(tagId: string) {
    setEditing((prev) => {
      if (!prev) return prev;
      const exists = prev.tags.includes(tagId);
      return {
        ...prev,
        tags: exists
          ? prev.tags.filter((t) => t !== tagId)
          : [...prev.tags, tagId],
      };
    });
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    if (editing.kind === "community") {
      await updateCommunity(editing.id, {
        title: editing.title,
        organizer: editing.organizer,
        city: editing.city,
        deadline: editing.deadline,
        prize: editing.prize,
        tags: editing.tags,
      });
    } else {
      const existing = overrides[editing.id];
      await saveSyncedOverride(editing.id, {
        hidden: existing?.hidden ?? false,
        devVerified: existing?.dev_verified ?? true,
        editedFields: {
          title: editing.title,
          organizer: editing.organizer,
          city: editing.city,
          deadline: editing.deadline,
          prize: editing.prize,
          tags: editing.tags,
        },
      });
    }
    setEditing(null);
  }

  async function handleConfirmReject(e: React.FormEvent) {
    e.preventDefault();
    if (!rejecting) return;
    await updateCommunity(rejecting.id, {
      verificationStatus: "rejected",
      aiReason:
        rejecting.reason.trim() ||
        "Rejected by developer during quality review.",
    });
    setRejecting(null);
  }

  if (!unlocked) {
    return (
      <main className="max-w-md mx-auto px-4 py-16">
        <div className="rounded-3xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-7 shadow-xs space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#1D4ED8] dark:text-[#60A5FA] font-semibold">
            <KeyRound className="w-4 h-4" />
            <span>Developer Moderation Console</span>
          </div>
          <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">
            Unlock Radar Admin
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Enter your <code className="font-mono">ADMIN_SECRET</code> to verify community hackathons, edit fields, or hide low-quality listings.
          </p>

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadBoard(secret);
            }}
            className="space-y-3"
          >
            <input
              type="password"
              required
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder="Paste ADMIN_SECRET..."
              className="w-full px-4 py-2.5 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-sm text-[#0F172A] dark:text-white"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#1D4ED8] hover:bg-[#0F172A] text-white cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? "Verifying..." : "Open Admin Panel"}</span>
            </button>
          </form>
        </div>
      </main>
    );
  }

  const pendingCount = community.filter(
    (c) =>
      c.verification_status === "pending" ||
      c.verification_status === "auto_verified"
  ).length;

  const q = search.trim().toLowerCase();
  const filteredCommunity = community.filter(
    (c) =>
      !q ||
      [c.title, c.organizer, c.city, c.url, c.ai_reason || ""]
        .join(" ")
        .toLowerCase()
        .includes(q)
  );
  const filteredSynced = synced.filter(
    (e) =>
      !q ||
      [e.title, e.organizer || "", e.city, e.platform, e.url]
        .join(" ")
        .toLowerCase()
        .includes(q)
  );

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-semibold">
            Developer Verification Console
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white">
            Radar Quality Control
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/radar"
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-700 text-slate-700 dark:text-slate-200"
          >
            View Live Radar &rarr;
          </Link>
          <button
            type="button"
            onClick={() => void loadBoard(secret)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#1D4ED8] text-white cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("queue")}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "queue"
                ? "bg-[#0F172A] dark:bg-[#1D4ED8] text-white"
                : "bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 text-slate-600 dark:text-slate-300"
            }`}
          >
            Community Submissions ({community.length} &middot; {pendingCount} to review)
          </button>
          <button
            type="button"
            onClick={() => setTab("synced")}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "synced"
                ? "bg-[#0F172A] dark:bg-[#1D4ED8] text-white"
                : "bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 text-slate-600 dark:text-slate-300"
            }`}
          >
            Synced Feed Overrides ({synced.length})
          </button>
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search title, organizer, city, or URL..."
          className="sm:w-80 px-3.5 py-2 rounded-xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 text-xs text-[#0F172A] dark:text-white"
        />
      </div>

      {/* Edit Modal (with Tags) */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-700 p-6 space-y-4 shadow-xl"
          >
            <h2 className="text-base font-bold text-[#0F172A] dark:text-white">
              Edit Hackathon Details &amp; Tags
            </h2>
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold">Title</span>
                <input
                  required
                  value={editing.title}
                  onChange={(e) =>
                    setEditing({ ...editing, title: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold">Organizer</span>
                  <input
                    value={editing.organizer}
                    onChange={(e) =>
                      setEditing({ ...editing, organizer: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">City</span>
                  <input
                    value={editing.city}
                    onChange={(e) =>
                      setEditing({ ...editing, city: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold">Deadline (YYYY-MM-DD)</span>
                  <input
                    value={editing.deadline}
                    onChange={(e) =>
                      setEditing({ ...editing, deadline: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">Prize</span>
                  <input
                    value={editing.prize}
                    onChange={(e) =>
                      setEditing({ ...editing, prize: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700"
                  />
                </label>
              </div>
              <div className="space-y-1.5 pt-1">
                <span className="font-semibold">Tags</span>
                <div className="flex flex-wrap gap-1.5">
                  {TAG_OPTIONS.map((tag) => {
                    const active = editing.tags.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => toggleEditTag(tag.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                          active
                            ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                            : "bg-[#F8FAFF] dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-[#DBEAFE] dark:border-slate-700"
                        }`}
                      >
                        {tag.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#1D4ED8] text-white cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejecting && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#111A2E] border border-amber-200 dark:border-amber-900/60 p-6 space-y-4 shadow-xl"
          >
            <div className="space-y-1">
              <h2 className="text-base font-bold text-[#0F172A] dark:text-white">
                Reject Submission
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Record why <strong>{rejecting.title}</strong> is rejected:
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_REJECT_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRejecting({ ...rejecting, reason: preset })}
                  className="text-left px-2.5 py-1 rounded-lg text-[11px] bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-900/60 hover:border-amber-400 cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              required
              value={rejecting.reason}
              onChange={(e) =>
                setRejecting({ ...rejecting, reason: e.target.value })
              }
              placeholder="Write rejection reason..."
              className="w-full px-3 py-2 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-xs text-[#0F172A] dark:text-white"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejecting(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
              >
                Confirm Reject
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 1: COMMUNITY SUBMISSIONS */}
      {tab === "queue" && (
        <div className="space-y-3">
          {filteredCommunity.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-8 text-center text-xs text-slate-500">
              No community submissions found.
            </div>
          ) : (
            filteredCommunity.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        item.verification_status === "dev_verified"
                          ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200"
                          : item.verification_status === "auto_verified"
                            ? "bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-200"
                            : item.verification_status === "pending"
                              ? "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200"
                              : "bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-200"
                      }`}
                    >
                      {item.verification_status.replace("_", " ")}
                    </span>
                    {typeof item.ai_score === "number" && (
                      <span className="text-[11px] font-mono text-slate-500">
                        AI Score: {item.ai_score}/100
                      </span>
                    )}
                    <span className="text-xs text-slate-500">
                      Deadline: <strong>{item.deadline}</strong> &bull; {item.city} ({item.mode})
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-[#0F172A] dark:text-white">
                      {item.title}
                    </h2>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Open Link <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Organizer: <strong>{item.organizer}</strong> &bull; Prize: {item.prize}
                  </p>

                  {Array.isArray(item.tags) && item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {item.tags.map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}

                  {item.ai_reason && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                      Audit Note: {item.ai_reason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() =>
                      void updateCommunity(item.id, {
                        verificationStatus: "dev_verified",
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Verify by Dev
                  </button>

                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() =>
                      setEditing({
                        kind: "community",
                        id: item.id,
                        title: item.title,
                        organizer: item.organizer,
                        city: item.city,
                        deadline: item.deadline,
                        prize: item.prize,
                        tags: Array.isArray(item.tags) ? item.tags : [],
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold border border-[#DBEAFE] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>

                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() =>
                      setRejecting({
                        id: item.id,
                        title: item.title,
                        reason: item.ai_reason || "",
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject
                  </button>

                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void deleteCommunity(item.id)}
                    className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    title="Delete permanently"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: SYNCED EVENTS OVERRIDES */}
      {tab === "synced" && (
        <div className="space-y-3">
          {filteredSynced.map((ev) => {
            const ov = overrides[ev.id];
            const isHidden = Boolean(ov?.hidden);
            const isDevVerified = Boolean(ov?.dev_verified);
            const displayTitle =
              (typeof ov?.edited_fields?.title === "string" &&
                ov.edited_fields.title) ||
              ev.title;
            const currentTags = Array.isArray(ov?.edited_fields?.tags)
              ? (ov.edited_fields.tags as string[])
              : ev.tags || [];

            return (
              <div
                key={ev.id}
                className={`rounded-2xl bg-white dark:bg-[#111A2E] border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  isHidden
                    ? "border-rose-200 dark:border-rose-900/60 opacity-60"
                    : "border-[#DBEAFE] dark:border-slate-800"
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800">
                      {ev.platform}
                    </span>
                    {isDevVerified && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200">
                        <BadgeCheck className="w-3 h-3" /> Verified by Dev
                      </span>
                    )}
                    {isHidden && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                        Hidden from Radar
                      </span>
                    )}
                    <span className="text-xs text-slate-500">
                      {ev.deadline} &bull; {ev.city}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <h2 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-white truncate">
                      {displayTitle}
                    </h2>
                    <a
                      href={ev.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-[#1D4ED8] hover:underline shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === ev.id}
                    onClick={() =>
                      void saveSyncedOverride(ev.id, {
                        hidden: isHidden,
                        devVerified: !isDevVerified,
                        editedFields: ov?.edited_fields || {},
                      })
                    }
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      isDevVerified
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-emerald-600 text-white hover:bg-emerald-700"
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {isDevVerified ? "Dev Verified ✓" : "Mark Dev Verified"}
                  </button>

                  <button
                    type="button"
                    disabled={busyId === ev.id}
                    onClick={() =>
                      setEditing({
                        kind: "synced",
                        id: ev.id,
                        title: displayTitle,
                        organizer:
                          (typeof ov?.edited_fields?.organizer === "string" &&
                            ov.edited_fields.organizer) ||
                          ev.organizer ||
                          ev.platform,
                        city:
                          (typeof ov?.edited_fields?.city === "string" &&
                            ov.edited_fields.city) ||
                          ev.city,
                        deadline:
                          (typeof ov?.edited_fields?.deadline === "string" &&
                            ov.edited_fields.deadline) ||
                          ev.deadline,
                        prize:
                          (typeof ov?.edited_fields?.prize === "string" &&
                            ov.edited_fields.prize) ||
                          ev.prize,
                        tags: currentTags,
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border border-[#DBEAFE] dark:border-slate-700 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>

                  <button
                    type="button"
                    disabled={busyId === ev.id}
                    onClick={() =>
                      void saveSyncedOverride(ev.id, {
                        hidden: !isHidden,
                        devVerified: isDevVerified,
                        editedFields: ov?.edited_fields || {},
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900 cursor-pointer"
                  >
                    {isHidden ? (
                      <>
                        <Eye className="w-3.5 h-3.5" /> Restore
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" /> Hide / Remove
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
