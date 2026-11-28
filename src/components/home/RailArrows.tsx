"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import styles from "./home.module.css";

/** Back and forward arrows for a scrolling rail, as in Apple Music and YouTube Music. Each press moves one page. */
export default function RailArrows({ target, label }: { target: string; label: string }) {
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  useEffect(() => {
    const rail = document.getElementById(target);
    const first = rail?.firstElementChild, last = rail?.lastElementChild;
    if (!rail || !first || !last) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === first) setAtStart(entry.intersectionRatio > 0.95);
        if (entry.target === last) setAtEnd(entry.intersectionRatio > 0.95);
      }
    }, { root: rail, threshold: [0, 0.95, 1] });
    observer.observe(first);
    observer.observe(last);
    return () => observer.disconnect();
  }, [target]);

  const page = (direction: 1 | -1) => {
    const rail = document.getElementById(target);
    rail?.scrollBy({ left: direction * rail.clientWidth * 0.9 });
  };

  if (atStart && atEnd) return null;
  return <div className={styles.arrows}>
    <button type="button" className={styles.arrow} aria-controls={target} aria-label={`Previous ${label}`} disabled={atStart} onClick={() => page(-1)}><ChevronLeft size={20} aria-hidden="true" /></button>
    <button type="button" className={styles.arrow} aria-controls={target} aria-label={`More ${label}`} disabled={atEnd} onClick={() => page(1)}><ChevronRight size={20} aria-hidden="true" /></button>
  </div>;
}
