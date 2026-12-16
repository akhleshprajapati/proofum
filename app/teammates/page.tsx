import type { Metadata } from "next";
import TeammatesBoard from "@/components/TeammatesBoard";

export const metadata: Metadata = {
  title: "Find Teammates — Proofum",
  description:
    "Connect with student builders, match by hackathon and tech stack, and confirm your team inside Proofum.",
  alternates: {
    canonical: "/teammates",
  },
};

export default function TeammatesPage() {
  return <TeammatesBoard />;
}
