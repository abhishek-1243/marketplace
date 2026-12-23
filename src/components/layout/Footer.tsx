import Link from "next/link";
import { LogoMark } from "./Brand";
import { operatorStatement } from "@/lib/legal-config";
import styles from "./chrome.module.css";

const columns: [string, [string, string][]][] = [
  ["Discover", [["Beats", "/beats"], ["Sound packs", "/sound-packs"], ["Most played", "/beats?sort=popular#all-results"], ["Pricing", "/pricing"]]],
  ["Creators", [["Sell your sound", "/apply"], ["Sign in", "/login"], ["Copyright", "/copyright"], ["Delivery", "/delivery-policy"]]],
  ["Help & legal", [["About", "/about"], ["Contact", "/contact"], ["Terms", "/terms"], ["Privacy", "/privacy"], ["Refunds & cancellation", "/refund-policy"], ["Grievances", "/legal/grievances"], ["All legal documents", "/legal"]]],
];

export default function Footer() {
  const operator = operatorStatement();
  return <footer className={styles.footer}>
    <div className="site-shell">
      <div className={styles.footerTop}>
        <div className={styles.about}>
          <p><strong>Indian roots. Original beats and sounds.</strong> Beats and sound packs from independent Indian producers, with clear licence terms on every listing.</p>
          <p>Made by approved producers. Not scraped. Not generated.</p>
        </div>
        {columns.map(([title, links]) => <nav key={title} className={styles.col} aria-label={title}><h2>{title}</h2><ul>{links.map(([label, href]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul></nav>)}
      </div>
      <div className={styles.bottom}>
        <p className={styles.legal}>© {new Date().getFullYear()} Soundfuel.{operator ? ` ${operator}` : ""}</p>
        <p className={styles.giant} aria-hidden="true"><LogoMark className="" />soundfuel</p>
      </div>
    </div>
  </footer>;
}
