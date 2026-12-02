"use client";

import { useRouter } from "next/navigation";
import styles from "./catalog.module.css";

export default function CatalogSort({ value, options }: { value: string; options: { label: string; value: string; href: string }[] }) {
  const router = useRouter();
  return <label>
    <span className="sr-only">Sort by</span>
    <select className={styles.sortSelect} value={value} onChange={(event) => {
      const next = options.find((option) => option.value === event.target.value);
      if (next) router.push(next.href, { scroll: false });
    }}>
      {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </label>;
}
