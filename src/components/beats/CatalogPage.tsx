import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { catalogOrder, catalogSelect, marketplaceWhere, serializeCatalogItem } from "@/lib/catalog";
import type { ListingKind } from "@/lib/listing-kind";
import CatalogView, { CATALOG_PAGE_SIZE, type CatalogFilters } from "./CatalogView";

export type { CatalogFilters };
export default async function CatalogPage({ kind, filters }: { kind: ListingKind; filters: CatalogFilters }) {
  const page = Math.floor(Math.min(1000, Math.max(1, Number(filters.page) || 1)));
  const q = filters.q?.trim().slice(0, 80);
  const where: Prisma.ListingWhereInput = {
    ...marketplaceWhere, kind,
    ...(filters.genre && filters.genre !== "All" ? { genre: filters.genre } : {}),
    ...(q ? { OR: ["title", "description", "genre", "region", "instruments"].map((field) => ({ [field]: { contains: q, mode: "insensitive" } })) } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.listing.findMany({ where, orderBy: catalogOrder(filters.sort), skip: (page - 1) * CATALOG_PAGE_SIZE, take: CATALOG_PAGE_SIZE, select: catalogSelect }),
    prisma.listing.count({ where }),
  ]);
  return <CatalogView kind={kind} items={items.map(serializeCatalogItem)} total={total} page={page} filters={{ ...filters, q }} />;
}
