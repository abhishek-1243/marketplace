"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import type { LegalSection } from "@/lib/legal-reader";
import styles from "./legal-reader.module.css";

export default function LegalContents({ sections }: { sections: LegalSection[] }) {
  const [expanded, setExpanded] = useState(false);
  const [current, setCurrent] = useState(sections[0]?.id ?? "");
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      const entry = entries.filter(item => item.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (entry) setCurrent(entry.target.id);
    }, { rootMargin: "-100px 0px -55% 0px" });
    for (const section of sections) { const element = document.getElementById(section.id); if (element) observer.observe(element); }
    return () => observer.disconnect();
  }, [sections]);
  return <aside className={styles.aside}>
    <nav aria-label="On this page">
      <p className={styles.contentsHeading}>On this page</p>
      <button className={styles.mobileToggle} aria-expanded={expanded} aria-controls="legal-contents" onClick={() => setExpanded(value => !value)}>On this page<ChevronDown size={16} /></button>
      <ol id="legal-contents" className={styles.contentsList} data-open={expanded}>{sections.map(section => <li key={section.id}><a href={"#" + section.id} aria-current={current === section.id ? "location" : undefined} onClick={() => { setCurrent(section.id); setExpanded(false); }}>{section.title}</a></li>)}</ol>
    </nav>
    <div className={styles.help}><p>A question about these terms?<br />We’re here to help.</p><Link href="/contact">Contact Soundfuel<ArrowUpRight size={12} /></Link></div>
  </aside>;
}
