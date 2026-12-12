import type { MetadataRoute } from "next";

function getSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "https://proofos-xi.vercel.app";
}

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getSiteUrl();
  const routes = [
    { path: "", priority: 1.0, changeFrequency: "daily" as const },
    { path: "/radar", priority: 0.9, changeFrequency: "daily" as const },
    { path: "/resume", priority: 0.9, changeFrequency: "weekly" as const },
    { path: "/prep", priority: 0.8, changeFrequency: "weekly" as const },
    { path: "/learn", priority: 0.8, changeFrequency: "weekly" as const },
    { path: "/campus", priority: 0.8, changeFrequency: "weekly" as const },
    { path: "/teammates", priority: 0.6, changeFrequency: "monthly" as const },
    { path: "/about", priority: 0.5, changeFrequency: "monthly" as const },
    { path: "/privacy", priority: 0.5, changeFrequency: "monthly" as const },
    { path: "/changelog", priority: 0.5, changeFrequency: "weekly" as const },
  ];

  const now = new Date();
  return routes.map((route) => ({
    url: `${baseUrl}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
