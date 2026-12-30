"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, CheckCircle2, ChevronDown, CircleAlert, FileText, Loader2, LockKeyhole, ShieldCheck } from "lucide-react";
import { COMMERCE_TERMS_VERSION } from "@/lib/commerce-policy";
import styles from "@/components/account/account-flow.module.css";

export type SellerFormProps = { address: string; phone: string; listings: { id: string; title: string; text: string }[] };
const documents = [
  { href: "/legal/terms", title: "Terms of Service" },
  { href: "/legal/privacy", title: "Privacy Policy" },
  { href: "/legal/producer-agreement", title: "Producer Agreement" },
  { href: "/legal/fees-and-payouts", title: "Fees and Payouts" },
  { href: "/legal/ai-and-samples", title: "AI and Samples" },
];

export default function AcceptanceForm({ address, phone, listings }: SellerFormProps) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  function validate(name: "address" | "phone", value: string) {
    const min = name === "address" ? 12 : 8;
    setErrors(current => ({ ...current, [name]: value.trim().length < min ? (name === "address" ? "Enter your complete correspondence address." : "Enter a valid contact number, including the country code if needed.") : "" }));
  }
  return <form className={styles.card} aria-busy={busy} onSubmit={async event => {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setMessage(""); setSaved(false);
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/legal-acceptance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accepted: form.get("accepted") === "on", version: COMMERCE_TERMS_VERSION, businessAddress: form.get("address"), sellerPhone: form.get("phone"), disclosures: listings.filter(l => String(form.get(l.id) || "").trim()).map(l => ({ id: l.id, text: form.get(l.id) })) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save your details. Please try again.");
      setSaved(true);
      setMessage("Details saved. Soundfuel will confirm your private payout verification before sales open.");
      router.refresh();
    } catch (e) { setMessage(e instanceof Error ? e.message : "Could not save your details. Please try again."); } finally { setBusy(false); }
  }}>
    <section className={styles.section} aria-labelledby="seller-details-title">
      <div className={styles.sectionHeading}><h2 id="seller-details-title">Your verification details</h2><span className={styles.private}><LockKeyhole size={12} />Private</span></div>
      <p className={styles.hint}>We already have your account name and email. Just add the details needed for seller and payout verification.</p>
      <div className={styles.fields}>
        <label className={styles.field} htmlFor="seller-address"><span>Correspondence address <small>Required</small></span>
          <textarea id="seller-address" name="address" defaultValue={address} placeholder="Street address, city, state and PIN code" required minLength={12} maxLength={600} autoComplete="street-address" disabled={busy} aria-invalid={Boolean(errors.address)} aria-describedby={errors.address ? "seller-address-error" : "seller-private-note"} onBlur={e => validate("address", e.target.value)} onChange={e => { if (errors.address) validate("address", e.target.value); }} />
          {errors.address && <span id="seller-address-error" className={styles.error}>{errors.address}</span>}
        </label>
        <label className={styles.field} htmlFor="seller-phone"><span>Contact number <small>Required</small></span>
          <input id="seller-phone" name="phone" type="tel" autoComplete="tel" defaultValue={phone} placeholder="+91" required minLength={8} maxLength={30} disabled={busy} aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "seller-phone-error" : "seller-private-note"} onBlur={e => validate("phone", e.target.value)} onChange={e => { if (errors.phone) validate("phone", e.target.value); }} />
          {errors.phone && <span id="seller-phone-error" className={styles.error}>{errors.phone}</span>}
        </label>
      </div>
      <p id="seller-private-note" className={styles.hint}>Not shown on your storefront, listings or checkout. Your legal name appears in licence agreements.</p>
    </section>
    {listings.length > 0 && <details className={styles.disclosure}>
      <summary><span><FileText size={16} />Previously licensed beats <span className={styles.private}>{listings.length}</span></span><ChevronDown size={16} /></summary>
      <div className={styles.disclosureBody}>
        <p className={styles.hint}>Selling an Exclusive? Declare earlier licences sold outside Soundfuel. Soundfuel sales are included automatically. Write “None” only if that is true. Do not include buyers’ private contact details.</p>
        <div className={styles.fields}>{listings.map(l => <label key={l.id} className={styles.field} htmlFor={"prior-" + l.id}><span>{l.title}</span><textarea id={"prior-" + l.id} name={l.id} defaultValue={l.text} maxLength={5000} disabled={busy} placeholder="Prior licence dates, rights, territory and duration, or None" /></label>)}</div>
      </div>
    </details>}
    <details className={styles.disclosure}>
      <summary><span><ShieldCheck size={16} />Producer agreements</span><ChevronDown size={16} /></summary>
      <div className={styles.disclosureBody}>
        <p className={styles.hint}>Review the documents before accepting. Each opens in a new tab, so your details stay here.</p>
        <div className={styles.documentList}>{documents.map(doc => <Link href={doc.href} key={doc.href} target="_blank" rel="noopener noreferrer" className={styles.documentLink} aria-label={doc.title + " (opens in a new tab)"}>{doc.title}<ArrowUpRight size={15} aria-hidden="true" /></Link>)}</div>
        <p className={styles.version}>Agreement bundle {COMMERCE_TERMS_VERSION}</p>
      </div>
    </details>
    <div className={styles.section}>
      <label className={styles.consent}><input type="checkbox" name="accepted" required disabled={busy} /><span>I am at least 18 and accept the linked producer agreements. I authorise Soundfuel to issue licences and collect payments as my agent, and confirm my details and disclosures are accurate.</span></label>
      <div className={styles.actions}><p><LockKeyhole size={12} />Private details. No bank numbers here.</p><button className="soundfuel-button" disabled={busy} aria-busy={busy}>{busy ? <><Loader2 size={16} className="animate-spin" />Saving…</> : <>Save seller setup<ArrowRight size={16} /></>}</button></div>
      {message && <div className={styles.feedback} role={saved ? "status" : "alert"}>{saved ? <CheckCircle2 size={18} /> : <CircleAlert size={18} />}<span>{message}{saved && <> <Link href="/dashboard" className="underline underline-offset-4">Return to studio</Link>.</>}</span></div>}
    </div>
  </form>;
}
