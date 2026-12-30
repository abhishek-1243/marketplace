"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, CircleAlert, FileText, Loader2, LockKeyhole, ShieldCheck } from "lucide-react";
import { COMMERCE_TERMS_VERSION } from "@/lib/commerce-policy";
import { checkoutReturnPath } from "@/lib/account-terms";
import styles from "@/components/account/account-flow.module.css";

export default function AcceptanceForm({ returnTo }: { returnTo: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <form className={styles.card} aria-busy={busy} onSubmit={async event => {
    event.preventDefault();
    if (busy) return;
    const accepted = new FormData(event.currentTarget).get("accepted") === "on";
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/account-terms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accepted, version: COMMERCE_TERMS_VERSION }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save your acceptance");
      router.replace(checkoutReturnPath(returnTo));
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Please try again"); setBusy(false); }
  }}>
    <section className={styles.section} aria-labelledby="account-terms-title">
      <div className={styles.sectionHeading}><h2 id="account-terms-title">Review account terms</h2><span className={styles.private}><ShieldCheck size={13} />Your choice</span></div>
      <p className={styles.hint}>Take a moment to review. Both documents open in a new tab, so you won’t lose your place.</p>
      <div className={styles.documentList}>
        <Link href="/legal/terms" target="_blank" rel="noopener noreferrer" className={styles.documentLink} aria-label="Terms of Service (opens in a new tab)"><span className={styles.documentMain}><FileText size={20} /><span><strong>Terms of Service</strong><small>How buying and using Soundfuel works.</small></span></span><ArrowUpRight size={16} /></Link>
        <Link href="/legal/privacy" target="_blank" rel="noopener noreferrer" className={styles.documentLink} aria-label="Privacy Policy (opens in a new tab)"><span className={styles.documentMain}><LockKeyhole size={20} /><span><strong>Privacy Policy</strong><small>Your information, your rights and your choices.</small></span></span><ArrowUpRight size={16} /></Link>
      </div>
    </section>
    <div className={styles.section}>
      <label className={styles.consent}><input type="checkbox" name="accepted" required disabled={busy} /><span>I am at least 18 and accept the Terms of Service and Privacy Policy.</span></label>
      <div className={styles.actions}><button className="soundfuel-button" disabled={busy} aria-busy={busy}>{busy ? <><Loader2 size={16} className="animate-spin" />Saving…</> : <>Accept and continue<ArrowRight size={16} /></>}</button></div>
      <p className={styles.hint + " text-center"}>No payment is taken on this step.</p>
      <p className={styles.version}>Account terms · {COMMERCE_TERMS_VERSION}</p>
      {error && <div role="alert" className={styles.feedback}><CircleAlert size={18} /><span>{error}</span></div>}
    </div>
  </form>;
}
