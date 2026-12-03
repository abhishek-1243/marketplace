import { prisma } from "@/lib/prisma";
import { catalogOrder, catalogSelect, marketplaceWhere, serializeCatalogItem } from "@/lib/catalog";
import { CATALOG_PAGE_SIZE, catalogWhere, parseCatalogParams, showsResultsFirst, type CatalogParams } from "@/lib/catalog-filters";
import { GENRES } from "@/lib/catalog-policy";
import { fallbackCover } from "@/lib/cover-art";
import type { ListingKind } from "@/lib/listing-kind";
import CatalogView, { type BrowseData } from "./CatalogView";

export type CatalogFilters = CatalogParams;

export default async function CatalogPage({ kind, filters }: { kind: ListingKind; filters: CatalogParams }) {
  const query = parseCatalogParams(filters, kind);
  const base = { ...marketplaceWhere, kind };
  const where = { ...base, ...catalogWhere(query) };
  const browse = !showsResultsFirst(query);
  const [items, total, featured, popular, genreCounts] = await Promise.all([
    prisma.listing.findMany({ where, orderBy: catalogOrder(query.sort), skip: (query.page - 1) * CATALOG_PAGE_SIZE, take: CATALOG_PAGE_SIZE, select: catalogSelect }),
    prisma.listing.count({ where }),
    browse ? prisma.listing.findMany({ where: { ...base, discoveryTier: "FEATURED" }, orderBy: catalogOrder(), take: 12, select: catalogSelect }) : [],
    browse ? prisma.listing.findMany({ where: base, orderBy: catalogOrder("popular"), take: 12, select: catalogSelect }) : [],
    browse ? prisma.listing.groupBy({ by: ["genre"], where: base, _count: { _all: true } }) : [],
  ]);

  let data: BrowseData | null = null;
  if (browse) {
    const top = genreCounts.filter((row) => GENRES.includes(row.genre))
      .toSorted((a, b) => b._count._all - a._count._all || GENRES.indexOf(a.genre) - GENRES.indexOf(b.genre)).slice(0, 4);
    const artwork = await Promise.all(top.map((row) => prisma.listing.findFirst({ where: { ...base, genre: row.genre, coverArt: { not: null } }, orderBy: catalogOrder("popular"), select: { coverArt: true } })));
    data = {
      genres: top.map((row, index) => ({ name: row.genre, count: row._count._all, cover: artwork[index]?.coverArt || fallbackCover(`genre:${row.genre}`) })),
      selects: featured.length ? { eyebrow: "Soundfuel Selects", title: "Picked for the late hours", items: featured.map(serializeCatalogItem) }
        : popular.length ? { eyebrow: "Trending now", title: "Most played this week", items: popular.map(serializeCatalogItem) } : null,
    };
  }

  return <CatalogView kind={kind} query={query} items={items.map(serializeCatalogItem)} total={total} browse={data} />;
}
