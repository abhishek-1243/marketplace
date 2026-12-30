"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import BeatCard, { CatalogCardItem } from "@/components/beats/BeatCard";
import styles from "./storefront.module.css";

const SORTS = { newest: "Newest", popular: "Most played", "price-asc": "Price: low to high", "price-desc": "Price: high to low" } as const;
type Sort = keyof typeof SORTS;
const lowest = (item: CatalogCardItem) => (item.licensePlans.length ? Math.min(...item.licensePlans.map((plan) => plan.price)) : Infinity);

/** Product-type pills (homepage style) and a sort menu over the producer's catalogue. Items arrive newest first. */
export default function StorefrontBeats({ beats, username, kind }: { beats: CatalogCardItem[]; username: string; kind: "BEAT" | "SOUND_PACK" }) {
  const [sort, setSort] = useState<Sort>("newest");
  const sorted = useMemo(() => {
    if (sort === "newest") return beats;
    const copy = [...beats];
    if (sort === "popular") return copy.sort((a, b) => b.plays - a.plays);
    return copy.sort((a, b) => (sort === "price-asc" ? lowest(a) - lowest(b) : lowest(b) - lowest(a)));
  }, [beats, sort]);
  return <section aria-label={kind === "BEAT" ? "Beats" : "Sound packs"}>
    <div className={styles.toolbar}>
      <nav aria-label="Product type" className={styles.kinds}>
        <Link href={`/${username}?kind=BEAT`} className="filter-chip" aria-current={kind === "BEAT" ? "page" : undefined}>Beats</Link>
        <Link href={`/${username}?kind=SOUND_PACK`} className="filter-chip" aria-current={kind === "SOUND_PACK" ? "page" : undefined}>Sound packs</Link>
      </nav>
      {beats.length > 1 && <label className={styles.sort}>Sort:
        <select value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
          {Object.entries(SORTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>}
    </div>
    {sorted.length
      ? <div className={`catalog-grid ${styles.grid}`}>{sorted.map((beat) => <BeatCard key={beat.id} beat={beat} queue={sorted} hideProducer />)}</div>
      : <p className="empty-state mt-5 text-secondary">No {kind === "BEAT" ? "beats" : "sound packs"} published yet.</p>}
  </section>;
}
