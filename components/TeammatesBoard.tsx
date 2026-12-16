"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Crown,
  Loader2,
  Lock,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Share2,
  Trash2,
  Unlock,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { safeStorage } from "@/lib/safe-storage";
import type { SquadMessage, SquadThread } from "@/app/api/teammates/route";
import LivePulsePill, { type PulseSnapshot } from "@/components/LivePulsePill";

const IDENTITY_KEY = "proofum_squad_identity";
const OWNER_TOKENS_KEY = "proofum_squad_owner_tokens";

const QUICK_ROLES = [
  "Frontend",
  "Backend",
  "Full-Stack",
  "AI / ML",
  "Hardware / IoT",
  "Design & Pitch",
];

interface BuilderIdentity {
  id: string;
  name: string;
}

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function generateLocalId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `b_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function timeAgo(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "now";
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function TeammatesBoard() {
  const [identity, setIdentity] = useState<BuilderIdentity>({ id: "", name: "" });
  const [ownerTokens, setOwnerTokens] = useState<Record<string, string>>({});
  const [onlineIds, setOnlineIds] = useState<string[]>([]);
  const [threads, setThreads] = useState<SquadThread[]>([]);
  const [loading, setLoading] = useState(true);
  const [warning, setWarning] = useState("");
  const [hackathonOptions, setHackathonOptions] = useState<string[]>([]);

  // Collapsible simple composer
  const [showComposer, setShowComposer] = useState(false);
  const [hackathonName, setHackathonName] = useState("");
  const [pitch, setPitch] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [maxMembers, setMaxMembers] = useState(4);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  // Simple search & filter
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"open" | "all" | "mine">("open");
  const [copiedRoomId, setCopiedRoomId] = useState<string | null>(null);

  // Active Chat Drawer
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [activeThread, setActiveThread] = useState<SquadThread | null>(null);
  const [messages, setMessages] = useState<SquadMessage[]>([]);
  const [loadingRoom, setLoadingRoom] = useState(false);
  const [roomError, setRoomError] = useState("");

  // Chat & 1-click Join
  const [chatInput, setChatInput] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const [joining, setJoining] = useState(false);
  const [busyOwnerAction, setBusyOwnerAction] = useState(false);

  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  const saveDisplayName = useCallback((nextName: string) => {
    setIdentity((prev) => {
      const updated = { id: prev.id || generateLocalId(), name: nextName };
      safeStorage.setItem(IDENTITY_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const fetchThreads = useCallback(async () => {
    setLoading(true);
    setWarning("");
    try {
      const res = await fetch("/api/teammates", { cache: "no-store" });
      const data = await res.json();
      if (Array.isArray(data?.threads)) {
        setThreads(data.threads as SquadThread[]);
      }
      if (typeof data?.warning === "string" && data.warning) {
        setWarning(data.warning);
      }
    } catch {
      setWarning("Could not load squad rooms right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchActiveRoom = useCallback(
    async (roomId: string, silent = false) => {
      if (!silent) {
        setLoadingRoom(true);
        setRoomError("");
      }
      try {
        const res = await fetch(
          `/api/teammates?threadId=${encodeURIComponent(roomId)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          if (!silent) setRoomError(data?.error || "Room not found.");
          return;
        }
        if (data?.thread) {
          const updatedThread = data.thread as SquadThread;
          setActiveThread(updatedThread);
          setThreads((prev) =>
            prev.map((t) => (t.id === updatedThread.id ? updatedThread : t))
          );
        }
        if (Array.isArray(data?.messages)) {
          setMessages(data.messages as SquadMessage[]);
        }
      } catch {
        if (!silent) setRoomError("Failed to load messages.");
      } finally {
        if (!silent) setLoadingRoom(false);
      }
    },
    []
  );

  useEffect(() => {
    const storedId = safeParseJson<BuilderIdentity | null>(
      safeStorage.getItem(IDENTITY_KEY),
      null
    );
    const resume = safeParseJson<{ fullName?: string } | null>(
      safeStorage.getItem("proofum_latest_resume"),
      null
    );
    const resolved: BuilderIdentity = {
      id: storedId?.id || generateLocalId(),
      name: storedId?.name || resume?.fullName || "",
    };
    setIdentity(resolved);
    safeStorage.setItem(IDENTITY_KEY, JSON.stringify(resolved));

    setOwnerTokens(
      safeParseJson<Record<string, string>>(
        safeStorage.getItem(OWNER_TOKENS_KEY),
        {}
      )
    );

    void fetchThreads();

    const handlePulse = (e: Event) => {
      const detail = (e as CustomEvent<PulseSnapshot>).detail;
      if (detail && Array.isArray(detail.activeIds)) {
        setOnlineIds(detail.activeIds);
      }
    };
    window.addEventListener("proofum:pulse", handlePulse);

    const params = new URLSearchParams(window.location.search);
    const sharedRoom = params.get("room");
    if (sharedRoom) {
      setActiveRoomId(sharedRoom);
      void fetchActiveRoom(sharedRoom, false);
    }

    fetch("/hackathons.json")
      .then((r) => (r.ok ? r.json() : []))
      .then((list: { title?: string }[]) => {
        if (Array.isArray(list)) {
          const titles = Array.from(
            new Set(
              list
                .map((h) => h.title?.trim())
                .filter((t): t is string => Boolean(t))
            )
          ).slice(0, 60);
          setHackathonOptions(titles);
        }
      })
      .catch(() => {});
  }, [fetchActiveRoom, fetchThreads]);

  useEffect(() => {
    if (!activeRoomId) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchActiveRoom(activeRoomId, true);
      }
    }, 4000);
    return () => window.clearInterval(interval);
  }, [activeRoomId, fetchActiveRoom]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  function openRoom(thread: SquadThread) {
    setActiveRoomId(thread.id);
    setActiveThread(thread);
    setMessages([]);
    setRoomError("");
    const url = new URL(window.location.href);
    url.searchParams.set("room", thread.id);
    window.history.replaceState({}, "", url.toString());
    void fetchActiveRoom(thread.id, false);
  }

  function closeRoom() {
    setActiveRoomId(null);
    setActiveThread(null);
    setMessages([]);
    const url = new URL(window.location.href);
    url.searchParams.delete("room");
    window.history.replaceState({}, "", url.toString());
  }

  async function copyRoomLink(roomId: string) {
    const url = `${window.location.origin}/teammates?room=${roomId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedRoomId(roomId);
      window.setTimeout(() => setCopiedRoomId(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  function toggleRoleChip(role: string) {
    setSelectedRoles((prev) =>
      prev.includes(role)
        ? prev.filter((r) => r !== role)
        : prev.length < 4
          ? [...prev, role]
          : prev
    );
  }

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    setCreateError("");
    const cleanName = identity.name.trim();
    if (cleanName.length < 2) {
      setCreateError("Please enter your name first.");
      return;
    }
    if (hackathonName.trim().length < 2) {
      setCreateError("Enter which hackathon you are building for.");
      return;
    }
    if (pitch.trim().length < 8) {
      setCreateError("Write a short 1-line note about who you need.");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/teammates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_thread",
          builderId: identity.id,
          builderName: cleanName,
          hackathonName: hackathonName.trim(),
          pitch: pitch.trim(),
          rolesNeeded: selectedRoles,
          maxMembers,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.thread) {
        throw new Error(data?.error || "Could not create room.");
      }

      const created = data.thread as SquadThread;
      if (typeof data.ownerToken === "string" && data.ownerToken) {
        const nextTokens = { ...ownerTokens, [created.id]: data.ownerToken };
        setOwnerTokens(nextTokens);
        safeStorage.setItem(OWNER_TOKENS_KEY, JSON.stringify(nextTokens));
      }

      setThreads((prev) => [created, ...prev]);
      setPitch("");
      setSelectedRoles([]);
      setShowComposer(false);
      openRoom(created);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to post request.");
    } finally {
      setCreating(false);
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!activeThread || sendingChat) return;
    const text = chatInput.trim();
    const cleanName = identity.name.trim();
    if (!text) return;
    if (cleanName.length < 2) {
      setRoomError("Type your name in the box above before sending a message.");
      return;
    }

    setRoomError("");
    setSendingChat(true);
    setChatInput("");
    try {
      const res = await fetch("/api/teammates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_message",
          threadId: activeThread.id,
          builderId: identity.id,
          builderName: cleanName,
          body: text,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Message failed to send.");
      }
      if (data?.message) {
        setMessages((prev) => [...prev, data.message as SquadMessage]);
      }
      void fetchActiveRoom(activeThread.id, true);
    } catch (err) {
      setChatInput(text);
      setRoomError(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSendingChat(false);
    }
  }

  async function handleOneClickJoin() {
    if (!activeThread || joining) return;
    const cleanName = identity.name.trim();
    if (cleanName.length < 2) {
      setRoomError("Type your name in the box at the bottom before joining.");
      return;
    }

    setRoomError("");
    setJoining(true);
    try {
      const res = await fetch("/api/teammates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "join_request",
          threadId: activeThread.id,
          builderId: identity.id,
          builderName: cleanName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not send join request.");
      }
      void fetchActiveRoom(activeThread.id, false);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : "Failed to join squad.");
    } finally {
      setJoining(false);
    }
  }

  async function handleOwnerAction(
    action: "approve_member" | "remove_member" | "toggle_lock" | "delete_thread",
    memberId?: string
  ) {
    if (!activeThread) return;
    const token = ownerTokens[activeThread.id];
    if (!token) return;

    setBusyOwnerAction(true);
    setRoomError("");
    try {
      const res = await fetch("/api/teammates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          threadId: activeThread.id,
          ownerToken: token,
          memberId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Action failed.");
      }
      if (action === "delete_thread") {
        setThreads((prev) => prev.filter((t) => t.id !== activeThread.id));
        const nextTokens = { ...ownerTokens };
        delete nextTokens[activeThread.id];
        setOwnerTokens(nextTokens);
        safeStorage.setItem(OWNER_TOKENS_KEY, JSON.stringify(nextTokens));
        closeRoom();
        return;
      }
      void fetchActiveRoom(activeThread.id, false);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusyOwnerAction(false);
    }
  }

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads.filter((t) => {
      if (tab === "open" && t.status !== "open") return false;
      if (
        tab === "mine" &&
        !ownerTokens[t.id] &&
        !t.members.some((m) => m.id === identity.id)
      ) {
        return false;
      }
      if (!q) return true;
      return [t.hackathonName, t.pitch, t.creatorName, ...t.rolesNeeded]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [identity.id, ownerTokens, search, tab, threads]);

  const isRoomOwner = activeThread ? Boolean(ownerTokens[activeThread.id]) : false;
  const myMembership = activeThread
    ? activeThread.members.find((m) => m.id === identity.id)
    : undefined;

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      {/* ==================== SIMPLE HEADER + PRIMARY CTA ==================== */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-rose-600 dark:text-rose-400 font-semibold">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Team Finder &bull; No Account Needed</span>
              </div>
              <LivePulsePill linkToTeammates={false} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
              Find Hackathon Teammates
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Click any card below to chat and join a squad, or post what you need in 10 seconds.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void fetchThreads()}
              title="Refresh rooms"
              className="p-2.5 rounded-xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#1D4ED8] transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowComposer((v) => !v);
                setCreateError("");
              }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs sm:text-sm font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs transition cursor-pointer"
            >
              {showComposer ? (
                <>
                  <X className="w-4 h-4" />
                  <span>Close</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>I Need Teammates</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 3-Step Visual Explainer for First-Time Visitors */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          {[
            {
              step: "1",
              title: "Post or Pick a Room",
              text: "Click 'I Need Teammates' to post your hackathon, or click any card below.",
            },
            {
              step: "2",
              title: "Chat & Share Link",
              text: "Discuss your project idea live and share the invite link in WhatsApp or Discord.",
            },
            {
              step: "3",
              title: "Confirm & Lock Squad",
              text: "Builders click 'Join Squad' and the host confirms the final 2–4 members.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="flex items-start gap-2.5 rounded-2xl bg-white/95 dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 px-3.5 py-3"
            >
              <span className="h-5 w-5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                {item.step}
              </span>
              <div className="space-y-0.5">
                <p className="font-bold text-[#0F172A] dark:text-white">
                  {item.title}
                </p>
                <p className="text-slate-600 dark:text-slate-400 leading-snug">
                  {item.text}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {warning && (
        <div className="flex items-start gap-2.5 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{warning}</span>
        </div>
      )}

      {/* ==================== SIMPLE COLLAPSIBLE POST BOX ==================== */}
      {showComposer && (
        <section className="rounded-3xl bg-white dark:bg-[#111A2E] border-2 border-rose-300 dark:border-rose-800 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0F172A] dark:text-white">
              Ask for Teammates (Opens a Live Chat Room)
            </h2>
          </div>

          <form onSubmit={handleCreateRoom} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>1. Your Name *</span>
                <input
                  type="text"
                  value={identity.name}
                  onChange={(e) => saveDisplayName(e.target.value)}
                  placeholder="e.g., Akhlesh"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-sm text-[#0F172A] dark:text-white font-normal focus:outline-none focus:border-rose-500"
                />
              </label>

              <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>2. Which Hackathon? *</span>
                <input
                  type="text"
                  list="proofum-radar-events"
                  value={hackathonName}
                  onChange={(e) => setHackathonName(e.target.value)}
                  placeholder="Pick from list or type any hackathon"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-sm text-[#0F172A] dark:text-white font-normal focus:outline-none focus:border-rose-500"
                />
                <datalist id="proofum-radar-events">
                  <option value="Open to Any Upcoming Hackathon" />
                  {hackathonOptions.map((title) => (
                    <option key={title} value={title} />
                  ))}
                </datalist>
              </label>
            </div>

            <label className="block space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>3. What are you building &amp; who do you need? *</span>
              <input
                type="text"
                value={pitch}
                onChange={(e) => setPitch(e.target.value)}
                maxLength={280}
                placeholder="e.g., I handle Next.js & AI — looking for 1 Backend + 1 UI designer"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-sm text-[#0F172A] dark:text-white font-normal focus:outline-none focus:border-rose-500"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                  Roles needed (optional):
                </span>
                {QUICK_ROLES.map((role) => {
                  const active = selectedRoles.includes(role);
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => toggleRoleChip(role)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                        active
                          ? "bg-rose-600 text-white border-rose-600"
                          : "bg-[#F8FAFF] dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-[#DBEAFE] dark:border-slate-700 hover:border-rose-400"
                      }`}
                    >
                      {role}
                    </button>
                  );
                })}

                <select
                  aria-label="Team size"
                  value={maxMembers}
                  onChange={(e) => setMaxMembers(Number(e.target.value) || 4)}
                  className="ml-1 px-2.5 py-1 rounded-full bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                >
                  <option value={2}>Max 2 people</option>
                  <option value={3}>Max 3 people</option>
                  <option value={4}>Max 4 people</option>
                  <option value={5}>Max 5 people</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#1D4ED8] hover:bg-[#0F172A] disabled:opacity-60 text-white transition cursor-pointer"
              >
                {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{creating ? "Creating..." : "Create & Open Chat"}</span>
              </button>
            </div>
          </form>

          {createError && (
            <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {createError}
            </p>
          )}
        </section>
      )}

      {/* ==================== FILTER BAR ==================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: "open", label: "Open Squads" },
              { id: "all", label: "All Rooms" },
              { id: "mine", label: "My Squads" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                tab === t.id
                  ? "bg-[#0F172A] dark:bg-[#1D4ED8] text-white"
                  : "bg-white dark:bg-[#111A2E] text-slate-600 dark:text-slate-300 border border-[#DBEAFE] dark:border-slate-800 hover:border-[#3B82F6]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search hackathon or skill..."
            className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 text-xs text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8]"
          />
        </div>
      </div>

      {/* ==================== LIVE ROOM CARDS ==================== */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-44 rounded-3xl bg-white/80 dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : filteredThreads.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#111A2E] border border-dashed border-[#BFDBFE] dark:border-slate-700 p-10 text-center space-y-3">
          <p className="text-base font-bold text-[#0F172A] dark:text-white">
            No open squad rooms yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            Click <strong>I Need Teammates</strong> above to create the first room for your hackathon, then share the room link with friends or group chats to discuss and lock in your team.
          </p>
          <button
            type="button"
            onClick={() => setShowComposer(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Post First Teammate Request</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredThreads.map((thread) => {
            const confirmed = thread.members.filter((m) => m.status === "confirmed");
            const pendingCount = thread.members.filter((m) => m.status === "pending").length;
            const spotsLeft = Math.max(0, thread.maxMembers - confirmed.length);
            const isMine = Boolean(ownerTokens[thread.id]);

            return (
              <div
                key={thread.id}
                onClick={() => openRoom(thread)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openRoom(thread);
                  }
                }}
                className="group rounded-3xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 hover:border-rose-400 dark:hover:border-rose-600 p-5 sm:p-6 shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  {/* Top Status */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          thread.status === "open"
                            ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/60"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                        }`}
                      >
                        {thread.status === "open"
                          ? `${spotsLeft} spot${spotsLeft === 1 ? "" : "s"} left`
                          : "Squad Locked"}
                      </span>

                      {isMine && pendingCount > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300">
                          {pendingCount} want to join!
                        </span>
                      )}
                    </div>

                    <span className="text-[11px] text-slate-400">
                      {timeAgo(thread.updatedAt)}
                    </span>
                  </div>

                  {/* Hackathon Title & Pitch */}
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold text-[#0F172A] dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                      {thread.hackathonName}
                    </h2>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      &ldquo;{thread.pitch}&rdquo;
                    </p>
                  </div>

                  {/* Who is already in the room */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <div className="flex -space-x-1.5">
                        {confirmed.slice(0, 4).map((m) => (
                          <span
                            key={m.id}
                            title={m.name}
                            className="h-6 w-6 rounded-full bg-[#1D4ED8] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#111A2E]"
                          >
                            {initials(m.name)}
                          </span>
                        ))}
                      </div>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Hosted by <strong className="text-slate-700 dark:text-slate-200">{thread.creatorName}</strong>
                      </span>
                    </div>

                    {thread.rolesNeeded.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {thread.rolesNeeded.slice(0, 3).map((role) => (
                          <span
                            key={role}
                            className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300"
                          >
                            {role}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Clear Action Footer */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>
                      Open Chat &amp; Join ({thread.messageCount})
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void copyRoomLink(thread.id);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#F8FAFF] dark:bg-slate-900 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 border border-[#DBEAFE] dark:border-slate-700 cursor-pointer"
                  >
                    {copiedRoomId === thread.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3 h-3" />
                        <span>Invite</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== CLEAR NUMBERED CHAT DRAWER ==================== */}
      {activeRoomId && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex justify-end"
          onClick={closeRoom}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-[#0F172A] h-full shadow-2xl border-l border-[#DBEAFE] dark:border-slate-800 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 border-b border-[#DBEAFE] dark:border-slate-800 flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <h2 className="text-lg font-bold text-[#0F172A] dark:text-white truncate">
                  {activeThread?.hackathonName || "Loading room..."}
                </h2>
                {activeThread && (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {activeThread.pitch}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {activeThread && (
                  <button
                    type="button"
                    onClick={() => void copyRoomLink(activeThread.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-[#93C5FD] cursor-pointer"
                  >
                    {copiedRoomId === activeThread.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Share2 className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedRoomId === activeThread.id ? "Link Copied" : "Share Link"}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeRoom}
                  aria-label="Close room"
                  className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Section 1: Squad Members & 1-Click Join */}
            {activeThread && (
              <div className="px-5 py-3.5 bg-[#F8FAFF] dark:bg-slate-900/70 border-b border-[#DBEAFE] dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F172A] dark:text-white">
                    Squad Members (
                    {activeThread.members.filter((m) => m.status === "confirmed").length}/
                    {activeThread.maxMembers})
                  </span>

                  {isRoomOwner ? (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        disabled={busyOwnerAction}
                        onClick={() => void handleOwnerAction("toggle_lock")}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] dark:text-[#60A5FA] hover:underline cursor-pointer"
                      >
                        {activeThread.status === "open" ? (
                          <>
                            <Lock className="w-3.5 h-3.5" /> Lock Squad
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3.5 h-3.5" /> Reopen
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={busyOwnerAction}
                        onClick={() => void handleOwnerAction("delete_thread")}
                        className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  ) : (
                    !myMembership &&
                    activeThread.status === "open" && (
                      <button
                        type="button"
                        disabled={joining}
                        onClick={() => void handleOneClickJoin()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>{joining ? "Requesting..." : "Join This Squad"}</span>
                      </button>
                    )
                  )}
                </div>

                {/* Member Pills */}
                <div className="flex flex-wrap gap-2">
                  {activeThread.members.map((m) => (
                    <div
                      key={m.id}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs border ${
                        m.status === "confirmed"
                          ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-900 dark:text-emerald-200"
                          : "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200"
                      }`}
                    >
                      {m.id === activeThread.creatorId && (
                        <Crown className="w-3 h-3 text-amber-500 shrink-0" />
                      )}
                      <span className="inline-flex items-center gap-1.5 font-bold">
                        {onlineIds.includes(m.id) && (
                          <span
                            title="Online now"
                            className="h-2 w-2 rounded-full bg-emerald-500 shrink-0"
                          />
                        )}
                        {m.name}
                      </span>
                      {m.status === "pending" && (
                        <span className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                          (Wants to join)
                        </span>
                      )}

                      {isRoomOwner && m.id !== activeThread.creatorId && (
                        <span className="inline-flex items-center gap-1.5 ml-1 pl-2 border-l border-slate-300 dark:border-slate-700">
                          {m.status === "pending" && (
                            <button
                              type="button"
                              disabled={busyOwnerAction}
                              onClick={() =>
                                void handleOwnerAction("approve_member", m.id)
                              }
                              className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Confirm
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyOwnerAction}
                            onClick={() =>
                              void handleOwnerAction("remove_member", m.id)
                            }
                            title="Remove"
                            className="text-rose-600 dark:text-rose-400 hover:scale-110 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Section 2: Live Discussion */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {loadingRoom ? (
                <div className="flex items-center justify-center h-32 text-xs text-slate-400 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading chat...</span>
                </div>
              ) : messages.length === 0 ? (
                <p className="text-xs text-center text-slate-400 py-8">
                  No messages yet. Say hi and introduce your skills!
                </p>
              ) : (
                messages.map((msg) => {
                  if (msg.isSystem) {
                    return (
                      <div key={msg.id} className="text-center">
                        <span className="inline-block px-3 py-1 rounded-full text-[11px] bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400">
                          {msg.body}
                        </span>
                      </div>
                    );
                  }

                  const isMe = msg.senderId === identity.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        isMe ? "items-end" : "items-start"
                      }`}
                    >
                      <span className="text-[10px] text-slate-400 mb-0.5 px-1">
                        {isMe ? "You" : msg.senderName} &bull;{" "}
                        {timeAgo(msg.createdAt)}
                      </span>
                      <div
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed ${
                          isMe
                            ? "bg-[#1D4ED8] text-white rounded-br-sm"
                            : "bg-[#F8FAFF] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 border border-[#DBEAFE] dark:border-slate-700 rounded-bl-sm"
                        }`}
                      >
                        {msg.body}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Footer Input */}
            <div className="p-4 border-t border-[#DBEAFE] dark:border-slate-800 bg-white dark:bg-[#0F172A] space-y-2">
              {roomError && (
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {roomError}
                </p>
              )}

              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                  Your Name:
                </span>
                <input
                  type="text"
                  value={identity.name}
                  onChange={(e) => saveDisplayName(e.target.value)}
                  placeholder="Enter your name..."
                  className="flex-1 px-3 py-1.5 rounded-lg bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-xs text-[#0F172A] dark:text-white"
                />
              </div>

              <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  maxLength={500}
                  placeholder="Write a message to discuss..."
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8]"
                />
                <button
                  type="submit"
                  disabled={sendingChat || !chatInput.trim()}
                  aria-label="Send message"
                  className="px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#0F172A] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  {sendingChat ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>Send</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
