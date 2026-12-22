import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { marketplaceWhere, publicCatalogWhere } from "@/lib/catalog";
import { LEGAL_DOCUMENTS } from "@/lib/legal-documents";
import { legalEffectiveDate } from "@/lib/legal-config";
import { listingHref } from "@/lib/listing-kind";
import { absoluteUrl } from "@/lib/seo";
import { STATIC_SITEMAP_PATHS } from "@/lib/seo-crawl";
import { legalCanonicalPath } from "@/lib/seo-pages";

// Built from the database on request: the Docker build has no database, and listings change often.
export const dynamic = "force-dynamic";

/**
 * Canonical, indexable URLs only: marketplace listings (storefront-only ones are noindex), approved producers with
 * public work, fixed pages and legal documents. lastModified is a real date or omitted, never "now".
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [listings, producers] = await Promise.all([
    prisma.listing.findMany({ where: marketplaceWhere, select: { id: true, kind: true, updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 45_000 }),
    prisma.user.findMany({
      where: { role: "PRODUCER", producerStatus: "APPROVED", listings: { some: publicCatalogWhere } },
      select: { username: true, updatedAt: true, listings: { where: publicCatalogWhere, select: { updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 1 } },
      take: 4_000,
    }),
  ]).catch((error) => {
    // Still serve the fixed pages; Google re-reads the sitemap later.
    console.error("Sitemap database query failed", error instanceof Error ? error.message : "unknown error");
    return [[], []] as const;
  });
  const newest = listings[0]?.updatedAt;
  const legalDate = legalEffectiveDate() ?? undefined;
  return [
    ...STATIC_SITEMAP_PATHS.map((path) => ({ url: absoluteUrl(path), ...(["/", "/beats", "/sound-packs"].includes(path) && newest ? { lastModified: newest } : {}) })),
    ...LEGAL_DOCUMENTS.map((doc) => ({ url: absoluteUrl(legalCanonicalPath(doc.slug)), ...(legalDate ? { lastModified: legalDate } : {}) })),
    ...producers.map((producer) => {
      const latest = [producer.updatedAt, producer.listings[0]?.updatedAt].filter((date): date is Date => Boolean(date)).sort((a, b) => b.getTime() - a.getTime())[0];
      return { url: absoluteUrl(`/${producer.username}`), lastModified: latest };
    }),
    ...listings.map((listing) => ({ url: absoluteUrl(listingHref(listing)), lastModified: listing.updatedAt })),
  ];
}
