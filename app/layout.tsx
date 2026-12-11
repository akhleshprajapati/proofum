import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";

export const metadata: Metadata = {
  title: "ProofOS — Student Builder OS",
  description:
    "All-in-one zero-login student platform for quality-filtered hackathons, anti-slop ATS resumes, project defense prep, and campus survival.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="bg-zinc-950 text-zinc-100 antialiased min-h-screen print:bg-white print:text-black">
        <Navbar />
        {children}
      </body>
    </html>
  );
}
