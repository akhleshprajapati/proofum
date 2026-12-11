import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ProofOS — Student Builder OS",
    short_name: "ProofOS",
    description: "Zero-login student platform for live hackathons, anti-slop ATS resumes, repo defense drills, and campus tools.",
    start_url: "/",
    display: "standalone",
    background_color: "#09090b",
    theme_color: "#09090b",
  };
}
