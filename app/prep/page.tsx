import { Terminal } from "lucide-react";

export default function PrepPlaceholder() {
  return (
    <main className="max-w-4xl mx-auto px-4 py-16 text-center">
      <div className="inline-flex p-3 rounded-2xl bg-violet-500/15 text-violet-300 mb-4">
        <Terminal className="w-7 h-7" />
      </div>
      <h1 className="text-3xl font-extrabold">Prep Hub &amp; GitHub-to-Griller</h1>
      <p className="text-zinc-400 mt-3 max-w-xl mx-auto text-sm">
        Coming next in Milestone 3: paste any GitHub repository URL for a 60-second
        senior-engineer defense drill, plus structured DSA and Hackathon Sprint checklists.
      </p>
    </main>
  );
}
