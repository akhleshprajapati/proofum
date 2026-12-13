import type { Metadata } from "next";
import Link from "next/link";
import {
  Users,
  MessageSquare,
  UserCheck,
  Clock,
  ArrowRight,
  Radar,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Find Teammates — Proofum",
  description:
    "Connect with student builders, match by hackathon and tech stack, and confirm your team inside Proofum.",
  alternates: {
    canonical: "/teammates",
  },
};

const PLANNED_CAPABILITIES = [
  {
    title: "Skill & Role Matching",
    desc: "Filter builders by frontend, backend, AI/ML, hardware, or design for specific upcoming hackathons.",
    icon: UserCheck,
  },
  {
    title: "Direct Team Chat",
    desc: "Talk with potential teammates, share GitHub repos, and align on project scope before registering.",
    icon: MessageSquare,
  },
  {
    title: "Confirmed Squad Lock-In",
    desc: "Confirm your final 2-to-4 member lineup and track your shared submission deadlines together.",
    icon: Users,
  },
];

export default function TeammatesPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="rounded-3xl bg-white dark:bg-[#111A2E] border border-[#DBEAFE] dark:border-slate-800 p-8 sm:p-10 shadow-xs space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          <Clock className="w-3.5 h-3.5" />
          Coming Soon
        </div>

        <div className="space-y-2.5">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] dark:text-white">
            Find Hackathon Teammates
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
            A dedicated space to discover reliable student builders, discuss ideas directly, and confirm your hackathon squad without spamming random group chats.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          {PLANNED_CAPABILITIES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl bg-[#F8FAFF] dark:bg-slate-900/80 border border-[#DBEAFE] dark:border-slate-800 p-4 space-y-2"
              >
                <div className="h-9 w-9 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-bold text-[#0F172A] dark:text-white">
                  {item.title}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>

        <div className="pt-3 flex flex-wrap items-center gap-3">
          <Link
            href="/radar"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#1D4ED8] hover:bg-[#0F172A] text-white transition"
          >
            <Radar className="w-3.5 h-3.5" />
            Browse Live Hackathons
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/prep"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#EFF6FF] dark:bg-slate-800 hover:bg-[#DBEAFE] dark:hover:bg-slate-700 text-[#1D4ED8] dark:text-[#93C5FD] border border-[#BFDBFE] dark:border-slate-700 transition"
          >
            Inspect a Repo First
          </Link>
        </div>
      </div>
    </main>
  );
}
