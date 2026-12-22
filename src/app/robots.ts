import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";
import { AI_TRAINING_CRAWLERS, DISALLOWED_PATHS } from "@/lib/seo-crawl";

// Built per request so the sitemap URL always uses the runtime APP_URL.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // Search engines and AI search/citation crawlers (Googlebot, Bingbot, OAI-SearchBot, Claude-SearchBot, PerplexityBot).
      { userAgent: "*", allow: "/", disallow: DISALLOWED_PATHS },
      // AI model-training crawlers.
      ...AI_TRAINING_CRAWLERS.map((userAgent) => ({ userAgent, disallow: "/" })),
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
