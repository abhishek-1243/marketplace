"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleHelp, LayoutGrid, Store, Upload, UserRound, type LucideIcon } from "lucide-react";
import styles from "./studio.module.css";

type Item = { href: string; label: string; icon: LucideIcon; external?: boolean };

// Labels name what is behind each item ("Releases", not "Home"). Vertical rail on desktop, a scrolling tab row on phones.
export default function StudioRail({ username, approved }: { username: string; approved: boolean }) {
  const pathname = usePathname();
  const items: Item[] = [
    { href: "/dashboard", label: "Releases", icon: LayoutGrid },
    ...(approved ? [{ href: "/dashboard/upload", label: "Upload", icon: Upload }, { href: `/${username}`, label: "Storefront", icon: Store, external: true }] : []),
    { href: "/dashboard/settings", label: "Profile", icon: UserRound },
  ];
  const link = ({ href, label, icon: Icon, external }: Item) => {
    const current = !external && pathname === href;
    return <li key={href}><Link href={href} className={styles.railLink} aria-current={current ? "page" : undefined}><span className={styles.railIcon}><Icon size={20} strokeWidth={1.75} aria-hidden="true" /></span><span className={styles.railLabel}>{label}</span></Link></li>;
  };
  return <nav className={styles.rail} aria-label="Creator studio">
    <ul className={styles.railList}>{items.map(link)}</ul>
    <ul className={`${styles.railList} ${styles.railEnd}`}>{link({ href: "/contact", label: "Help", icon: CircleHelp, external: true })}</ul>
  </nav>;
}
