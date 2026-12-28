import Link from "next/link";
import { LogoMark } from "./Brand";
import { SocialIcon } from "./SocialIcons";
import { operatorStatement } from "@/lib/legal-config";
import { footerSocialLinks } from "@/lib/social-links";
import styles from "./chrome.module.css";

const columns: [string, [string, string][]][] = [
  ["Discover", [["Beats", "/beats"], ["Sound packs", "/sound-packs"], ["Most played", "/beats?sort=popular#all-results"], ["Pricing", "/pricing"]]],
  ["Creators", [["Sell your sound", "/apply"], ["Sign in", "/login"], ["Copyright", "/copyright"], ["Delivery", "/delivery-policy"]]],
  ["Help & legal", [["About", "/about"], ["Contact", "/contact"], ["Terms", "/terms"], ["Privacy", "/privacy"], ["Refunds & cancellation", "/refund-policy"], ["Grievances", "/legal/grievances"], ["All legal documents", "/legal"]]],
];

export default function Footer() {
  const operator = operatorStatement();
  const socials = footerSocialLinks(process.env.SEO_SAME_AS);
  return <footer className={styles.footer}>
    <div className="site-shell">
      <div className={styles.footerTop}>
        <div className={styles.about}>
          {socials.length ? <ul className={styles.socials} aria-label="Soundfuel on social media">
            {socials.map((social) => <li key={social.id}><a href={social.url} target="_blank" rel="me noopener noreferrer" aria-label={`Soundfuel on ${social.label}`} title={social.label}><SocialIcon id={social.id} /></a></li>)}
          </ul> : null}
          <p className={styles.tagline}>Indian roots.<br />Original beats and sounds.</p>
          <p className={styles.blurb}>Beats and sound packs from independent Indian producers, with clear licence terms on every listing.</p>
          <p className={styles.promise}>Made by approved producers. Not scraped. Not generated.</p>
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
