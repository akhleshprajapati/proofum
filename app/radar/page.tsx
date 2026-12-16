"use client";

import { safeStorage } from "@/lib/safe-storage";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Radar,
  Search,
  MapPin,
  Clock,
  Trophy,
  ExternalLink,
  Bookmark,
  BookmarkCheck,
  Filter,
  CalendarPlus,
  Plus,
  X,
  Sparkles,
  Users,
  GraduationCap,
  ClipboardList,
  FileText,
  Trash2,
  CheckSquare,
  Square,
  SlidersHorizontal,
  AlertTriangle,
  RefreshCw,
  UserCheck,
  Landmark,
  Presentation,
} from "lucide-react";
import {
  type HackathonEvent,
  type RadarMeta,
  type WarRoomNote,
  DEFAULT_WAR_ROOM,
  computeSkillMatch,
  type StudentFitProfile,
  DEFAULT_FIT_PROFILE,
  isConfirmedDeadline,
  evaluateEligibility,
  evaluateStudentFit,
  getDaysLeft,
  downloadHackathonIcs,
} from "@/lib/radar-helpers";
import {
  type FixedResume,
  type TailorTarget,
  extractSkillTokens,
} from "@/lib/resume-helpers";

type TrackStatus = "saved" | "prepping" | "submitted";
type RadarTab =
  | "hackathons"
  | "scholarships"
  | "funding"
  | "conferences";

const RADAR_TABS: {
  id: RadarTab;
  label: string;
  live: boolean;
}[] = [
  { id: "hackathons", label: "Hackathons", live: true },
  { id: "scholarships", label: "Scholarships", live: false },
  { id: "funding", label: "Funding & Grants", live: false },
  { id: "conferences", label: "Conferences", live: false },
];

const COMING_SOON_INFO: Record<
  Exclude<RadarTab, "hackathons">,
  {
    title: string;
    summary: string;
    planned: string[];
  }
> = {
  scholarships: {
    title: "Student Scholarships",
    summary:
      "Verified India and global student scholarships, tuition waivers, and merit grants—filtered by degree, year, and confirmed deadlines.",
    planned: [
      "Degree & year eligibility checks (same 3-state model as Hackathons)",
      "Confirmed application windows with zero guessed deadlines",
      "Direct official portal links and required-document checklists",
    ],
  },
  funding: {
    title: "Student Funding & Micro-Grants",
    summary:
      "Hardware, prototype, open-source, and campus builder micro-grants for students shipping real engineering projects.",
    planned: [
      "Hardware & cloud credit grants for student prototypes",
      "Fellowships and campus builder funds without equity lock-in",
      "Clear eligibility, grant size, and application timelines",
    ],
  },
  conferences: {
    title: "Tech Conferences & Student Tracks",
    summary:
      "Student-discounted developer conferences, research symposia, Call for Proposals (CFPs), and diversity or travel-grant programs.",
    planned: [
      "City & online filters with student ticket pricing",
      "CFP deadlines and travel-scholarship indicators",
      "Calendar (.ics) reminders synced with your Campus Kit",
    ],
  },
};

const TAG_LABELS: Record<string, string> = {
  free_entry: "Free Entry",
  resume_required: "Resume Screening",
  no_ppt: "No PPT Round",
  ppi_hiring: "Hiring / PPI",
  beginner: "Beginner Friendly",
  travel_covered: "Travel / Food",
};

const DEGREE_OPTIONS = [
  "All Degrees",
  "B.Tech / B.E.",
  "B.Sc / BCA",
  "M.Tech / MCA",
  "MBA / Management",
  "High School",
];

const YEAR_OPTIONS = [
  "All Years",
  "1st Year",
  "2nd Year",
  "3rd Year",
  "Final Year",
  "Graduates / Pros",
];

const NEXT_STATUS: Record<TrackStatus, TrackStatus> = {
  saved: "prepping",
  prepping: "submitted",
  submitted: "saved",
};

