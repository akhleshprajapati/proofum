export interface LocalAnalysis {
    slopScore: number;
    humanProofScore: number;
    verdict: string;
    foundBuzzwords: string[];
    metricCount: number;
    bulletCount: number;
  }
  
  const AI_BUZZWORDS = [
    "spearheaded",
    "orchestrated",
    "leveraged",
    "cutting-edge",
    "synergy",
    "passionate",
    "results-driven",
    "dynamic",
    "visionary",
    "robust",
    "seamless",
    "innovative",
    "utilized",
    "game-changer",
    "self-starter",
    "detail-oriented",
    "fast-paced",
    "delve",
    "fostered",
    "elevated",
  ];
  
  export function anonymizeResumeText(rawText: string): string {
    return rawText
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[EMAIL_REMOVED]")
      .replace(/(\+?\d[\d\s()-]{8,15}\d)/g, "[PHONE_REMOVED]")
      .trim();
  }
  
  export function analyzeResumeLocally(rawText: string): LocalAnalysis {
    const lower = rawText.toLowerCase();
  
    const foundBuzzwords = AI_BUZZWORDS.filter((word) => {
      const regex = new RegExp(`\\b${word}\\b`, "i");
      return regex.test(lower);
    });
  
    const lines = rawText
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 20);
  
    const bulletCount = Math.max(lines.length, 1);
    const metricRegex = /\b\d+(\.\d+)?\s*(%|x|ms|s|kb|mb|gb|users|requests|hrs|hours|days|\+|k|m)\b/i;
    const metricCount = lines.filter((line) => metricRegex.test(line)).length;
    const metricRatio = metricCount / bulletCount;
  
    let slopScore = 18;
    slopScore += foundBuzzwords.length * 11;
    if (metricRatio < 0.25) slopScore += 22;
    else if (metricRatio < 0.45) slopScore += 10;
    else slopScore -= 8;
  
    slopScore = Math.max(5, Math.min(98, Math.round(slopScore)));
    const humanProofScore = 100 - slopScore;
  
    let verdict = "Pure Builder Proof";
    if (slopScore >= 70) verdict = "Certified ChatGPT Slop";
    else if (slopScore >= 45) verdict = "Heavy AI Fluff Risk";
    else if (slopScore >= 25) verdict = "Decent, Needs Harder Proof";
  
    return {
      slopScore,
      humanProofScore,
      verdict,
      foundBuzzwords,
      metricCount,
      bulletCount,
    };
  }