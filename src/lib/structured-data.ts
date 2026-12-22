import { absoluteUrl, SITE_NAME } from "./seo";

// JSON-LD builders (SEO plan, section 7). They describe only what the page shows. Offers appear only when a licence
// can actually be bought; ratings are never emitted until real, verified reviews exist.

type Crumb = { name: string; path: string };

export function breadcrumbList(crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({ "@type": "ListItem", position: index + 1, name: crumb.name, item: absoluteUrl(crumb.path) })),
  };
}

export function organization(input: { description: string; email?: string; phone?: string; sameAs?: string[] }) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": absoluteUrl("/#organization"),
    name: SITE_NAME,
    url: absoluteUrl("/"),
    logo: absoluteUrl("/icons/soundfuel-apple-touch.png"),
    description: input.description,
    ...(input.email || input.phone ? { contactPoint: [{ "@type": "ContactPoint", contactType: "customer support", areaServed: "IN", availableLanguage: ["en", "hi"], ...(input.email ? { email: input.email } : {}), ...(input.phone ? { telephone: input.phone } : {}) }] } : {}),
    ...(input.sameAs?.length ? { sameAs: input.sameAs } : {}),
  };
}

export function website(description: string) {
  return { "@context": "https://schema.org", "@type": "WebSite", "@id": absoluteUrl("/#website"), name: SITE_NAME, url: absoluteUrl("/"), description, inLanguage: "en-IN", publisher: { "@id": absoluteUrl("/#organization") } };
}

export type ListingFacts = {
  id: string;
  kind: "BEAT" | "SOUND_PACK";
  title: string;
  path: string;
  description: string;
  genre: string;
  image?: string | null;
  producer: { name: string; path: string };
  bpm?: number | null;
  musicalKey?: string | null;
  sampleCount?: number | null;
  prices: number[];
  /** True only when checkout is open to the public for this listing. */
  purchasable: boolean;
};

export function listingStructuredData(listing: ListingFacts) {
  const url = absoluteUrl(listing.path);
  const producer = { "@type": "Person", name: listing.producer.name, url: absoluteUrl(listing.producer.path) };
  const image = listing.image ? absoluteUrl(listing.image) : undefined;
  const work = listing.kind === "BEAT"
    ? { "@type": "MusicRecording", name: listing.title, url, genre: listing.genre, byArtist: producer, description: listing.description, ...(image ? { image } : {}) }
    : { "@type": "CreativeWork", additionalType: "https://schema.org/MediaObject", name: listing.title, url, genre: listing.genre, creator: producer, description: listing.description, ...(image ? { image } : {}), ...(listing.sampleCount ? { size: `${listing.sampleCount} sounds` } : {}) };
  const prices = listing.prices.filter((price) => Number.isFinite(price) && price > 0);
  if (!listing.purchasable || !prices.length) return { "@context": "https://schema.org", ...work };
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: listing.title,
    url,
    description: listing.description,
    ...(image ? { image } : {}),
    category: listing.kind === "BEAT" ? "Beat licence" : "Sample pack licence",
    brand: { "@type": "Brand", name: listing.producer.name },
    subjectOf: work,
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "INR",
      lowPrice: Math.min(...prices),
      highPrice: Math.max(...prices),
      offerCount: prices.length,
      availability: "https://schema.org/InStock",
      url,
    },
  };
}

export function producerProfile(input: { name: string; path: string; description?: string | null; image?: string | null; sameAs: string[] }) {
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: absoluteUrl(input.path),
    mainEntity: {
      "@type": "Person",
      name: input.name,
      url: absoluteUrl(input.path),
      jobTitle: "Music producer",
      ...(input.description ? { description: input.description } : {}),
      ...(input.image ? { image: absoluteUrl(input.image) } : {}),
      ...(input.sameAs.length ? { sameAs: input.sameAs } : {}),
    },
  };
}
