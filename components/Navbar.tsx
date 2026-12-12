"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Radar,
  FileCheck2,
  Terminal,
  GraduationCap,
  ShieldCheck,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Overview", shortLabel: "Home", icon: LayoutDashboard },
  { href: "/radar", label: "Radar", shortLabel: "Radar", icon: Radar },
  { href: "/resume", label: "Resume Studio", shortLabel: "Resume", icon: FileCheck2 },
  { href: "/prep", label: "Repo Griller", shortLabel: "Griller", icon: Terminal },
  { href: "/campus", label: "Campus Kit", shortLabel: "Campus", icon: GraduationCap },
];

export default function Navbar() {
  const pathname = usePathname();

  return (
    <>
      {/* Desktop & Top Frosted Glass Header */}
      <header className="sticky top-0 z-30 border-b border-[#DBEAFE]/90 bg-[#F8FAFF]/82 backdrop-blur-xl print:hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-[#0F172A] hover:opacity-90 transition-opacity shrink-0"
          >
            <span className="h-8 w-8 rounded-lg bg-gradient-to-br from-[#0F172A] to-[#1D4ED8] text-white flex items-center justify-center font-mono text-xs font-bold tracking-tighter shadow-sm">
              P/
            </span>
            <div className="flex flex-col leading-none">
              <span className="font-bold text-[15px] tracking-tight">
                Proof<span className="text-[#1D4ED8]">OS</span>
              </span>
              <span className="text-[10px] font-mono text-slate-500 mt-0.5 hidden sm:inline">
                local-first
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Pill Bar */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1 p-1 rounded-full bg-white/90 border border-[#DBEAFE] shadow-[0_2px_12px_-4px_rgba(15,23,42,0.08)]"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] whitespace-nowrap transition-all duration-200 ${
                    isActive
                      ? "bg-[#0F172A] text-white font-semibold shadow-xs"
                      : "text-slate-600 font-medium hover:text-[#0F172A] hover:bg-[#EFF6FF]"
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive ? "text-[#93C5FD]" : "text-slate-400"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Trust & Info Controls */}
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/about"
              className={`hidden sm:inline-block text-xs font-medium px-2 py-1 rounded-md transition-colors ${
                pathname === "/about"
                  ? "text-[#1D4ED8] font-semibold"
                  : "text-slate-600 hover:text-[#0F172A]"
              }`}
            >
              About
            </Link>
            <Link
              href="/privacy"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                pathname === "/privacy"
                  ? "bg-[#0F172A] text-white border-[#0F172A]"
                  : "bg-white/95 text-[#0F172A] border-[#BFDBFE] hover:border-[#3B82F6] hover:bg-[#EFF6FF] shadow-2xs"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              <ShieldCheck className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
              <span>Private</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Glass Capsule Floating Bottom Dock */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-3.5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md rounded-full glass-dock border border-[#BFDBFE]/90 p-1.5 print:hidden"
      >
        <div className="grid grid-cols-5 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full text-[10px] font-semibold transition-all duration-200 ${
                  isActive
                    ? "bg-[#1D4ED8] text-white shadow-sm"
                    : "text-slate-600 hover:text-[#0F172A]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
