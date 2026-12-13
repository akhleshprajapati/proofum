import type { Metadata } from "next";
import { LocalPrivacyNotice } from "@/components/LocalPrivacyNotice";

export const metadata: Metadata = {
  title: "Repo Defense & Griller — Proofum",
  description:
    "Stress-test your GitHub repositories with realistic architecture questions, generate project defense decks, and export Proof Cards.",
  alternates: {
    canonical: "/prep",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LocalPrivacyNotice containerClass="max-w-6xl mx-auto px-4 sm:px-6" hasAi />
      {children}
    </>
  );
}
