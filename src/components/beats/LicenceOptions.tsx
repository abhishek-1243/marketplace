import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { licenceFiles, licenceHighlights, licenceShortName, termLabel, territoryLabel, type DisplayPlan } from "@/lib/licence-display";
import styles from "./licence-options.module.css";

/**
 * Licence cards on a listing. When the buyer can purchase, each card is the way in: it opens checkout with that
 * licence already selected, so choosing a tier happens once.
 */
export default function LicenceOptions({ listingId, pack, plans, canBuy, status }: { listingId: string; pack: boolean; plans: (DisplayPlan & { id: string })[]; canBuy: boolean; status?: string }) {
  return <section id="licence-options" className={styles.section} aria-labelledby="licence-options-title">
    <div className={styles.head}>
      <h2 id="licence-options-title" className={styles.title}>{pack ? "Licence" : "Choose a licence"}</h2>
      <p className={styles.lead}>Prices in Indian rupees, with no extra fees. You&apos;ll read the full agreement before you pay. <Link href="/pricing">How pricing works</Link></p>
      {status && <p role="status" className={styles.status}>{status}</p>}
    </div>
    <ul className={styles.grid}>
      {plans.map((plan) => {
        const body = <>
          <span className={styles.name}>{pack ? "Sound pack licence" : licenceShortName(plan.type)}</span>
          <span className={styles.price}>{formatPrice(plan.price)}</span>
          <span className={styles.meta}>{[licenceFiles(plan).join(" · "), termLabel(plan.termMonths), territoryLabel(plan.territory)].join("  ·  ")}</span>
          <ul className={styles.highlights}>{licenceHighlights(plan).map((line) => <li key={line}><Check size={14} strokeWidth={2.5} aria-hidden="true" />{line}</li>)}</ul>
          {canBuy && <span className={styles.cta}>Choose {pack ? "licence" : licenceShortName(plan.type)}<ArrowRight size={16} aria-hidden="true" /></span>}
        </>;
        return <li key={plan.id} data-exclusive={plan.isExclusive ? "" : undefined}>
          {canBuy ? <Link href={`/checkout/${listingId}?plan=${plan.id}`} className={styles.card}>{body}</Link> : <div className={styles.card} data-static="">{body}</div>}
        </li>;
      })}
    </ul>
  </section>;
}
