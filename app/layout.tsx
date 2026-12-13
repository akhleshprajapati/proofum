import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import StorageStatusBanner from "@/components/StorageStatusBanner";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://proofum.vercel.app");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
  verification: {
    google: "XWmcnV7VHbxTbc2acXkxP7ail_UFZ-fvGQJilgDELtk",
  },
  title: "Proofum — Student Builder Workspace",
  description:
    "All-in-one zero-login student platform for quality-filtered hackathons, anti-slop ATS resumes, project defense prep, and campus survival.",
  openGraph: {
    title: "Proofum — Student Builder Workspace",
    description:
      "Find live hackathons, eliminate AI resume slop, defend your GitHub repos, and manage semester survival—100% free and local-first.",
    type: "website",
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('proofum_theme')||'light';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${jakarta.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="bg-[#F8FAFF] dark:bg-[#090F1D] text-[#0F172A] dark:text-slate-100 font-sans antialiased min-h-screen flex flex-col selection:bg-[#DBEAFE] selection:text-[#0F172A] dark:selection:bg-[#1D4ED8]/40 dark:selection:text-white print:bg-white print:text-black transition-colors duration-200">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#1D4ED8] focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
        >
          Skip to main content
        </a>

        {/* Global Subtle Grid + Nordic Ambient Top Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 overflow-hidden print:hidden"
        >
          <div className="absolute inset-0 bg-proof-grid [mask-image:linear-gradient(to_bottom,rgba(0,0,0,0.45),transparent_65%)]" />
          <div className="animate-drift-glow absolute left-1/2 -translate-x-1/2 -top-36 w-[980px] h-[440px] rounded-full bg-gradient-to-r from-[#DBEAFE]/85 via-[#93C5FD]/35 to-[#EFF6FF]/80 dark:from-[#1D4ED8]/20 dark:via-[#3B82F6]/12 dark:to-[#0F172A]/20 blur-3xl" />
        </div>

        <Navbar />
        <StorageStatusBanner />
        <div id="main-content" tabIndex={-1} className="flex-1 pb-24 md:pb-0 focus:outline-none">{children}</div>
        <Footer />
              <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
