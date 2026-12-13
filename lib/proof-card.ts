export interface ProofCardData {
  repoLabel: string;
  persona: "interviewer" | "judge";
  difficulty: "fresher" | "sde1" | "senior";
  score: number;
  verdict: string;
  rubric: {
    architecture: number;
    edgeCases: number;
    tradeoffs: number;
    clarity: number;
  };
  date?: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function downloadProofCardPng(data: ProofCardData): void {
  const width = 1200;
  const height = 630;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Deep Nordic Navy background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, "#0B1224");
  bg.addColorStop(0.55, "#0F172A");
  bg.addColorStop(1, "#172554");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle blue glow top-right
  const glow = ctx.createRadialGradient(980, 120, 20, 980, 120, 360);
  glow.addColorStop(0, "rgba(59, 130, 246, 0.28)");
  glow.addColorStop(1, "rgba(59, 130, 246, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Outer glass border card
  drawRoundedRect(ctx, 44, 44, width - 88, height - 88, 28);
  ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(147, 197, 253, 0.25)";
  ctx.stroke();

  // Brand header
  ctx.fillStyle = "#93C5FD";
  ctx.font = "bold 20px monospace";
  ctx.fillText("PROOFUM // CODE DEFENSE PROOF CARD", 88, 108);

  const dateText = data.date || new Date().toLocaleDateString();
  ctx.fillStyle = "#94A3B8";
  ctx.font = "600 18px monospace";
  ctx.textAlign = "right";
  ctx.fillText(dateText, width - 88, 108);
  ctx.textAlign = "left";

  // Repo title
  const repoTitle = data.repoLabel.length > 36 ? `${data.repoLabel.slice(0, 35)}…` : data.repoLabel;
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 44px system-ui, -apple-system, sans-serif";
  ctx.fillText(repoTitle, 88, 184);

  // Mode & difficulty pill
  const metaText = `${data.persona === "judge" ? "HACKATHON JUDGE" : "SENIOR INTERVIEWER"}  •  ${data.difficulty.toUpperCase()} MODE`;
  ctx.fillStyle = "#BFDBFE";
  ctx.font = "700 18px monospace";
  ctx.fillText(metaText, 88, 224);

  // Score box (left)
  drawRoundedRect(ctx, 88, 268, 300, 228, 22);
  ctx.fillStyle = "rgba(29, 78, 216, 0.22)";
  ctx.fill();
  ctx.strokeStyle = "rgba(96, 165, 250, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#93C5FD";
  ctx.font = "700 16px monospace";
  ctx.fillText("OVERALL DEFENSE SCORE", 118, 314);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 84px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${data.score}`, 118, 412);

  ctx.fillStyle = "#94A3B8";
  ctx.font = "700 28px monospace";
  ctx.fillText("/ 100", 242, 412);

  const shortVerdict = data.verdict.length > 26 ? `${data.verdict.slice(0, 25)}…` : data.verdict;
  ctx.fillStyle = data.score >= 75 ? "#6EE7B7" : "#FCD34D";
  ctx.font = "700 18px system-ui, -apple-system, sans-serif";
  ctx.fillText(shortVerdict, 118, 462);

  // 4-Axis Rubric Bars (right)
  const axes: [string, number][] = [
    ["Architecture", data.rubric.architecture],
    ["Edge Cases", data.rubric.edgeCases],
    ["Trade-offs", data.rubric.tradeoffs],
    ["Clarity", data.rubric.clarity],
  ];

  const barX = 432;
  const barW = 640;
  let y = 286;

  for (const [label, value] of axes) {
    const clamped = Math.max(0, Math.min(100, Math.round(value)));

    ctx.fillStyle = "#E2E8F0";
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    ctx.fillText(label, barX, y);

    ctx.fillStyle = "#93C5FD";
    ctx.font = "700 20px monospace";
    ctx.textAlign = "right";
    ctx.fillText(`${clamped}/100`, barX + barW, y);
    ctx.textAlign = "left";

    // Track
    drawRoundedRect(ctx, barX, y + 14, barW, 16, 8);
    ctx.fillStyle = "rgba(148, 163, 184, 0.2)";
    ctx.fill();

    // Fill
    const fillW = Math.max(16, (barW * clamped) / 100);
    drawRoundedRect(ctx, barX, y + 14, fillW, 16, 8);
    const barGrad = ctx.createLinearGradient(barX, 0, barX + fillW, 0);
    barGrad.addColorStop(0, "#2563EB");
    barGrad.addColorStop(1, "#60A5FA");
    ctx.fillStyle = barGrad;
    ctx.fill();

    y += 58;
  }

  // Footer
  ctx.fillStyle = "#64748B";
  ctx.font = "600 16px monospace";
  ctx.fillText("100% Local-First • Zero Login • Verified via Proofum Repo Griller", 88, 548);

  const safeName = data.repoLabel.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase() || "proofum";
  const link = document.createElement("a");
  link.download = `proof-card-${safeName}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
