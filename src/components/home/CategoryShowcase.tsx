"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Drum, Music2, Package } from "lucide-react";
import { LogoMark } from "@/components/layout/Brand";
import styles from "./home.module.css";

export type Category = { name: string; count: string; href: string; cover: string };
export type CategoryTabs = { beats: Category[]; packs: Category[]; instruments: Category[] };
const tabs = [["beats", "Beats", Music2], ["packs", "Sound packs", Package], ["instruments", "Instruments", Drum]] as const;

/** Envato's "Why millions choose" cards: tabs over a staggered grid of real categories with live counts. */
export default function CategoryShowcase({ heading, categories }: { heading: ReactNode; categories: CategoryTabs }) {
  const available = tabs.filter(([key]) => categories[key].length);
  const [tab, setTab] = useState<keyof CategoryTabs>(available[0]?.[0] ?? "beats");
  const select = (key: keyof CategoryTabs) => { setTab(key); document.getElementById(`tab-${key}`)?.focus(); };
  return <>
    <div className={styles.sectionHead}>{heading}
    {available.length > 1 && <div className={styles.tabs} role="tablist" aria-label="Browse by">
      {available.map(([key, label, Icon]) => <button key={key} type="button" role="tab" id={`tab-${key}`} aria-selected={tab === key} aria-controls="showcase-panel" tabIndex={tab === key ? 0 : -1} className={styles.tab} onClick={() => setTab(key)} onKeyDown={(event) => {
        const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        const index = available.findIndex(([entry]) => entry === tab);
        select(available[(index + step + available.length) % available.length][0]);
      }}><Icon size={15} aria-hidden="true" />{label}</button>)}
    </div>}
    </div>
    {available.length > 0 && <div className={styles.showcase}>
      <div className={styles.showcaseFrame} aria-hidden="true" />
      <span className={styles.frameLogo} aria-hidden="true"><LogoMark className="h-[2.47rem] w-[1.9rem]" /></span>
      <ul id="showcase-panel" role={available.length > 1 ? "tabpanel" : undefined} aria-labelledby={available.length > 1 ? `tab-${tab}` : undefined} className={styles.cards}>
        {categories[tab].map((category) => <li key={category.name}><Link href={category.href} className={styles.category}>
          <span><span className={styles.categoryName}>{category.name}</span><span className={styles.categoryCount}>{category.count}</span></span>
          <span className={styles.categoryArt}><img src={category.cover} alt="" loading="lazy" /></span>
        </Link></li>)}
      </ul>
    </div>}
  </>;
}
