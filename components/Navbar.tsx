"use client";

import { safeStorage } from "@/lib/safe-storage";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Radar,
  FileCheck2,
  Terminal,
  GraduationCap,
  BookOpen,
  Users,
  ShieldCheck,
  Menu,
  X,
  Settings,
  Sun,
  Moon,
  Monitor,
  ChevronRight,
  ArrowLeft,
  Download,
  Trash2,
  Info,
  History,
  Lock,
} from "lucide-react";
import { exportWorkspaceBackup } from "@/lib/campus-helpers";

type ThemeChoice = "light" | "dark" | "system";

const WORKSPACE_ITEMS = [
  { href: "/", label: "Overview", compactLabel: "Home", icon: LayoutDashboard, soon: false },
  { href: "/radar", label: "Hackathon Radar", compactLabel: "Radar", icon: Radar, soon: false },
  { href: "/resume", label: "Resume Studio", compactLabel: "Resume", icon: FileCheck2, soon: false },
  { href: "/prep", label: "Repo Studio", compactLabel: "Repo", icon: Terminal, soon: false },
  { href: "/learn", label: "Prep & Quiz", compactLabel: "Prep & Quiz", icon: BookOpen, soon: false },
  { href: "/campus", label: "Campus Kit", compactLabel: "Campus", icon: GraduationCap, soon: false },
  { href: "/teammates", label: "Find Teammates", compactLabel: "Teammates", icon: Users, soon: true },
];

const MOBILE_DOCK_ITEMS = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/radar", label: "Radar", icon: Radar },
  { href: "/resume", label: "Resume", icon: FileCheck2 },
  { href: "/prep", label: "Repo", icon: Terminal },
];

