import type { Metadata } from "next";
import { LocalPrivacyNotice } from "@/components/LocalPrivacyNotice";

export const metadata: Metadata = {
  title: "Anti-Slop Resume Studio — Proofum",
  description:
    "Parse PDF and DOCX resumes locally, eliminate generic AI buzzwords, score ATS impact, and tailor bullets to hackathons or roles.",
  alternates: {
    canonical: "/resume",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LocalPrivacyNotice containerClass="max-w-5xl mx-auto px-4" hasAi />
      {children}
    </>
  );
}
