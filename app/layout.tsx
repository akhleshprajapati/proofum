import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "ProofOS — Student Builder OS",
  description:
    "All-in-one zero-login student platform for quality-filtered hackathons, anti-slop ATS resumes, project defense prep, and campus survival.",
  openGraph: {
    title: "ProofOS — Student Builder OS",
    description:
      "Find live hackathons, eliminate AI resume slop, defend your GitHub repos, and manage semester survival—100% free and local-first.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="bg-zinc-950 text-zinc-100 antialiased min-h-screen flex flex-col print:bg-white print:text-black">
        <Navbar />
        <div className="flex-1">{children}</div>
        <Footer />
      </body>
    </html>
  );
}
