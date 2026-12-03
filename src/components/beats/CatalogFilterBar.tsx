"use client";

import { useRouter } from "next/navigation";
import { BPM_RANGES, catalogSearch, PRICE_RANGES, SORTS, type CatalogQuery } from "@/lib/catalog-filters";
import { GENRES, KEYS, MOODS } from "@/lib/catalog-policy";
import type { ListingKind } from "@/lib/listing-kind";
import styles from "./catalog.module.css";

type Key = "genre" | "mood" | "bpm" | "key" | "price" | "sort";
const named = (values: readonly string[]) => values.map((value) => [value, value] as const);
const ranged = (ranges: typeof BPM_RANGES) => ranges.map(([label, value]) => [label, value] as const);

export default function CatalogFilterBar({ kind, query, basePath, total, anchor }: { kind: ListingKind; query: CatalogQuery; basePath: string; total: number; anchor?: string }) {
  const router = useRouter();
  const pack = kind === "SOUND_PACK";
  const change = (key: Key, value: string) => {
    const keepPlace = key === "sort" && anchor;
    router.push(`${basePath}${catalogSearch(query, { [key]: value || undefined })}${keepPlace ? `#${anchor}` : ""}`);
  };
  const filter = (key: Key, label: string, options: readonly (readonly [string, string])[]) => {
    const value = (query[key] as string | undefined) ?? "";
    return <label key={key} className={styles.filter} data-active={value ? "" : undefined}>
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(event) => change(key, event.target.value)} className={styles.select}>
        <option value="">{value ? `Any ${label === "BPM" ? "BPM" : label.toLowerCase()}` : label}</option>
        {options.map(([optionLabel, optionValue]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>)}
      </select>
    </label>;
  };

  return <div className={styles.filterBar}>
    <div className={styles.filters} role="group" aria-label="Filters">
      {filter("genre", "Genre", named(GENRES))}
      {!pack && filter("bpm", "BPM", ranged(BPM_RANGES))}
      {!pack && filter("key", "Key", named(KEYS))}
      {filter("mood", "Mood", named(MOODS))}
      {filter("price", "Price", ranged(PRICE_RANGES))}
    </div>
    <div className={styles.sortGroup}>
      <span className={styles.count}>{total.toLocaleString("en-IN")} {pack ? (total === 1 ? "pack" : "packs") : (total === 1 ? "beat" : "beats")}</span>
      <label className={styles.filter}>
        <span className="sr-only">Sort by</span>
        <select value={query.sort ?? "recommended"} onChange={(event) => change("sort", event.target.value)} className={styles.select}>
          {SORTS.map(([label, value]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
    </div>
  </div>;
}
