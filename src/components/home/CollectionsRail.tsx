"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import styles from "./home.module.css";

export type Collection = { title: string; note: string; href: string; cover: string; thumbs: string[] };

/** Genre collections built from live listings, with a next button for pointer users. */
export default function CollectionsRail({ collections }: { collections: Collection[] }) {
  const ref = useRef<HTMLUListElement>(null);
  const [atEnd, setAtEnd] = useState(false);
  // The browser reports when the last card is fully in view; no work on every scroll frame.
  useEffect(() => {
    const rail = ref.current, last = rail?.lastElementChild;
    if (!rail || !last) return;
    const observer = new IntersectionObserver(([entry]) => setAtEnd(entry.isIntersecting), { root: rail, threshold: 0.95 });
    observer.observe(last);
    return () => observer.disconnect();
  }, [collections.length]);
  return <div className={styles.railWrap}>
    <ul ref={ref} className={styles.rail} aria-label="Collections">
      {collections.map((collection) => <li key={collection.href}><Link href={collection.href} className={styles.collection}>
        <span className={styles.collectionHero}><img src={collection.cover} alt="" loading="lazy" decoding="async" /><span>{collection.title}<small>{collection.note}</small></span></span>
        <span className={styles.collectionThumbs}>{collection.thumbs.map((thumb, index) => <span key={index}><img src={thumb} alt="" loading="lazy" decoding="async" /></span>)}</span>
      </Link></li>)}
    </ul>
    {/* Smoothness comes from CSS scroll-behavior, which the reduced-motion preference switches off. */}
    <button type="button" className={styles.railNext} aria-label="Next collections" disabled={atEnd} onClick={() => ref.current?.scrollBy({ left: ref.current.clientWidth * 0.8 })}><ArrowRight size={20} aria-hidden="true" /></button>
  </div>;
}
