import { ImageResponse } from "next/og";

export const alt =
  "Proofum — Student Builder Workspace: Hackathons, Anti-Slop Resumes, Repo Defense & Campus Survival";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const MODULES = [
  { label: "Hackathon Radar", color: "#2DD4BF", bg: "rgba(20, 184, 166, 0.16)", border: "rgba(45, 212, 191, 0.4)" },
  { label: "Resume Studio", color: "#E879F9", bg: "rgba(217, 70, 239, 0.16)", border: "rgba(232, 121, 249, 0.4)" },
  { label: "Repo Studio", color: "#FB923C", bg: "rgba(249, 115, 22, 0.16)", border: "rgba(251, 146, 60, 0.4)" },
  { label: "Prep & Quiz", color: "#FBBF24", bg: "rgba(245, 158, 11, 0.16)", border: "rgba(251, 191, 36, 0.4)" },
  { label: "Campus Kit", color: "#34D399", bg: "rgba(16, 185, 129, 0.16)", border: "rgba(52, 211, 153, 0.4)" },
  { label: "Teammates", color: "#FB7185", bg: "rgba(244, 63, 94, 0.16)", border: "rgba(251, 113, 133, 0.4)" },
];

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "58px 68px",
          backgroundColor: "#090F1D",
          backgroundImage:
            "radial-gradient(circle at 82% 18%, rgba(37, 99, 235, 0.34), transparent 46%), radial-gradient(circle at 14% 88%, rgba(16, 185, 129, 0.18), transparent 44%)",
          color: "#F8FAFC",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Badge Row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
            }}
          >
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "14px",
                background: "linear-gradient(135deg, #2563EB, #1D4ED8)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "26px",
                fontWeight: 800,
                color: "#FFFFFF",
              }}
            >
              P
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "30px",
                fontWeight: 800,
                letterSpacing: "-0.02em",
                color: "#FFFFFF",
              }}
            >
              Proofum
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 20px",
              borderRadius: "999px",
              backgroundColor: "rgba(16, 185, 129, 0.14)",
              border: "1px solid rgba(52, 211, 153, 0.45)",
              color: "#6EE7B7",
              fontSize: "19px",
              fontWeight: 700,
            }}
          >
            100% Free • Zero Login • Local-First
          </div>
        </div>

        {/* Center Headline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "18px",
            maxWidth: "1020px",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: "64px",
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              color: "#FFFFFF",
            }}
          >
            Student Builder Workspace
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "28px",
              lineHeight: 1.4,
              color: "#CBD5E1",
            }}
          >
            Quality-filtered hackathons, anti-slop ATS resumes, GitHub repo
            cross-examination, and semester survival tools.
          </div>
        </div>

        {/* Bottom Module Pills + Domain */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "24px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "12px",
            }}
          >
            {MODULES.map((m) => (
              <div
                key={m.label}
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "10px 18px",
                  borderRadius: "12px",
                  backgroundColor: m.bg,
                  border: `1px solid ${m.border}`,
                  color: m.color,
                  fontSize: "20px",
                  fontWeight: 700,
                }}
              >
                {m.label}
              </div>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderTop: "1px solid rgba(148, 163, 184, 0.22)",
              paddingTop: "18px",
              fontSize: "20px",
              color: "#94A3B8",
            }}
          >
            <div style={{ display: "flex", color: "#60A5FA", fontWeight: 700 }}>
              proofum.vercel.app
            </div>
            <div style={{ display: "flex" }}>
              No Accounts • No Cookies • Browser-Private Workspace
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
