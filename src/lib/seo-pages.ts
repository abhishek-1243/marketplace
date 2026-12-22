// Titles and meta descriptions for fixed pages (SEO plan, section 4.2). Titles exclude the brand where
// composeTitle() appends it; titles that already name Soundfuel are used as they are.

export type StaticPageSeo = { title: string; description: string; path: string };

export const STATIC_PAGES = {
  home: {
    title: "Indian Hip-Hop Beats & Sample Packs",
    description: "Discover original Indian hip-hop beats and instrument sample packs from approved independent producers. Listen, then compare licence options.",
    path: "/",
  },
  homeLive: {
    title: "Indian Hip-Hop Beats & Sample Packs",
    description: "Buy licences for original Indian hip-hop beats and instrument sample packs from approved independent producers, with clear terms and instant delivery.",
    path: "/",
  },
  beats: {
    title: "Indian Rap & Hip-Hop Beats for Artists",
    description: "Browse original Indian rap and hip-hop beats from approved producers. Filter by genre, mood, BPM and key, then listen and compare licence tiers.",
    path: "/beats",
  },
  soundPacks: {
    title: "Indian Sample Packs, Loops & One-Shots",
    description: "Original Indian sample packs, loops and one-shots recorded by independent producers. Check the contents, formats and licence before you buy.",
    path: "/sound-packs",
  },
  about: {
    title: "About Soundfuel: Indian Beat & Sample Marketplace",
    description: "Soundfuel is an Indian marketplace for original beats and sample packs from approved producers. See who runs it, how licences work and how to reach us.",
    path: "/about",
  },
  pricing: {
    title: "Beat Licence Prices and Producer Fees",
    description: "How beat licences are priced on Soundfuel: no buyer fees, one-time INR payments, licence tiers explained, and the commission producers pay on each sale.",
    path: "/pricing",
  },
  contact: {
    title: "Contact Soundfuel: Support, Refunds and Grievances",
    description: "Reach Soundfuel support by email or phone for orders, licences, refunds and copyright issues. Replies within 2 business days, Monday to Friday.",
    path: "/contact",
  },
  apply: {
    title: "Sell Your Beats and Sample Packs on Soundfuel",
    description: "Apply to sell original beats and sample packs on Soundfuel. Free to list, a commission only when you sell, and payouts to your Indian bank through Cashfree.",
    path: "/apply",
  },
  legal: {
    title: "Legal Documents and Policies",
    description: "All Soundfuel terms, licence agreements and policies in one place: terms of service, beat and sound pack licences, privacy, refunds and grievances.",
    path: "/legal",
  },
} satisfies Record<string, StaticPageSeo>;

/** Legal documents that also have a short URL; that URL is canonical, so /legal/{slug} is not a duplicate. */
export const LEGAL_SHORT_PATHS: Record<string, string> = {
  terms: "/terms",
  privacy: "/privacy",
  refunds: "/refund-policy",
  delivery: "/delivery-policy",
  copyright: "/copyright",
};

export const legalCanonicalPath = (slug: string) => LEGAL_SHORT_PATHS[slug] ?? `/legal/${slug}`;

/** Search titles and descriptions for each legal document, written for searchers rather than lawyers. */
export const LEGAL_SEO: Record<string, { title: string; description: string }> = {
  terms: { title: "Terms of Service | Soundfuel Beat Marketplace", description: "The terms for using Soundfuel: accounts, buying beat licences, payments through Cashfree, producer listings, content rules and dispute resolution." },
  "producer-agreement": { title: "Producer Agreement for Selling Beats", description: "The agreement producers accept to sell on Soundfuel: rights you keep, the promises you make about your music, licensing, payouts and account rules." },
  "fees-and-payouts": { title: "Producer Fees and Payouts Schedule", description: "Soundfuel's commission on each sale, how your share is split at payment and settled to your bank through Cashfree Easy Split, refunds and holds." },
  "beat-licence": { title: "Beat Licence Agreement and Licence Tiers", description: "What a Soundfuel beat licence lets you do: files, term, territory, streams and videos, YouTube monetisation, publishing splits and exclusive rights." },
  "sound-pack-licence": { title: "Sound Pack Licence: Royalty-Free Sample Use", description: "How you may use sounds from a Soundfuel sample pack in your own music: royalty-free use, what you cannot redistribute, credits and content ID rules." },
  "preview-licence": { title: "Listening Licence for Beats and Demos", description: "What you can and cannot do with the tagged audio you listen to on Soundfuel before buying a licence, and why recordings need a purchased licence." },
  "acceptable-use": { title: "Acceptable Use and Content Policy", description: "The rules for music, artwork, profiles and conduct on Soundfuel: original work only, no infringing or harmful content, and how we moderate listings." },
  copyright: { title: "Copyright and Takedown Policy", description: "How to report a beat or sound pack that infringes your copyright on Soundfuel, what a valid notice includes, and how a producer can send a counter-notice." },
  "ai-and-samples": { title: "AI and Sample Disclosure Policy", description: "How producers on Soundfuel declare samples and AI-assisted tools, why fully AI-generated audio is not accepted, and what buyers see on each listing." },
  privacy: { title: "Privacy Policy | Soundfuel Beat Marketplace", description: "What personal data Soundfuel collects, why, who processes it (including Cashfree and AWS), how long we keep it and how to use your rights under the DPDP Act." },
  cookies: { title: "Cookie Policy: Essential Cookies Only", description: "The cookies Soundfuel uses to keep you signed in and secure your account. We use essential cookies only, with no advertising or cross-site tracking." },
  refunds: { title: "Refund and Cancellation Policy", description: "When you can cancel a Soundfuel order or get a refund: failed payments, the 14-day review window, automatic refunds and how refunds reach your account." },
  delivery: { title: "Digital Delivery and Shipping Policy", description: "Soundfuel delivers beat files and licence agreements online, usually within minutes of payment. No physical shipping. How downloads and re-downloads work." },
  grievances: { title: "Grievance Redressal Policy and Officer", description: "How to raise a complaint with Soundfuel's grievance officer about orders, refunds, content or personal data, the response times, and how to escalate it." },
};

/**
 * Catalogue metadata. Page 1 without filters is the indexable collection. Further pages are indexable with a
 * self-referencing canonical. Filtered, searched or re-sorted views are for visitors only: noindex, follow, and no
 * canonical (a noindex page must not point its canonical elsewhere).
 */
export function catalogPageSeo(kind: "BEAT" | "SOUND_PACK", view: { page: number; filtered: boolean }) {
  const base = kind === "SOUND_PACK" ? STATIC_PAGES.soundPacks : STATIC_PAGES.beats;
  if (view.filtered) return { title: base.title, description: base.description, noindex: true as const };
  if (view.page > 1) return { title: `${base.title}, Page ${view.page}`, description: base.description, path: `${base.path}?page=${view.page}` };
  return { ...base };
}
/** Search metadata for a legal document, canonical to its short URL where one exists. */
export function legalPageSeo(slug: string): StaticPageSeo {
  const seo = LEGAL_SEO[slug] ?? { title: "Legal Documents and Policies", description: STATIC_PAGES.legal.description };
  return { ...seo, path: legalCanonicalPath(slug) };
}