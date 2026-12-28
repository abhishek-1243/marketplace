import Link from "next/link";
import styles from "./chrome.module.css";

const LINKS: [string, string][] = [["Help", "/contact"], ["Producer agreement", "/legal/producer-agreement"], ["Fees and payouts", "/legal/fees-and-payouts"], ["Terms", "/terms"], ["Privacy", "/privacy"], ["All legal documents", "/legal"]];

export default function StudioFooter() {
  return <footer className={styles.studioFooter}>
    <p>© {new Date().getFullYear()} Soundfuel</p>
    <nav aria-label="Help and legal"><ul>{LINKS.map(([label, href]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul></nav>
  </footer>;
}
