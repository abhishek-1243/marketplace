import type { Metadata } from "next";
import CatalogPage, { type CatalogFilters } from "@/components/beats/CatalogPage";
import { activeFilterCount, parseCatalogParams } from "@/lib/catalog-filters";
import { pageMetadata } from "@/lib/seo";
import { catalogPageSeo } from "@/lib/seo-pages";
import { breadcrumbList } from "@/lib/structured-data";
import JsonLd from "@/components/seo/JsonLd";
export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: { searchParams: Promise<CatalogFilters> }): Promise<Metadata> {
  const query = parseCatalogParams(await searchParams, "SOUND_PACK");
  return pageMetadata(catalogPageSeo("SOUND_PACK", { page: query.page, filtered: Boolean(query.q || query.sort || activeFilterCount(query)) }));
}
export default async function SoundPacksPage({ searchParams }: { searchParams: Promise<CatalogFilters> }) {
  return <>
    <JsonLd data={breadcrumbList([{ name: "Home", path: "/" }, { name: "Sound packs", path: "/sound-packs" }])} />
    <CatalogPage kind="SOUND_PACK" filters={await searchParams} />
  </>;
}