function applyTheme(choice: ThemeChoice) {
  const isDark =
    choice === "dark" ||
    (choice === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", isDark);
}

export default function Navbar() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerView, setDrawerView] = useState<"menu" | "settings">("menu");
  const [theme, setTheme] = useState<ThemeChoice>("light");

  useEffect(() => {
    try {
      const saved = (safeStorage.getItem("proofum_theme") as ThemeChoice | null) || "light";
      setTheme(saved);
      applyTheme(saved);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => applyTheme("system");
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [theme]);

  useEffect(() => {
    setMenuOpen(false);
    setDrawerView("menu");
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setDrawerView("menu");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  function handleThemeChange(choice: ThemeChoice) {
    setTheme(choice);
    try {
      safeStorage.setItem("proofum_theme", choice);
    } catch {
      // Ignore storage write errors
    }
    applyTheme(choice);
  }

  function handleWipeLocalData() {
    const ok = window.confirm(
      "Wipe all Proofum data saved in this browser (resumes, tracked hackathons, prep progress, campus logs)? This cannot be undone."
    );
    if (!ok) return;

    const keysToDelete: string[] = [];
    for (let i = 0; i < safeStorage.length; i++) {
      const key = safeStorage.key(i);
      if (key && key.startsWith("proofum_") && key !== "proofum_theme") {
        keysToDelete.push(key);
      }
    }
    keysToDelete.forEach((k) => safeStorage.removeItem(k));
    window.location.reload();
  }

  return (
    <>
      {/* Top Frosted Glass Header */}
      <header className="sticky top-0 z-30 border-b border-[#DBEAFE]/90 dark:border-slate-800/90 bg-[#F8FAFF]/85 dark:bg-[#090F1D]/85 backdrop-blur-xl print:hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-[#0F172A] dark:text-white hover:opacity-90 transition-opacity shrink-0"
          >
            <span className="h-8 w-8 rounded-lg bg-gradient-to-br from-[#0F172A] to-[#1D4ED8] dark:from-[#1D4ED8] dark:to-[#3B82F6] text-white flex items-center justify-center font-mono text-xs font-bold tracking-tighter shadow-sm">
              P/
            </span>
            <div className="flex flex-col leading-none">
              <span className="font-bold text-[15px] tracking-tight">
                Proof<span className="text-[#1D4ED8] dark:text-[#60A5FA]">um</span>
              </span>
              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 hidden sm:inline">
                local-first
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Pill Bar */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-0.5 p-1 rounded-full bg-white/90 dark:bg-slate-900/90 border border-[#DBEAFE] dark:border-slate-800 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.08)]"
          >
            {WORKSPACE_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition-all duration-200 ${
                    isActive
                      ? "bg-[#0F172A] dark:bg-[#2563EB] text-white font-semibold shadow-xs"
                      : "text-slate-600 dark:text-slate-300 font-medium hover:text-[#0F172A] dark:hover:text-white hover:bg-[#EFF6FF] dark:hover:bg-slate-800"
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive ? "text-[#93C5FD] dark:text-blue-100" : "text-slate-400"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.compactLabel}</span>
                  {item.soon && (
                    <span
                      className={`text-[9px] font-bold uppercase px-1.5 py-0.2 rounded-full ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300"
                      }`}
                    >
                      Soon
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Controls: Privacy & Policy + Hamburger Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/privacy"
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                pathname === "/privacy"
                  ? "bg-[#0F172A] dark:bg-[#2563EB] text-white border-[#0F172A] dark:border-[#2563EB]"
                  : "bg-white/95 dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 border-[#BFDBFE] dark:border-slate-700 hover:border-[#3B82F6] hover:bg-[#EFF6FF] dark:hover:bg-slate-800 shadow-2xs"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" aria-hidden="true" />
              <span>Privacy &amp; Policy</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setDrawerView("menu");
                setMenuOpen(true);
              }}
              aria-label="Open menu and settings"
              aria-expanded={menuOpen}
              className="inline-flex items-center justify-center h-9 w-9 rounded-xl bg-white/95 dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 border border-[#BFDBFE] dark:border-slate-700 hover:border-[#3B82F6] hover:bg-[#EFF6FF] dark:hover:bg-slate-800 transition cursor-pointer shadow-2xs"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Slide-Over Hamburger & Settings Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex justify-end print:hidden" role="dialog" aria-modal="true" aria-label="Workspace menu">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs transition-opacity"
            onClick={() => {
              setMenuOpen(false);
              setDrawerView("menu");
            }}
          />

          <aside className="relative z-10 w-80 max-w-[88vw] h-full bg-white dark:bg-[#0F172A] border-l border-[#DBEAFE] dark:border-slate-800 shadow-2xl flex flex-col">
            {/* Drawer Header */}
            <div className="px-5 h-16 flex items-center justify-between border-b border-[#DBEAFE] dark:border-slate-800 shrink-0">
              {drawerView === "settings" ? (
                <button
                  type="button"
                  onClick={() => setDrawerView("menu")}
                  className="inline-flex items-center gap-2 text-sm font-bold text-[#0F172A] dark:text-white hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Settings</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="h-7 w-7 rounded-lg bg-gradient-to-br from-[#0F172A] to-[#1D4ED8] dark:from-[#1D4ED8] dark:to-[#3B82F6] text-white flex items-center justify-center font-mono text-[11px] font-bold">
                    P/
                  </span>
                  <span className="font-bold text-sm text-[#0F172A] dark:text-white">
                    Proofum Menu
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setDrawerView("menu");
                }}
                aria-label="Close menu"
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#0F172A] dark:hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {drawerView === "menu" ? (
                <>
                  {/* Workspace Tabs */}
                  <div className="space-y-1">
                    <p className="px-2.5 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Workspace
                    </p>
                    {WORKSPACE_ITEMS.map((item) => {
                      const Icon = item.icon;
                      const isActive = pathname === item.href;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                            isActive
                              ? "bg-[#EFF6FF] dark:bg-[#1D4ED8]/20 text-[#1D4ED8] dark:text-[#60A5FA] font-semibold"
                              : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80"
                          }`}
                        >
                          <span className="flex items-center gap-3">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{item.label}</span>
                          </span>
                          {item.soon && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                              Soon
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>

                  {/* Information */}
                  <div className="space-y-1 pt-2 border-t border-[#DBEAFE]/70 dark:border-slate-800">
                    <p className="px-2.5 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Information
                    </p>
                    {[
                      { href: "/about", label: "About", icon: Info },
                      { href: "/privacy", label: "Privacy & Policy", icon: ShieldCheck },
                      { href: "/changelog", label: "Changelog", icon: History },
                    ].map((item) => {
                      const Icon = item.icon;
                      const isActive = pathname === item.href;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                            isActive
                              ? "bg-[#EFF6FF] dark:bg-[#1D4ED8]/20 text-[#1D4ED8] dark:text-[#60A5FA] font-semibold"
                              : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80"
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </>
              ) : (
                /* Settings View */
                <div className="space-y-6">
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Appearance
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: "light", label: "Light", icon: Sun },
                          { id: "dark", label: "Dark", icon: Moon },
                          { id: "system", label: "System", icon: Monitor },
                        ] as const
                      ).map((opt) => {
                        const Icon = opt.icon;
                        const selected = theme === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleThemeChange(opt.id)}
                            className={`flex flex-col items-center justify-center gap-1.5 py-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                              selected
                                ? "bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-xs"
                                : "bg-[#F8FAFF] dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-[#DBEAFE] dark:border-slate-700 hover:border-[#3B82F6]"
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-4 border-t border-[#DBEAFE] dark:border-slate-800">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Local Data
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      All saved resumes, bookmarks, prep sheets, and campus logs stay in this browser.
                    </p>
                    <div className="space-y-2 pt-1">
                      <button
                        type="button"
                        onClick={exportWorkspaceBackup}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#EFF6FF] dark:bg-slate-800 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 text-[#1D4ED8] dark:text-[#93C5FD] border border-[#BFDBFE] dark:border-slate-700 transition cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export Workspace Backup (JSON)</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleWipeLocalData}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/70 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Wipe All Local Data</span>
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F8FAFF] dark:bg-slate-900 border border-[#DBEAFE] dark:border-slate-800 p-3 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                    <Lock className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Zero login &bull; Data stays on your device</span>
                  </div>
                </div>
              )}
            </div>

            {/* Drawer Footer: Settings Button */}
            {drawerView === "menu" && (
              <div className="p-4 border-t border-[#DBEAFE] dark:border-slate-800 shrink-0">
                <button
                  type="button"
                  onClick={() => setDrawerView("settings")}
                  className="w-full flex items-center justify-between px-3.5 py-3 rounded-xl bg-[#F8FAFF] dark:bg-slate-900 hover:bg-[#EFF6FF] dark:hover:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Settings className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
                    <span className="text-left">
                      <span className="block text-sm font-semibold text-[#0F172A] dark:text-white leading-tight">
                        Settings
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        Theme ({theme}) &amp; local data
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Mobile Glass Capsule Floating Bottom Dock */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-3.5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md rounded-full glass-dock border border-[#BFDBFE]/90 dark:border-slate-700/90 p-1.5 print:hidden"
      >
        <div className="grid grid-cols-5 gap-1">
          {MOBILE_DOCK_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full text-[10px] font-semibold transition-all duration-200 ${
                  isActive
                    ? "bg-[#1D4ED8] text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setDrawerView("menu");
              setMenuOpen(true);
            }}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full text-[10px] font-semibold transition-all duration-200 cursor-pointer ${
              menuOpen || ["/learn", "/campus", "/teammates"].includes(pathname)
                ? "bg-[#1D4ED8] text-white shadow-sm"
                : "text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white"
            }`}
          >
            <Menu className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>More</span>
          </button>
        </div>
      </nav>
    </>
  );
}
