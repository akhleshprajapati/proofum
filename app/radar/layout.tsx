import type { Metadata } from "next";
import { LocalPrivacyNotice } from "@/components/LocalPrivacyNotice";

export const metadata: Metadata = {
  title: "Hackathon Radar — Proofum",
  description:
    "Discover verified student hackathons, filter by eligibility and deadlines, and track team war-room notes locally in your browser.",
  alternates: {
    canonical: "/radar",
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LocalPrivacyNotice containerClass="max-w-6xl mx-auto px-4" hasAi />
      {children}
    </>
  );
}