export default function RadarPage() {
  const [fetchError, setFetchError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [includeUnclear, setIncludeUnclear] = useState(true);
  const [showFitPanel, setShowFitPanel] = useState(false);
  const [showFilterDrawer, setShowFilterDrawer] = useState(false);

  useEffect(() => {
    if (!showFilterDrawer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowFilterDrawer(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showFilterDrawer]);
  const [fitProfile, setFitProfile] = useState<StudentFitProfile>(DEFAULT_FIT_PROFILE);
  const [activeRadarTab, setActiveRadarTab] = useState<RadarTab>("hackathons");

  function updateFitProfile(patch: Partial<StudentFitProfile>) {
    setFitProfile((prev) => {
      const next = { ...prev, ...patch };
      safeStorage.setItem("proofum_student_fit_profile", JSON.stringify(next));
      return next;
    });
  }

  function clearFitProfile() {
    setFitProfile(DEFAULT_FIT_PROFILE);
    safeStorage.removeItem("proofum_student_fit_profile");
  }

  const router = useRouter();
  const [events, setEvents] = useState<HackathonEvent[]>([]);
  const [customEvents, setCustomEvents] = useState<HackathonEvent[]>([]);
  const [communityEvents, setCommunityEvents] = useState<HackathonEvent[]>([]);
  const [radarOverrides, setRadarOverrides] = useState<Record<string, { hidden?: boolean; devVerified?: boolean; editedFields?: Record<string, unknown> }>>({});
  const [devVerifiedOnly, setDevVerifiedOnly] = useState(false);
  const [meta, setMeta] = useState<RadarMeta | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState<string>("all");
  const [cityFilter, setCityFilter] = useState<string>("All Cities");
  const [degreeFilter, setDegreeFilter] = useState<string>("All Degrees");
  const [yearFilter, setYearFilter] = useState<string>("All Years");
  const [platformFilter, setPlatformFilter] = useState<string>("All Platforms");
  const [sortBy, setSortBy] = useState<"deadline" | "match">("deadline");
  const [activeTags, setActiveTags] = useState<string[]>([]);

  // Local Tracking, Resume Match (#8), War Room (#7)
  const [tracked, setTracked] = useState<Record<string, TrackStatus>>({});
  const [resumeTokens, setResumeTokens] = useState<string[]>([]);
  const [warRooms, setWarRooms] = useState<Record<string, WarRoomNote>>({});
  const [activeWarEvent, setActiveWarEvent] = useState<HackathonEvent | null>(null);

  // Custom Event Modal (#6)
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [cTitle, setCTitle] = useState("");
  const [cCity, setCCity] = useState("Bengaluru");
  const [cMode, setCMode] = useState<"online" | "offline" | "hybrid">("offline");
  const [cDeadline, setCDeadline] = useState("");
  const [cPrize, setCPrize] = useState("₹25,000 + Certificates");
  const [cSkills, setCSkills] = useState("Python, React, AI");
  const [cUrl, setCUrl] = useState("");
  const [cOrganizer, setCOrganizer] = useState("");
  const [cTeamSize, setCTeamSize] = useState("1-4 Members");
  const [cDescription, setCDescription] = useState("");
  const [cDegrees, setCDegrees] = useState<string[]>(["All Degrees"]);
  const [cYears, setCYears] = useState<string[]>(["All Years"]);
  const [cTags, setCTags] = useState<string[]>(["free_entry"]);
  const [cRawText, setCRawText] = useState("");
  const [showPasteFallback, setShowPasteFallback] = useState(false);
  const [autofilling, setAutofilling] = useState(false);
  const [autofillNotice, setAutofillNotice] = useState("");
  const [submittingCustom, setSubmittingCustom] = useState(false);
  const [customError, setCustomError] = useState("");

  useEffect(() => {
    async function loadAll() {
      setLoading(true);
      setFetchError("");
      try {
        const storedProfile = safeStorage.getItem("proofum_student_fit_profile");
        if (storedProfile) {
          setFitProfile({ ...DEFAULT_FIT_PROFILE, ...JSON.parse(storedProfile) });
        }

        const storedTracked = safeStorage.getItem("proofum_saved_hackathons");
        if (storedTracked) setTracked(JSON.parse(storedTracked));

        const storedCustom = safeStorage.getItem("proofum_custom_hackathons");
        if (storedCustom) setCustomEvents(JSON.parse(storedCustom));

        const storedWar = safeStorage.getItem("proofum_warroom_notes");
        if (storedWar) setWarRooms(JSON.parse(storedWar));

        const storedResume = safeStorage.getItem("proofum_latest_resume");
        if (storedResume) {
          const parsedResume: FixedResume = JSON.parse(storedResume);
          const tokens = extractSkillTokens(parsedResume);
          setResumeTokens(tokens);
          if (reloadTick === 0 && tokens.length > 0) {
            setSortBy("match");
          }
        }

        const cacheBust = reloadTick > 0 ? `?t=${Date.now()}` : "";
        const [evRes, metaRes, commRes] = await Promise.all([
          fetch(`/hackathons.json${cacheBust}`, { cache: "no-store" }),
          fetch(`/radar-meta.json${cacheBust}`, { cache: "no-store" }).catch(() => null),
          fetch(`/api/community-hacks${cacheBust}`, { cache: "no-store" }).catch(() => null),
        ]);

        if (!evRes.ok) {
          throw new Error(`Hackathon feed returned HTTP ${evRes.status}.`);
        }
        const data: HackathonEvent[] = await evRes.json();
        if (!Array.isArray(data)) {
          throw new Error("Hackathon feed format was invalid.");
        }
        setEvents(data);

        if (metaRes && metaRes.ok) {
          setMeta(await metaRes.json());
        }

        if (commRes && commRes.ok) {
          const commData = await commRes.json();
          if (Array.isArray(commData?.events)) {
            setCommunityEvents(commData.events);
          }
        }
      } catch (err) {
        console.error("Failed to load radar data:", err);
        setFetchError(
          err instanceof Error
            ? err.message
            : "Could not load the hackathon feed. Check your connection and retry."
        );
      } finally {
        setLoading(false);
      }
    }
    loadAll();
  }, [reloadTick]);

  const allEvents = useMemo(() => {
    const merged = [...communityEvents, ...customEvents, ...events];
    const out: HackathonEvent[] = [];
    for (const ev of merged) {
      const ov = radarOverrides[ev.id];
      if (ov?.hidden) continue;
      const ed = (ov?.editedFields && typeof ov.editedFields === "object") ? ov.editedFields : {};
      const isDevVer = Boolean(ov?.devVerified) || ev.verificationStatus === "dev_verified";
      out.push({
        ...ev,
        title: typeof ed.title === "string" && ed.title.trim() ? ed.title.trim() : ev.title,
        organizer: typeof ed.organizer === "string" && ed.organizer.trim() ? ed.organizer.trim() : ev.organizer,
        city: typeof ed.city === "string" && ed.city.trim() ? ed.city.trim() : ev.city,
        deadline: typeof ed.deadline === "string" && ed.deadline.trim() ? ed.deadline.trim() : ev.deadline,
        prize: typeof ed.prize === "string" && ed.prize.trim() ? ed.prize.trim() : ev.prize,
        verificationStatus: isDevVer ? "dev_verified" : ev.verificationStatus,
      });
    }
    return out;
  }, [communityEvents, customEvents, events, radarOverrides]);

  const cityOptions = useMemo(() => {
    const cities = new Set<string>();
    allEvents.forEach((ev) => {
      if (ev.city) cities.add(ev.city);
    });
    return ["All Cities", ...Array.from(cities).sort()];
  }, [allEvents]);

  const platformOptions = useMemo(() => {
    const plats = new Set<string>();
    allEvents.forEach((ev) => plats.add(ev.platform));
    return ["All Platforms", ...Array.from(plats).sort()];
  }, [allEvents]);

  function persistTracked(next: Record<string, TrackStatus>) {
    setTracked(next);
    safeStorage.setItem("proofum_saved_hackathons", JSON.stringify(next));
  }

  function toggleTrack(id: string) {
    const next = { ...tracked };
    if (next[id]) delete next[id];
    else next[id] = "saved";
    persistTracked(next);
  }

  function cycleStatus(id: string) {
    const current = tracked[id] ?? "saved";
    persistTracked({ ...tracked, [id]: NEXT_STATUS[current] });
  }

  function toggleTag(tag: string) {
    setActiveTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  const COMMUNITY_DEGREE_OPTIONS = [
    "All Degrees",
    "B.Tech / B.E.",
    "B.Sc / BCA",
    "M.Tech / MCA",
    "MBA / Management",
    "High School",
  ];

  const COMMUNITY_YEAR_OPTIONS = [
    "All Years",
    "1st Year",
    "2nd Year",
    "3rd Year",
    "Final Year",
    "Graduates / Pros",
  ];

  const COMMUNITY_TAG_OPTIONS: Array<[string, string]> = [
    ["free_entry", "Free Entry"],
    ["resume_required", "Resume Required"],
    ["no_ppt", "No PPT Round"],
    ["ppi_hiring", "PPI / Hiring"],
    ["beginner", "Beginner Friendly"],
    ["travel_covered", "Travel / Food Covered"],
  ];

  function toggleCustomDegree(deg: string) {
    setCDegrees((prev) => {
      if (deg === "All Degrees") return ["All Degrees"];
      const withoutAll = prev.filter((d) => d !== "All Degrees");
      const next = withoutAll.includes(deg)
        ? withoutAll.filter((d) => d !== deg)
        : [...withoutAll, deg];
      return next.length ? next : ["All Degrees"];
    });
  }

  function toggleCustomYear(yr: string) {
    setCYears((prev) => {
      if (yr === "All Years") return ["All Years"];
      const withoutAll = prev.filter((y) => y !== "All Years");
      const next = withoutAll.includes(yr)
        ? withoutAll.filter((y) => y !== yr)
        : [...withoutAll, yr];
      return next.length ? next : ["All Years"];
    });
  }

  function toggleCustomTag(tag: string) {
    setCTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function handleAiAutofill() {
    setCustomError("");
    setAutofillNotice("");

    if (!cUrl.trim() && cRawText.trim().length < 25) {
      setCustomError("Paste an official hackathon URL (or event announcement text) first.");
      return;
    }

    setAutofilling(true);
    try {
      const res = await fetch("/api/community-hacks/autofill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: cUrl.trim(),
          rawText: cRawText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.extracted) {
        if (res.status === 422) setShowPasteFallback(true);
        throw new Error(data?.error || "Could not auto-fill from that link.");
      }

      const ex = data.extracted;
      if (ex.title) setCTitle(ex.title);
      if (ex.organizer) setCOrganizer(ex.organizer);
      if (ex.mode === "online" || ex.mode === "offline" || ex.mode === "hybrid") {
        setCMode(ex.mode);
      }
      if (ex.city) setCCity(ex.city);
      if (ex.deadline) setCDeadline(ex.deadline);
      if (ex.prize) setCPrize(ex.prize);
      if (ex.teamSize) setCTeamSize(ex.teamSize);
      if (Array.isArray(ex.skills) && ex.skills.length > 0) {
        setCSkills(ex.skills.join(", "));
      }
      if (Array.isArray(ex.degrees) && ex.degrees.length > 0) {
        setCDegrees(ex.degrees);
      }
      if (Array.isArray(ex.years) && ex.years.length > 0) {
        setCYears(ex.years);
      }
      if (Array.isArray(ex.tags)) {
        setCTags(ex.tags);
      }
      if (ex.description) setCDescription(ex.description);

      const missingDeadlineNote = !ex.deadline
        ? " Deadline was not found on the page — please select it manually."
        : "";
      setAutofillNotice(
        `AI filled the details below. Review and edit anything before publishing.${missingDeadlineNote}`
      );
    } catch (err) {
      setCustomError(err instanceof Error ? err.message : "AI auto-fill failed.");
    } finally {
      setAutofilling(false);
    }
  }

  // Phase 4: Publish Community College/Local Hackathon via Supabase API
  async function handleAddCustom(e: React.FormEvent) {
    e.preventDefault();
    setCustomError("");

    if (!cTitle.trim() || !cDeadline || !cUrl.trim()) {
      setCustomError("Please fill in the hackathon name, deadline, and official registration URL.");
      return;
    }

    setSubmittingCustom(true);
    try {
      const res = await fetch("/api/community-hacks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: cTitle.trim(),
          organizer: cOrganizer.trim() || "Student Submitted",
          city: cMode === "online" ? "Online / Remote" : cCity.trim(),
          mode: cMode,
          deadline: cDeadline,
          prize: cPrize.trim() || "Prizes & Certificates",
          teamSize: cTeamSize.trim() || "1-4 Members",
          description: cDescription.trim(),
          skills: cSkills,
          degrees: cDegrees,
          years: cYears,
          tags: cTags,
          url: cUrl.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.event) {
        throw new Error(data?.error || "Could not publish hackathon right now.");
      }
      if (typeof data.message === "string" && data.message) {
        setAutofillNotice(data.message);
      }

      const publishedEv = data.event as HackathonEvent;
      setCommunityEvents((prev) => [publishedEv, ...prev.filter((ev) => ev.id !== publishedEv.id)]);
      persistTracked({ ...tracked, [publishedEv.id]: "saved" });

      setCTitle("");
      setCOrganizer("");
      setCTeamSize("1-4 Members");
      setCDescription("");
      setCDegrees(["All Degrees"]);
      setCYears(["All Years"]);
      setCTags(["free_entry"]);
      setCUrl("");
      setCRawText("");
      setAutofillNotice("");
      setShowPasteFallback(false);
      setShowCustomModal(false);
    } catch (err) {
      setCustomError(err instanceof Error ? err.message : "Failed to publish hackathon.");
    } finally {
      setSubmittingCustom(false);
    }
  }

  function handleDeleteCustom(id: string) {
    const nextCustom = customEvents.filter((ev) => ev.id !== id);
    setCustomEvents(nextCustom);
    safeStorage.setItem("proofum_custom_hackathons", JSON.stringify(nextCustom));
    if (tracked[id]) {
      const nextTracked = { ...tracked };
      delete nextTracked[id];
      persistTracked(nextTracked);
    }
  }

  // Upgrade #7: War Room Note persistence
  function updateActiveWarNote(patch: Partial<WarRoomNote>) {
    if (!activeWarEvent) return;
    const current = warRooms[activeWarEvent.id] ?? DEFAULT_WAR_ROOM;
    const updated: WarRoomNote = { ...current, ...patch };
    const nextMap = { ...warRooms, [activeWarEvent.id]: updated };
    setWarRooms(nextMap);
    safeStorage.setItem("proofum_warroom_notes", JSON.stringify(nextMap));
  }

  function toggleWarCheck(key: keyof WarRoomNote["checklist"]) {
    if (!activeWarEvent) return;
    const current = warRooms[activeWarEvent.id] ?? DEFAULT_WAR_ROOM;
    updateActiveWarNote({
      checklist: { ...current.checklist, [key]: !current.checklist[key] },
    });
  }

  // Bridge to /resume: Tailor Resume for This Specific Hackathon
  function handleTailorForHackathon(ev: HackathonEvent) {
    const target: TailorTarget = {
      source: "hackathon",
      title: ev.title,
      skills: ev.skills,
      description: `${ev.description || ""} Platform: ${ev.platform}. Mode: ${ev.mode} (${ev.city}). Prize: ${ev.prize}. Eligible Degrees: ${(ev.degrees || ["All Degrees"]).join(", ")}.`,
    };
    safeStorage.setItem("proofum_tailor_target", JSON.stringify(target));
    router.push("/resume");
  }

  const filteredWithMatch = useMemo(() => {
    const list = allEvents
      .filter((ev) => {
        if (modeFilter === "tracked" && !tracked[ev.id]) return false;
        if (modeFilter !== "all" && modeFilter !== "tracked" && ev.mode !== modeFilter) {
          return false;
        }
        if (cityFilter !== "All Cities" && ev.city !== cityFilter) return false;
        if (platformFilter !== "All Platforms" && ev.platform !== platformFilter) return false;
        if (devVerifiedOnly && ev.verificationStatus !== "dev_verified") return false;

        const activeDeg = degreeFilter !== "All Degrees" ? degreeFilter : "All";
        const activeYr = yearFilter !== "All Years" ? yearFilter : "All";

        const degState = evaluateEligibility(ev.degrees, activeDeg, "All Degrees");
        if (degState === "ineligible") return false;
        if (degState === "unclear" && !includeUnclear) return false;

        const yrState = evaluateEligibility(ev.years, activeYr, "All Years");
        if (yrState === "ineligible") return false;
        if (yrState === "unclear" && !includeUnclear) return false;

        if (activeTags.length > 0 && !activeTags.every((t) => ev.tags.includes(t))) {
          return false;
        }

        if (search.trim()) {
          const q = search.toLowerCase();
          const hay = `${ev.title} ${ev.organizer || ""} ${ev.city} ${ev.platform} ${ev.skills.join(" ")} ${ev.description || ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }

        return true;
      })
      .map((ev) => {
        const effectiveProfile: StudentFitProfile = {
          degree: degreeFilter !== "All Degrees" ? degreeFilter : fitProfile.degree,
          year: yearFilter !== "All Years" ? yearFilter : fitProfile.year,
          city: fitProfile.city,
          preferredMode: fitProfile.preferredMode,
          skills: fitProfile.skills,
        };
        return {
          ev,
          match: computeSkillMatch(ev.skills, resumeTokens),
          fit: evaluateStudentFit(ev, effectiveProfile),
        };
      });

    list.sort((a, b) => {
        const aVer = a.ev.verificationStatus === "dev_verified" ? 1 : 0;
        const bVer = b.ev.verificationStatus === "dev_verified" ? 1 : 0;
        if (aVer !== bVer) return bVer - aVer;
      if (sortBy === "match") {
        if (b.match.percent !== a.match.percent) return b.match.percent - a.match.percent;
      }
      const aConf = isConfirmedDeadline(a.ev.deadline);
      const bConf = isConfirmedDeadline(b.ev.deadline);
      if (aConf && !bConf) return -1;
      if (!aConf && bConf) return 1;
      return a.ev.deadline.localeCompare(b.ev.deadline);
    });

    return list;
  }, [
    allEvents,
    modeFilter,
    cityFilter,
    platformFilter,
    degreeFilter,
    yearFilter,
    includeUnclear,
    fitProfile,
    activeTags,
    search,
    tracked,
    resumeTokens,
    sortBy,
  ]);

  const trackedCount = Object.keys(tracked).length;

  function resetAllFilters() {
    setSearch("");
    setModeFilter("all");
    setCityFilter("All Cities");
    setDegreeFilter("All Degrees");
    setYearFilter("All Years");
    setPlatformFilter("All Platforms");
    setActiveTags([]);
  }

  const activeFilterCount =
    (modeFilter !== "all" ? 1 : 0) +
    (cityFilter !== "All Cities" ? 1 : 0) +
    (degreeFilter !== "All Degrees" ? 1 : 0) +
    (yearFilter !== "All Years" ? 1 : 0) +
    (platformFilter !== "All Platforms" ? 1 : 0) +
    activeTags.length +
    (!includeUnclear ? 1 : 0);

  return (
    <main className="max-w-6xl mx-auto px-4 py-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/60 text-teal-700 dark:text-teal-300 text-xs font-medium mb-3">
            <Radar className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            Auto-Syncs Every 6h {meta ? `• Synced ${meta.lastSynced}` : ""}
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Smart Hackathon <span className="bg-gradient-to-r from-teal-600 to-cyan-500 dark:from-teal-400 dark:to-cyan-400 bg-clip-text text-transparent">Radar</span>
          </h1>
          <p className="text-slate-600 text-sm mt-1">
            Filter real hackathons by city, degree, year, and resume screening—then tailor your resume in 1 click.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => setReloadTick((t) => t + 1)}
            title="Reload the latest synced hackathon feed"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-100 border border-[#BFDBFE] dark:border-slate-700 disabled:opacity-60 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-teal-700 dark:text-[#60A5FA] ${loading ? "animate-spin" : ""}`} />
            {loading ? "Refreshing..." : "Refresh"}
          </button>
          <button
            type="button"
            onClick={() => setShowCustomModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-teal-600 hover:bg-[#0F172A] text-white transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Local / College Hack
          </button>
          <div className="px-4 py-2.5 rounded-xl bg-white border border-[#DBEAFE] text-xs sm:text-sm">
            <span className="text-slate-600">Showing: </span>
            <span className="font-bold text-[#0F172A]">{filteredWithMatch.length}</span>
            <span className="text-zinc-600 mx-1.5">|</span>
            <span className="text-slate-600">Tracked: </span>
            <span className="font-bold text-teal-700">{trackedCount}</span>
          </div>
        </div>
      </div>

            {/* Radar Category Tabs */}
      <nav
        aria-label="Opportunity categories"
        className="mb-6 flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-white border border-[#DBEAFE] shadow-2xs"
      >
        {RADAR_TABS.map((tab) => {
          const isActive = activeRadarTab === tab.id;
          const Icon =
            tab.id === "hackathons"
              ? Radar
              : tab.id === "scholarships"
              ? GraduationCap
              : tab.id === "funding"
              ? Landmark
              : Presentation;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveRadarTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                isActive
                  ? "bg-teal-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-[#EFF6FF] hover:text-[#0F172A]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full font-mono text-[10px] font-bold ${
                  tab.live
                    ? isActive
                      ? "bg-white/20 text-white"
                      : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : isActive
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-500 border border-slate-200"
                }`}
              >
                {tab.live ? "Live" : "Soon"}
              </span>
            </button>
          );
        })}
      </nav>

      {activeRadarTab === "hackathons" ? (
        <>
      {/* Eligibility Checker (Your Profile) */}
      <section className="mb-5 rounded-2xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-start sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <UserCheck className="w-4 h-4 text-teal-600 dark:text-[#60A5FA] shrink-0" />
              <span className="font-bold text-[#0F172A] dark:text-white">
                Eligibility Checker (Your Profile)
              </span>
              {(fitProfile.degree !== "All" ||
                fitProfile.year !== "All" ||
                fitProfile.city.trim() ||
                fitProfile.skills.trim() ||
                fitProfile.preferredMode !== "any") && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60">
                  Active
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Set your degree, year, city, and skills once—every hackathon card will automatically show if you are eligible or should double-check rules.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {resumeTokens.length === 0 ? (
              <Link
                href="/resume"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/60 text-teal-700 dark:text-teal-300 text-xs font-semibold hover:bg-teal-100 dark:hover:bg-teal-900/50 transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Add Resume for Skill Match
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                Resume Linked ({resumeTokens.length} skills)
              </span>
            )}
            {(fitProfile.degree !== "All" ||
              fitProfile.year !== "All" ||
              fitProfile.city.trim() ||
              fitProfile.skills.trim() ||
              fitProfile.preferredMode !== "any") && (
              <button
                type="button"
                onClick={clearFitProfile}
                className="text-xs text-slate-500 hover:text-red-600 cursor-pointer px-1.5"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowFitPanel((v) => !v)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800/60 hover:bg-teal-100/80 dark:hover:bg-teal-900/50 transition cursor-pointer"
            >
              {showFitPanel ? "Done" : "Set My Eligibility"}
            </button>
          </div>
        </div>

        {showFitPanel && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Your Degree</span>
              <select
                value={fitProfile.degree}
                onChange={(e) => updateFitProfile({ degree: e.target.value })}
                className="px-3 py-2 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-[#0F172A] dark:text-white"
              >
                <option value="All">Any Degree</option>
                <option value="B.Tech / B.E.">B.Tech / B.E.</option>
                <option value="B.Sc / BCA">B.Sc / BCA</option>
                <option value="M.Tech / MCA">M.Tech / MCA</option>
                <option value="MBA / Management">MBA / Management</option>
                <option value="High School">High School</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Current Year</span>
              <select
                value={fitProfile.year}
                onChange={(e) => updateFitProfile({ year: e.target.value })}
                className="px-3 py-2 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-[#0F172A] dark:text-white"
              >
                <option value="All">Any Year</option>
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="3rd Year">3rd Year</option>
                <option value="Final Year">Final Year</option>
                <option value="Graduates / Pros">Graduates / Pros</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Preferred Format</span>
              <select
                value={fitProfile.preferredMode}
                onChange={(e) =>
                  updateFitProfile({
                    preferredMode: e.target.value as StudentFitProfile["preferredMode"],
                  })
                }
                className="px-3 py-2 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-[#0F172A] dark:text-white"
              >
                <option value="any">Any Mode</option>
                <option value="online">Online</option>
                <option value="offline">Offline</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Home City</span>
              <input
                type="text"
                value={fitProfile.city}
                onChange={(e) => updateFitProfile({ city: e.target.value })}
                placeholder="e.g., Bengaluru"
                className="px-3 py-2 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-[#0F172A] dark:text-white"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Extra Skills</span>
              <input
                type="text"
                value={fitProfile.skills}
                onChange={(e) => updateFitProfile({ skills: e.target.value })}
                placeholder="Python, AI, IoT"
                className="px-3 py-2 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-[#0F172A] dark:text-white"
              />
            </label>
          </div>
        )}
      </section>

      {/* Compact Search + Sort + Filter Drawer Bar */}
      <section className="bg-white dark:bg-[#111A2E] shadow-2xs border border-[#DBEAFE] dark:border-slate-800 rounded-2xl p-3.5 sm:p-4 mb-6 space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search hackathon, organizer, city, or skill (AI, Python, Web3)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Sort hackathons"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "deadline" | "match")}
              className="px-3 py-2.5 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 text-xs font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
            >
              <option value="match">Sort: Highest Skill Match</option>
              <option value="deadline">Sort: Soonest Deadline</option>
            </select>

            <button
              type="button"
              onClick={() => setModeFilter(modeFilter === "tracked" ? "all" : "tracked")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                modeFilter === "tracked"
                  ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                  : "bg-[#F8FAFF] dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-[#DBEAFE] dark:border-slate-700 hover:border-[#3B82F6]"
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              Tracked ({trackedCount})
            </button>

            <button
              type="button"
              onClick={() => setShowFilterDrawer(true)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                activeFilterCount > 0
                  ? "bg-[#0F172A] dark:bg-[#2563EB] text-white border-[#0F172A] dark:border-[#2563EB]"
                  : "bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-[#93C5FD] border-[#BFDBFE] dark:border-slate-700 hover:bg-[#DBEAFE]"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-white/20 text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Active Filter Pills Summary */}
        {activeFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#DBEAFE]/70 dark:border-slate-800 text-xs">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
              Active:
            </span>
            {modeFilter !== "all" && (
              <button
                type="button"
                onClick={() => setModeFilter("all")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-[#93C5FD] font-medium capitalize cursor-pointer"
              >
                {modeFilter} <X className="w-3 h-3" />
              </button>
            )}
            {cityFilter !== "All Cities" && (
              <button
                type="button"
                onClick={() => setCityFilter("All Cities")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-[#93C5FD] font-medium cursor-pointer"
              >
                {cityFilter} <X className="w-3 h-3" />
              </button>
            )}
            {degreeFilter !== "All Degrees" && (
              <button
                type="button"
                onClick={() => setDegreeFilter("All Degrees")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-[#93C5FD] font-medium cursor-pointer"
              >
                {degreeFilter} <X className="w-3 h-3" />
              </button>
            )}
            {yearFilter !== "All Years" && (
              <button
                type="button"
                onClick={() => setYearFilter("All Years")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-[#93C5FD] font-medium cursor-pointer"
              >
                {yearFilter} <X className="w-3 h-3" />
              </button>
            )}
            {platformFilter !== "All Platforms" && (
              <button
                type="button"
                onClick={() => setPlatformFilter("All Platforms")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-[#93C5FD] font-medium cursor-pointer"
              >
                {platformFilter} <X className="w-3 h-3" />
              </button>
            )}
            {activeTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-[#93C5FD] font-medium cursor-pointer"
              >
                {TAG_LABELS[tag] || tag} <X className="w-3 h-3" />
              </button>
            ))}
            {!includeUnclear && (
              <button
                type="button"
                onClick={() => setIncludeUnclear(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] dark:bg-slate-800 text-[#1D4ED8] dark:text-[#93C5FD] font-medium cursor-pointer"
              >
                Confirmed eligibility only <X className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                resetAllFilters();
                setIncludeUnclear(true);
              }}
              className="ml-auto text-xs font-semibold text-slate-500 hover:text-red-600 underline cursor-pointer"
            >
              Reset All
            </button>
          </div>
        )}
      </section>

      {/* Slide-Over Filter Drawer */}
      {showFilterDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Filter hackathons">
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setShowFilterDrawer(false)}
          />
          <aside className="relative z-10 w-96 max-w-[92vw] h-full bg-white dark:bg-[#0F172A] border-l border-[#DBEAFE] dark:border-slate-800 shadow-2xl flex flex-col">
            <div className="px-5 h-16 flex items-center justify-between border-b border-[#DBEAFE] dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
                <h2 className="text-sm font-bold text-[#0F172A] dark:text-white">
                  Filter Hackathons
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowFilterDrawer(false)}
                aria-label="Close filters"
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {/* Event Mode */}
              <div className="space-y-2">
                <p className="font-bold uppercase tracking-wider text-[11px] text-slate-500 dark:text-slate-400">
                  Event Format
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {["all", "online", "offline", "hybrid", "tracked"].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setModeFilter(mode)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold capitalize transition cursor-pointer ${
                        modeFilter === mode
                          ? "bg-[#1D4ED8] text-white"
                          : "bg-[#F8FAFF] dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-[#DBEAFE] dark:border-slate-700 hover:border-[#3B82F6]"
                      }`}
                    >
                      {mode === "tracked" ? `Tracked (${trackedCount})` : mode}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dropdown Filters */}
              <div className="space-y-3 pt-2 border-t border-[#DBEAFE] dark:border-slate-800">
                <label className="flex flex-col gap-1.5">
                  <span className="font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" /> City / Location
                  </span>
                  <select
                    value={cityFilter}
                    onChange={(e) => setCityFilter(e.target.value)}
                    className="rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 px-3 py-2.5 text-xs text-[#0F172A] dark:text-white"
                  >
                    {cityOptions.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" /> Eligible Degree
                  </span>
                  <select
                    value={degreeFilter}
                    onChange={(e) => setDegreeFilter(e.target.value)}
                    className="rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 px-3 py-2.5 text-xs text-[#0F172A] dark:text-white"
                  >
                    {DEGREE_OPTIONS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" /> Study Year
                  </span>
                  <select
                    value={yearFilter}
                    onChange={(e) => setYearFilter(e.target.value)}
                    className="rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 px-3 py-2.5 text-xs text-[#0F172A] dark:text-white"
                  >
                    {YEAR_OPTIONS.map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" /> Platform
                  </span>
                  <select
                    value={platformFilter}
                    onChange={(e) => setPlatformFilter(e.target.value)}
                    className="rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 px-3 py-2.5 text-xs text-[#0F172A] dark:text-white"
                  >
                    {platformOptions.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Requirements & Perks */}
              <div className="space-y-2 pt-2 border-t border-[#DBEAFE] dark:border-slate-800">
                <p className="font-bold uppercase tracking-wider text-[11px] text-slate-500 dark:text-slate-400">
                  Requirements &amp; Perks
                </p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(TAG_LABELS).map(([key, label]) => {
                    const active = activeTags.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleTag(key)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                          active
                            ? "bg-[#DBEAFE] dark:bg-[#1D4ED8]/30 border-[#3B82F6] text-[#1D4ED8] dark:text-[#93C5FD]"
                            : "bg-[#F8FAFF] dark:bg-slate-900 border-[#DBEAFE] dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#93C5FD]"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Unclear Eligibility Toggle */}
              <div className="pt-2 border-t border-[#DBEAFE] dark:border-slate-800">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeUnclear}
                    onChange={(e) => setIncludeUnclear(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                  />
                  <span className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Include events with unverified or unclear eligibility rules
                  </span>
                </label>
              </div>
            </div>

            <div className="p-4 border-t border-[#DBEAFE] dark:border-slate-800 flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  resetAllFilters();
                  setIncludeUnclear(true);
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold border border-[#DBEAFE] dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setShowFilterDrawer(false)}
                className="flex-1 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#1D4ED8] hover:bg-[#0F172A] text-white transition cursor-pointer"
              >
                Show {filteredWithMatch.length} Hackathons
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Hackathon Cards */}
      {fetchError && allEvents.length > 0 && (
        <div className="mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Live feed failed to load ({fetchError}). Showing your local custom hackathons only.
          </span>
          <button
            type="button"
            onClick={() => setReloadTick((t) => t + 1)}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white border border-amber-300 font-semibold hover:bg-amber-100 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-label="Loading hackathons">
          {[0, 1, 2].map((n) => (
            <div
              key={n}
              className="rounded-2xl bg-white border border-[#DBEAFE] p-5 space-y-3 animate-pulse"
            >
              <div className="flex justify-between">
                <div className="h-5 w-20 rounded-md bg-slate-200" />
                <div className="h-5 w-24 rounded-md bg-slate-200" />
              </div>
              <div className="h-5 w-3/4 rounded bg-slate-200" />
              <div className="h-3.5 w-1/2 rounded bg-slate-100" />
              <div className="h-12 w-full rounded-xl bg-slate-100" />
              <div className="flex gap-2 pt-2">
                <div className="h-8 flex-1 rounded-xl bg-slate-200" />
                <div className="h-8 w-24 rounded-xl bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : fetchError && allEvents.length === 0 ? (
        <div className="text-center py-14 bg-red-50/60 border border-red-200 rounded-2xl space-y-3">
          <AlertTriangle className="w-6 h-6 text-red-600 mx-auto" />
          <p className="text-red-800 font-semibold text-sm">
            Could not load the live hackathon feed.
          </p>
          <p className="text-red-700/80 text-xs">{fetchError}</p>
          <button
            type="button"
            onClick={() => setReloadTick((t) => t + 1)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry Feed
          </button>
        </div>
      ) : filteredWithMatch.length === 0 ? (
        <div className="text-center py-14 bg-[#F8FAFF] border border-[#DBEAFE] rounded-2xl">
          <p className="text-slate-700 font-medium">No hackathons match those filters.</p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="mt-3 text-xs px-4 py-2 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 text-[#1D4ED8] cursor-pointer"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredWithMatch.map(({ ev, match, fit }) => {
            const deadlineOk = isConfirmedDeadline(ev.deadline);
            const daysLeft = getDaysLeft(ev.deadline);
            const hasFitCriteria =
              degreeFilter !== "All Degrees" ||
              yearFilter !== "All Years" ||
              fitProfile.degree !== "All" ||
              fitProfile.year !== "All" ||
              fitProfile.preferredMode !== "any" ||
              Boolean(fitProfile.city.trim()) ||
              Boolean(fitProfile.skills.trim());
            const status = tracked[ev.id];
            const needsResume = Boolean(ev.requiresResume || ev.tags.includes("resume_required"));
            const hasWarNotes = Boolean(warRooms[ev.id]?.pitchIdea || warRooms[ev.id]?.repoUrl);

            return (
              <article
                key={ev.id}
                className={
                  ev.verificationStatus === "dev_verified"
                    ? "relative overflow-hidden bg-gradient-to-b from-emerald-50/55 via-white to-white dark:from-emerald-950/30 dark:via-[#111A2E] dark:to-[#111A2E] shadow-[0_10px_28px_-10px_rgba(16,185,129,0.35)] border-2 border-emerald-500/80 dark:border-emerald-500/70 ring-1 ring-emerald-500/15 rounded-2xl p-5 flex flex-col justify-between gap-4 transition"
                    : "bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] hover:border-[#3B82F6] rounded-2xl p-5 flex flex-col justify-between gap-4 transition"
                }
              >
                <div>
                  {ev.verificationStatus === "dev_verified" && (
                    <div className="-mx-5 -mt-5 mb-4 px-4 py-2 bg-gradient-to-r from-emerald-600 via-emerald-600 to-teal-600 text-white flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider">
                        <svg
                          className="w-3.5 h-3.5 shrink-0"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                          <path d="m9 12 2 2 4-4" />
                        </svg>
                        Verified by Developer
                      </span>
                      <span className="text-[10px] font-medium text-emerald-50/95">
                        Official link &amp; rules checked
                      </span>
                    </div>
                  )}
                  {/* Top Badges Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-0.5 text-xs font-semibold rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]">
                        {ev.platform}
                      </span>
                      {ev.verificationStatus === "auto_verified" && (
                        <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-sky-50 border border-sky-200 text-sky-700">
                          Auto-Verified
                        </span>
                      )}
                      {resumeTokens.length > 0 && match.percent > 0 && (
                        <span className="px-2.5 py-0.5 text-xs font-bold rounded-md bg-[#EFF6FF] border border-[#93C5FD] text-[#1D4ED8]">
                          {match.percent}% Skill Match
                        </span>
                      )}
                      {hasFitCriteria && (
                        <span
                          className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border ${
                            fit.status === "strong"
                              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                              : fit.status === "verify"
                              ? "bg-amber-50 border-amber-200 text-amber-700"
                              : "bg-red-50 border-red-200 text-red-700"
                          }`}
                        >
                          {fit.label}
                        </span>
                      )}
                      {needsResume && (
                        <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-amber-50 border border-amber-200 text-amber-700">
                          Resume Screening
                        </span>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-md ${
                        !deadlineOk
                          ? "bg-slate-100 text-slate-600 border border-slate-200"
                          : daysLeft <= 10
                          ? "bg-amber-50 text-amber-700 border border-amber-200"
                          : "bg-[#EFF6FF] text-slate-700"
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      {!deadlineOk
                        ? "Deadline not confirmed"
                        : daysLeft > 0
                        ? `${daysLeft}d left`
                        : "Closing Soon"}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-[#0F172A] leading-snug">{ev.title}</h2>
                  {ev.organizer && (
                    <p className="text-xs text-slate-500 mt-0.5">{ev.organizer}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 mt-2.5">
                    <span className="inline-flex items-center gap-1 capitalize">
                      <MapPin className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      {ev.mode} • {ev.city}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#0F172A] font-medium">
                      <Trophy className="w-3.5 h-3.5 text-amber-700" />
                      {ev.prize}
                    </span>
                    {ev.teamSize && (
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-[#1D4ED8]" />
                        {ev.teamSize}
                      </span>
                    )}
                  </div>

                  {/* Eligibility Summary */}
                  <p className="text-[11px] text-slate-500 mt-2">
                    Degrees: {(ev.degrees || ["Check Eligibility"]).join(", ")} • Years:{" "}
                    {(ev.years || ["Check Eligibility"]).join(", ")}
                  </p>
                  {hasFitCriteria && fit.reasons.length > 0 && (
                    <p className="text-[11px] text-[#1D4ED8] font-medium mt-1">
                      Fit check: {fit.reasons.join(" • ")}
                    </p>
                  )}

                  {/* Quality Tags */}
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {ev.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]"
                      >
                        {TAG_LABELS[tag] ?? tag}
                      </span>
                    ))}
                  </div>

                  {/* Skills (highlight matched skills from resume) */}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {ev.skills.map((skill) => {
                      const isHit = match.matched.includes(skill);
                      return (
                        <span
                          key={skill}
                          className={`px-2 py-0.5 rounded-md text-[11px] border ${
                            isHit
                              ? "bg-[#DBEAFE] border-[#93C5FD] text-[#1D4ED8] font-medium"
                              : "bg-[#F8FAFF] border-[#DBEAFE] text-slate-600"
                          }`}
                        >
                          {isHit ? `✓ ${skill}` : skill}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Action Bar */}
                <div className="space-y-2.5 pt-3 border-t border-[#DBEAFE]">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleTrack(ev.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        status
                          ? "bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]"
                          : "bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 text-[#0F172A]"
                      }`}
                    >
                      {status ? (
                        <>
                          <BookmarkCheck className="w-3.5 h-3.5" />
                          Tracked
                        </>
                      ) : (
                        <>
                          <Bookmark className="w-3.5 h-3.5" />
                          Track
                        </>
                      )}
                    </button>

                    {status && (
                      <button
                        type="button"
                        onClick={() => cycleStatus(ev.id)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium capitalize bg-[#DBEAFE] text-[#1D4ED8] border border-[#BFDBFE] hover:bg-[#DBEAFE] cursor-pointer"
                      >
                        {status}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setActiveWarEvent(ev)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                        hasWarNotes
                          ? "bg-[#DBEAFE] border-[#93C5FD] text-[#1D4ED8]"
                          : "bg-[#F8FAFF] border-[#DBEAFE] text-slate-700 hover:border-[#93C5FD]"
                      }`}
                    >
                      <ClipboardList className="w-3.5 h-3.5" />
                      War Room
                    </button>

                    <button
                      type="button"
                      disabled={!deadlineOk}
                      onClick={() => downloadHackathonIcs(ev)}
                      title={
                        deadlineOk
                          ? "Download .ics calendar reminder"
                          : "Official deadline not confirmed yet"
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#F8FAFF] border border-[#DBEAFE] text-slate-700 hover:border-[#3B82F6] hover:text-[#1D4ED8] disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      .ics
                    </button>

                    {ev.isCustom && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustom(ev.id)}
                        title="Delete custom hackathon"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 cursor-pointer ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleTailorForHackathon(ev)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        needsResume
                          ? "bg-[#1D4ED8] text-white hover:bg-[#0F172A]"
                          : "bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] hover:bg-[#DBEAFE]"
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Tailor Resume for This Hack
                    </button>

                    <a
                      href={/^https?:\/\//i.test(ev.url) ? ev.url : "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-[#1D4ED8] transition"
                    >
                      Open Event
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      
        </>
      ) : (() => {
        const info = COMING_SOON_INFO[activeRadarTab];

        return (
          <section className="rounded-3xl bg-white border border-[#DBEAFE] p-7 sm:p-10 shadow-[0_6px_24px_-12px_rgba(15,23,42,0.1)] max-w-3xl mx-auto space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                <Clock className="w-3.5 h-3.5" />
                Coming Soon
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                Zero placeholder data &middot; Verified sources only
              </span>
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#0F172A]">
                {info.title}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {info.summary}
              </p>
            </div>

            <div className="rounded-2xl bg-[#F8FAFF] border border-[#DBEAFE] p-5 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                Planned Before Launch
              </p>
              <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 list-disc pl-5">
                {info.planned.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setActiveRadarTab("hackathons")}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#1D4ED8] hover:bg-[#0F172A] text-white transition cursor-pointer"
              >
                <Radar className="w-3.5 h-3.5" />
                Back to Live Hackathons
              </button>
            </div>
          </section>
        );
      })()}

      {/* Upgrade #7: Slide-Over Hackathon War Room Drawer */}
      {activeWarEvent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-md bg-[#F8FAFF] border-l border-[#DBEAFE] h-full overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#DBEAFE] pb-4">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#1D4ED8] font-bold">
                  Hackathon War Room (Saved Locally)
                </p>
                <h2 className="text-lg font-bold text-[#0F172A] mt-1">
                  {activeWarEvent.title}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Deadline: {activeWarEvent.deadline} • {activeWarEvent.city}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveWarEvent(null)}
                className="p-1.5 rounded-lg bg-white text-slate-600 hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const note = warRooms[activeWarEvent.id] ?? DEFAULT_WAR_ROOM;
              return (
                <div className="space-y-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700">
                      Team Members &amp; Roles
                    </span>
                    <input
                      value={note.teamMembers}
                      onChange={(e) => updateActiveWarNote({ teamMembers: e.target.value })}
                      placeholder="e.g., Akhlesh (Backend/Hardware), Pranav (Frontend)"
                      className="w-full rounded-xl bg-white border border-[#DBEAFE] px-3.5 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700">
                      GitHub Repository / Demo Link
                    </span>
                    <input
                      value={note.repoUrl}
                      onChange={(e) => updateActiveWarNote({ repoUrl: e.target.value })}
                      placeholder="https://github.com/username/hack-project"
                      className="w-full rounded-xl bg-white border border-[#DBEAFE] px-3.5 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700">
                      Pitch &amp; Architecture Scratchpad
                    </span>
                    <textarea
                      rows={5}
                      value={note.pitchIdea}
                      onChange={(e) => updateActiveWarNote({ pitchIdea: e.target.value })}
                      placeholder="Problem statement, MVP scope, tech stack, and judging points..."
                      className="w-full rounded-xl bg-white border border-[#DBEAFE] p-3 text-xs text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </label>

                  <div className="space-y-2 pt-2 border-t border-[#DBEAFE]">
                    <p className="text-xs font-semibold text-slate-700">
                      Submission Readiness Checklist
                    </p>
                    {(
                      [
                        ["readme", "Clean GitHub README + Setup Steps"],
                        ["demo", "Working Live Demo / Deployed URL"],
                        ["video", "2-Minute Demo Pitch Video Recorded"],
                        ["submitted", "Resume / Final Portal Form Submitted"],
                      ] as const
                    ).map(([key, label]) => {
                      const checked = note.checklist[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => toggleWarCheck(key)}
                          className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-white border border-[#DBEAFE] hover:border-[#93C5FD] text-left text-xs cursor-pointer"
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-500 shrink-0" />
                          )}
                          <span className={checked ? "line-through text-slate-500" : "text-[#0F172A]"}>
                            {label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleTailorForHackathon(activeWarEvent)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#1D4ED8] text-white hover:bg-[#0F172A] cursor-pointer"
                  >
                    <FileText className="w-4 h-4" />
                    Tailor Resume for {activeWarEvent.title.slice(0, 26)}
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Phase 4: Publish Community Local / College Hackathon Modal */}
      {showCustomModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleAddCustom}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#F8FAFF] dark:bg-[#0F172A] border border-[#DBEAFE] dark:border-slate-700 rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
                  Share a College / Local Hackathon
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Paste the event link to auto-fill with AI, or fill manually — then review and publish.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowCustomModal(false);
                  setCustomError("");
                  setAutofillNotice("");
                }}
                className="text-slate-500 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* AI Auto-Fill Box */}
            <div className="rounded-xl bg-[#EFF6FF] dark:bg-slate-800/80 border border-[#BFDBFE] dark:border-slate-700 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#1D4ED8] dark:text-[#93C5FD]">
                  <Sparkles className="w-3.5 h-3.5" />
                  Official Event URL &amp; AI Auto-Fill
                </span>
                <button
                  type="button"
                  onClick={() => setShowPasteFallback((v) => !v)}
                  className="text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-[#1D4ED8] underline cursor-pointer"
                >
                  {showPasteFallback ? "Hide pasted text" : "Paste poster / WhatsApp text"}
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  required
                  type="url"
                  value={cUrl}
                  onChange={(e) => setCUrl(e.target.value)}
                  placeholder="https://www.iisc-ai-symposium.com/competitions"
                  className="flex-1 rounded-xl bg-white dark:bg-slate-900 border border-[#BFDBFE] dark:border-slate-700 px-3 py-2 text-xs text-[#0F172A] dark:text-white"
                />
                <button
                  type="button"
                  disabled={autofilling}
                  onClick={handleAiAutofill}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#1D4ED8] hover:bg-[#0F172A] text-white disabled:opacity-60 transition cursor-pointer shrink-0"
                >
                  {autofilling ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {autofilling ? "Reading..." : "Auto-Fill AI"}
                </button>
              </div>

              {showPasteFallback && (
                <textarea
                  rows={3}
                  value={cRawText}
                  onChange={(e) => setCRawText(e.target.value)}
                  placeholder="Optional: paste WhatsApp announcement, Unstop text, or brochure details if the website blocks automated reading..."
                  className="w-full rounded-xl bg-white dark:bg-slate-900 border border-[#BFDBFE] dark:border-slate-700 px-3 py-2 text-xs text-[#0F172A] dark:text-white resize-none"
                />
              )}
            </div>

            {autofillNotice && (
              <div className="flex items-start gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 p-3 text-xs text-emerald-800 dark:text-emerald-300">
                <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{autofillNotice}</span>
              </div>
            )}

            {customError && (
              <div className="flex items-start gap-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 p-3 text-xs text-red-700 dark:text-red-300">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{customError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span>Hackathon / Competition Name *</span>
                <input
                  required
                  value={cTitle}
                  onChange={(e) => setCTitle(e.target.value)}
                  placeholder="e.g., AI Symposium 2027"
                  className="w-full rounded-xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 px-3 py-2 text-xs font-normal text-[#0F172A] dark:text-white"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span>College / Organizer</span>
                <input
                  value={cOrganizer}
                  onChange={(e) => setCOrganizer(e.target.value)}
                  placeholder="e.g., IISc Bengaluru / Club Name"
                  className="w-full rounded-xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 px-3 py-2 text-xs font-normal text-[#0F172A] dark:text-white"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span>Format *</span>
                <select
                  value={cMode}
                  onChange={(e) => setCMode(e.target.value as "online" | "offline" | "hybrid")}
                  className="rounded-xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 px-3 py-2 text-xs font-normal text-[#0F172A] dark:text-white"
                >
                  <option value="offline">Offline</option>
                  <option value="online">Online</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span>City / Venue *</span>
                <input
                  required={cMode !== "online"}
                  disabled={cMode === "online"}
                  value={cMode === "online" ? "Online / Remote" : cCity}
                  onChange={(e) => setCCity(e.target.value)}
                  placeholder="e.g., Bengaluru (IISc)"
                  className="rounded-xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 px-3 py-2 text-xs font-normal text-[#0F172A] dark:text-white disabled:opacity-60"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span>Deadline *</span>
                <input
                  required
                  type="date"
                  value={cDeadline}
                  onChange={(e) => setCDeadline(e.target.value)}
                  className="rounded-xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 px-3 py-2 text-xs font-normal text-[#0F172A] dark:text-white"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span>Prize Pool</span>
                <input
                  value={cPrize}
                  onChange={(e) => setCPrize(e.target.value)}
                  placeholder="e.g., ₹1.1L + Certificates"
                  className="rounded-xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 px-3 py-2 text-xs font-normal text-[#0F172A] dark:text-white"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span>Team Size</span>
                <input
                  value={cTeamSize}
                  onChange={(e) => setCTeamSize(e.target.value)}
                  placeholder="e.g., 1-4 Members"
                  className="rounded-xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 px-3 py-2 text-xs font-normal text-[#0F172A] dark:text-white"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <span>Skills &amp; Themes (comma-separated)</span>
              <input
                value={cSkills}
                onChange={(e) => setCSkills(e.target.value)}
                placeholder="e.g., AI, Python, Robotics, Research, Open Innovation"
                className="w-full rounded-xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 px-3 py-2 text-xs font-normal text-[#0F172A] dark:text-white"
              />
            </label>

            {/* Eligible Degrees */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Eligible Degrees
              </span>
              <div className="flex flex-wrap gap-1.5">
                {COMMUNITY_DEGREE_OPTIONS.map((deg) => {
                  const active = cDegrees.includes(deg);
                  return (
                    <button
                      key={deg}
                      type="button"
                      onClick={() => toggleCustomDegree(deg)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                        active
                          ? "bg-[#DBEAFE] dark:bg-[#1D4ED8]/30 border-[#3B82F6] text-[#1D4ED8] dark:text-[#93C5FD]"
                          : "bg-white dark:bg-slate-900 border-[#DBEAFE] dark:border-slate-700 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {deg}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Eligible Study Years */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Eligible Study Years
              </span>
              <div className="flex flex-wrap gap-1.5">
                {COMMUNITY_YEAR_OPTIONS.map((yr) => {
                  const active = cYears.includes(yr);
                  return (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => toggleCustomYear(yr)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                        active
                          ? "bg-[#DBEAFE] dark:bg-[#1D4ED8]/30 border-[#3B82F6] text-[#1D4ED8] dark:text-[#93C5FD]"
                          : "bg-white dark:bg-slate-900 border-[#DBEAFE] dark:border-slate-700 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {yr}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Requirements & Perks Tags */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Requirements &amp; Perks (toggle any that apply)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {COMMUNITY_TAG_OPTIONS.map(([key, label]) => {
                  const active = cTags.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleCustomTag(key)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                        active
                          ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300"
                          : "bg-white dark:bg-slate-900 border-[#DBEAFE] dark:border-slate-700 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex flex-col gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <span>Short Description, Tracks &amp; Eligibility Notes</span>
              <textarea
                rows={3}
                maxLength={320}
                value={cDescription}
                onChange={(e) => setCDescription(e.target.value)}
                placeholder="e.g., Open to students from all disciplines. Tracks: Research Poster, AI Hackathon, Paper Pitch."
                className="w-full rounded-xl bg-white dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-700 px-3 py-2 text-xs font-normal text-[#0F172A] dark:text-white resize-none"
              />
            </label>

            <button
              type="submit"
              disabled={submittingCustom || autofilling}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold bg-[#1D4ED8] text-white hover:bg-[#0F172A] disabled:opacity-60 transition cursor-pointer"
            >
              {submittingCustom && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              {submittingCustom ? "Publishing to Radar..." : "Confirm & Publish to Proofum Radar"}
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
