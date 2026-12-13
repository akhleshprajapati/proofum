import type { Metadata } from "next";
import { LocalPrivacyNotice } from "@/components/LocalPrivacyNotice";

export const metadata: Metadata = {
  title: "Campus Survival Hub — Proofum",
  description:
    "Track college attendance thresholds, calculate SGPA and CGPA, manage exam countdowns, and export full local workspace backups.",
  alternates: {
    canonical: "/campus",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LocalPrivacyNotice containerClass="max-w-6xl mx-auto px-4" />
      {children}
    </>
  );
}
