import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, AlertTriangle, CheckCircle2, Trash2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy — ProofOS",
  description:
    "How ProofOS handles local browser storage, AI resume/repo processing via NVIDIA NIM, GitHub API fetches, and PII redaction.",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-[#F8FAFF] text-[#0F172A] animate-fade-up">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="space-y-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-[#1D4ED8] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to ProofOS Workspace
          </Link>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8]">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#0F172A]">
                Privacy Policy &amp; Data Handling
              </h1>
              <p className="text-xs text-slate-600 mt-1">
                Last updated: December 12, 2026 &bull; Zero-login student workspace
              </p>
            </div>
          </div>
        </div>

        {/* Plain-English Summary */}
        <section className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] p-6 space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#1D4ED8]">
            Plain-English Summary
          </h2>
          <ul className="space-y-2 text-sm text-slate-700">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
              <span>
                <strong>No accounts, no ProofOS database, no ad trackers.</strong> Your campus
                records, saved hackathons, prep checklists, and resume versions live in your
                browser&apos;s <code className="text-[#1D4ED8]">localStorage</code>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
              <span>
                <strong>AI features are opt-in and process data externally.</strong> Only when you
                explicitly click an AI action (Roast Resume, Fix Resume, or Repo Griller) is the
                submitted text sent through our serverless API routes to{" "}
                <strong>NVIDIA NIM</strong> (and the <strong>GitHub API</strong> for public repos).
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
              <span>
                <strong>PDF &amp; photo OCR run in your browser.</strong> Uploaded resume files
                are parsed locally on your device and are never uploaded to a ProofOS file server.
              </span>
            </li>
          </ul>
        </section>

        {/* 1. Local Storage */}
        <section className="rounded-2xl bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] p-6 space-y-3">
          <h2 className="text-lg font-bold text-[#0F172A]">1. Data Stored Locally on Your Device</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            ProofOS operates without user registration, login cookies, or a central user database.
            Workspace data is stored exclusively inside your browser under{" "}
            <code className="text-[#0F172A]">proofos_*</code> keys in{" "}
            <code className="text-[#0F172A]">localStorage</code>:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600">
            <li>Attendance subjects, class counts, SGPA/CGPA entries, exam dates, and perk status.</li>
            <li>Saved hackathons, tracking status, custom hackathon entries, and prep checklist progress.</li>
            <li>Resume drafts, saved ATS versions, and active tailoring targets.</li>
          </ul>
          <p className="text-sm text-slate-600 leading-relaxed">
            Because this data never leaves your browser unless you trigger an AI action or export
            a JSON backup, ProofOS cannot view, recover, or sync it across devices for you.
          </p>
        </section>

        {/* 2. Server API Routes & Third-Party Processors */}
        <section className="rounded-2xl bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#0F172A]">
            2. Data Sent to Server API Routes &amp; Third-Party Services
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            When you invoke on-demand AI or repository inspection features, your browser sends a
            capped JSON request (maximum 64 KB) to ProofOS serverless endpoints hosted on{" "}
            <strong>Vercel</strong>:
          </p>
          <div className="space-y-3 text-sm text-slate-700">
            <div className="p-4 rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] space-y-1">
              <h3 className="font-semibold text-[#0F172A]">
                Resume Roast (<code className="text-xs text-[#1D4ED8]">/api/roast</code>) &amp;
                ATS Rewriter (<code className="text-xs text-[#1D4ED8]">/api/fix-resume</code>)
              </h3>
              <p className="text-slate-600">
                Receives your resume text and optional role/hackathon target. Before forwarding to{" "}
                <strong>NVIDIA NIM</strong> for inference, our server runs automated redaction to
                replace standard email addresses and phone numbers with placeholder tokens.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] space-y-1">
              <h3 className="font-semibold text-[#0F172A]">
                Repo Studio &amp; Griller (<code className="text-[#1D4ED8]">/api/repo-explain</code>, <code className="text-xs text-[#1D4ED8]">/api/grill</code>)
              </h3>
              <p className="text-slate-600">
                Receives the public GitHub repository URL you provide along with any optional
                project notes or defense answers. Our server fetches public repository metadata and
                files from the <strong>GitHub API</strong> and sends the context to{" "}
                <strong>NVIDIA NIM</strong> to generate interview questions and grading. Do not
                submit private repositories or secret credentials.
              </p>
            </div>

            <div className="rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] p-4 space-y-1.5">
              <p className="text-sm font-bold text-[#0F172A]">
                Custom Prep Sheet Generator (<code className="text-[#1D4ED8]">/api/prep-sheet</code>)
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Receives only the topic and difficulty level you enter to generate a structured checklist via{" "}
                <strong>NVIDIA NIM</strong>. The resulting sheet is stored exclusively in your browser&apos;s{" "}
                <code className="text-[#1D4ED8]">localStorage</code>.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFF] border border-[#DBEAFE] space-y-1">
              <h3 className="font-semibold text-[#0F172A]">
                Hosting, Rate Limiting &amp; Client-Side File Workers
              </h3>
              <p className="text-slate-600">
                <strong>Vercel</strong> processes standard HTTP request metadata (including IP
                address) to deliver pages and enforce transient in-memory API rate limits. When
                you upload a PDF or image in Resume Studio, extraction runs inside your browser
                using <code className="text-[#0F172A]">pdfjs-dist</code> and{" "}
                <code className="text-[#0F172A]">tesseract.js</code>, which fetch their worker/OCR
                runtime scripts from public CDNs (such as <code className="text-[#0F172A]">unpkg.com</code>).
              </p>
            </div>
          </div>
        </section>

        {/* 3. PII Redaction Limits */}
        <section className="rounded-2xl bg-amber-50 border border-amber-200 p-6 space-y-3">
          <div className="flex items-center gap-2 text-amber-700">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h2 className="text-lg font-bold">3. Limits of Automated PII Scrubbing</h2>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">
            Automated regex scrubbing removes standard email addresses and phone numbers, but it{" "}
            <strong>cannot guarantee removal of every personal identifier</strong>—such as your
            full name, postal address, university roll number, portfolio links, or sensitive text
            inside project descriptions.
          </p>
          <p className="text-sm text-slate-600 leading-relaxed">
            Please remove any sensitive personal, financial, or confidential details before
            submitting text to AI features. Requests forwarded to NVIDIA NIM, GitHub, and Vercel
            are also governed by those providers&apos; respective privacy policies and terms.
          </p>
        </section>

        {/* 4. Retention & User Controls */}
        <section className="rounded-2xl bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#0F172A]">
            <Trash2 className="w-5 h-5 text-[#1D4ED8] shrink-0" />
            <h2 className="text-lg font-bold">4. Data Retention, Export &amp; Deletion</h2>
          </div>
          <ul className="list-disc pl-5 space-y-2 text-sm text-slate-700">
            <li>
              <strong>Zero ProofOS server retention:</strong> ProofOS does not write your resumes,
              repo notes, or campus records to any database or file bucket.
            </li>
            <li>
              <strong>Export anytime:</strong> Use the workspace backup button on the home
              dashboard to download a plain JSON copy of your local <code className="text-[#0F172A]">proofos_*</code> data.
            </li>
            <li>
              <strong>Delete anytime:</strong> Clearing this site&apos;s browser storage / site
              data permanently erases all local ProofOS data from your device.
            </li>
          </ul>
        </section>

        {/* 5. Transparency & Contact */}
        <section className="rounded-2xl bg-white shadow-[0_2px_14px_-6px_rgba(15,23,42,0.08)] border border-[#DBEAFE] p-6 space-y-3">
          <h2 className="text-lg font-bold text-[#0F172A]">5. Transparency &amp; Contact</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            ProofOS is an independent student project (All Rights Reserved). You can inspect every API route, guardrail, and scraper script
            directly in the repository, or open an issue for privacy questions and security
            reports:
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <a
              href="https://github.com/akhleshprajapati/proofos"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 text-[#0F172A] border border-[#BFDBFE] transition-colors"
            >
              Inspect Source on GitHub
            </a>
            <Link
              href="/about"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] border border-[#BFDBFE] transition-colors"
            >
              Read About ProofOS
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
