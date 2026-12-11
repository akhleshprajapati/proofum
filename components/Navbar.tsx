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
  Info,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/radar", label: "Hackathon Radar", icon: Radar },
  { href: "/resume", label: "Resume Studio", icon: FileCheck2 },
  { href: "/prep", label: "Prep & Griller", icon: Terminal },
  { href: "/campus", label: "Campus Kit", icon: GraduationCap },
];

const TRUST_ITEMS = [
  { href: "/about", label: "About", icon: Info },
  { href: "/privacy", label: "Privacy", icon: ShieldCheck },
];

export default function Navbar() {
  const pathname = usePathname();

  return (
    <header className="border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur sticky top-0 z-20 print:hidden">
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2 font-bold text-lg tracking-tight">
          <span className="h-8 w-8 rounded-lg bg-gradient-to-br from-violet-500 to-emerald-400 flex items-center justify-center text-zinc-950 font-black">
            P
          </span>
          <span>
            Proof<span className="text-emerald-400">OS</span>
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition ${
                  isActive
                    ? "bg-emerald-400/15 text-emerald-300 border border-emerald-400/30"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 border border-transparent"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <span className="hidden sm:inline-block h-5 w-px bg-zinc-800 mx-1" aria-hidden="true" />

          {TRUST_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                  isActive
                    ? "bg-emerald-400/15 text-emerald-300 border border-emerald-400/30"
                    : "text-zinc-400 hover:text-emerald-300 hover:bg-zinc-900 border border-transparent"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
