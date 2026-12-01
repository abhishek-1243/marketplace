"use client";

import { useEffect, useRef, useState } from "react";
import { heroBackground } from "@/lib/cover-art";
import styles from "./home.module.css";

/**
 * Artwork from /public/images/background-animation drifting behind the hero headline: the top row moves left, the bottom row right.
 * Reduced motion is handled entirely in CSS (`prefers-reduced-motion` stops the animation).
 */
export default function HeroBackdrop() {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const loadAll = useAfterPageLoad();
  // Pause the drift while the hero is off screen (no work the user cannot see).
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className={styles.backdrop} aria-hidden="true">
    <DriftRow row="top" speed={34} paused={!visible} loadAll={loadAll} />
    <DriftRow row="bottom" speed={27} paused={!visible} loadAll={loadAll} />
  </div>;
}

/** Tiles visible on first paint even on wide screens; the rest start loading once the page has finished loading. */
const EAGER_TILES = 4;

/** True after the window `load` event. Native lazy loading cannot be used for the rest: the drift is a compositor
 *  animation, so the browser does not re-check off-screen tiles until scrolling or pointer movement forces a frame. */
function useAfterPageLoad() {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (document.readyState === "complete") return setLoaded(true);
    const done = () => setLoaded(true);
    window.addEventListener("load", done, { once: true });
    return () => window.removeEventListener("load", done);
  }, []);
  return loaded;
}

/** Tiles scale with the viewport, so the loop duration comes from the measured row width (constant px/s). */
function DriftRow({ row, speed, paused, loadAll }: { row: "top" | "bottom"; speed: number; paused: boolean; loadAll: boolean }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const tiles = heroBackground.filter((tile) => tile.row === row);
  useEffect(() => {
    const track = trackRef.current, set = track?.firstElementChild as HTMLElement | null;
    if (!track || !set) return;
    const update = () => track.style.setProperty("--drift-duration", `${(set.offsetWidth / speed).toFixed(1)}s`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(set);
    return () => observer.disconnect();
  }, [speed]);
  return <div ref={trackRef} className={styles.track} data-row={row} data-paused={paused}>
    {[0, 1].map((copy) => <div key={copy} className={styles.trackSet}>
      {tiles.map((tile, index) => <div key={`${copy}-${index}`} className={styles.tile} data-shape={tile.shape}>{/* Decorative tiles load at the browser's normal priority. */}<picture><source type="image/avif" srcSet={tile.avif} sizes={tile.sizes} /><img src={tile.src} srcSet={tile.webp} sizes={tile.sizes} alt="" loading={loadAll || (copy === 0 && index < EAGER_TILES) ? "eager" : "lazy"} decoding="async" /></picture></div>)}
    </div>)}
  </div>;
}
