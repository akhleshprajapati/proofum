import type { Metadata } from "next";
import { LocalPrivacyNotice } from "@/components/LocalPrivacyNotice";

export const metadata: Metadata = {
  title: "Prep Tracks & Quizzes — Proofum",
  description:
    "Follow structured computer science and hackathon prep tracks, check off milestones, and save your learning progress locally.",
  alternates: {
    canonical: "/learn",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LocalPrivacyNotice containerClass="max-w-5xl mx-auto px-4 sm:px-6" hasAi />
      {children}
    </>
  );
}
