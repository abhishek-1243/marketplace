// What search engines and AI crawlers may fetch (SEO plan, sections 6.2, 6.3 and 8.1). Pure, so it is unit-tested.

/** Private or utility areas. Login and register are not listed: they stay crawlable so their noindex is seen. */
export const DISALLOWED_PATHS = ["/api/", "/admin", "/dashboard", "/checkout", "/library", "/onboarding", "/ui-preview", "/interaction-review", "/upload-review"];

/**
 * Crawlers that collect data to train AI models. Blocking them protects producers' music and text, and does not
 * affect Google Search, AI Overviews, ChatGPT search (OAI-SearchBot), Claude search (Claude-SearchBot) or Perplexity.
 */
export const AI_TRAINING_CRAWLERS = ["GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended", "CCBot", "Bytespider", "meta-externalagent", "cohere-training-data-crawler"];

/** Fixed public pages for the sitemap. Legal documents use their canonical (short) URLs. */
export const STATIC_SITEMAP_PATHS = ["/", "/beats", "/sound-packs", "/about", "/pricing", "/contact", "/apply", "/legal"];
