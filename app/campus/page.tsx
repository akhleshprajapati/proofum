import { GraduationCap } from "lucide-react";

export default function CampusPlaceholder() {
  return (
    <main className="max-w-4xl mx-auto px-4 py-16 text-center">
      <div className="inline-flex p-3 rounded-2xl bg-emerald-500/15 text-emerald-300 mb-4">
        <GraduationCap className="w-7 h-7" />
      </div>
      <h1 className="text-3xl font-extrabold">Campus Survival Kit</h1>
      <p className="text-zinc-400 mt-3 max-w-xl mx-auto text-sm">
        Coming next in Milestone 3: 75% Attendance Safe-Skip Calculator, SGPA/CGPA
        predictor, exam collision warnings, and the Student Freebies Vault.
      </p>
    </main>
  );
}
