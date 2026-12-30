"use client";

import { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import Script from "next/script";
import { ArrowRight, Check, ChevronLeft, CreditCard, Download, FileText, Landmark, Loader2, Lock, ShieldCheck, Smartphone } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { licenceFiles, licenceHighlights, licenceName, licenceShortName, rightsSummary, termLabel, territoryLabel, type DisplayPlan } from "@/lib/licence-display";
import { formatIndianMobile, normaliseIndianMobile } from "@/lib/phone";
import { currentPath, useSignIn } from "@/store/sign-in";
import styles from "./checkout.module.css";

declare global {
  interface Window {
    Cashfree?: (options: { mode: "sandbox" | "production" }) => { checkout: (options: { paymentSessionId: string; redirectTarget: "_self" }) => Promise<{ error?: { message?: string } }> };
  }
}

type Plan = DisplayPlan & { id: string };
type Beat = { id: string; kind: string; title: string; coverArt: string | null; href: string; producer: { displayName: string }; licensePlans: Plan[] };
type Step = "license" | "agreement" | "payment";
const STEPS: { id: Step; label: string; title: string }[] = [
  { id: "license", label: "Licence", title: "Choose a licence" },
  { id: "agreement", label: "Agreement", title: "Review the agreement" },
  { id: "payment", label: "Payment", title: "Pay securely" },
];

export default function CheckoutClient({ beat, paymentsEnabled, sandbox = false, savedPhone = "", initialPlanId }: { beat: Beat; paymentsEnabled: boolean; sandbox?: boolean; savedPhone?: string; initialPlanId?: string }) {
  const { data: session } = useSession();
  const showSignIn = useSignIn((state) => state.show);
  const [step, setStep] = useState<Step>("license");
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(beat.licensePlans.find((plan) => plan.id === initialPlanId) ?? (beat.licensePlans.length === 1 ? beat.licensePlans[0] : null));
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState("");
  const [phone, setPhone] = useState(savedPhone ? formatIndianMobile(normaliseIndianMobile(savedPhone) ?? savedPhone) : "");
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [quote, setQuote] = useState<{ orderId: string; content: string; hash: string; expiresAt: string } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  const pack = beat.kind === "SOUND_PACK";
  const stepIndex = STEPS.findIndex((entry) => entry.id === step);
  const validPhone = normaliseIndianMobile(phone);

  // Each step starts at the top with its heading focused, so keyboard and screen-reader users land on the new content.
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  if (paymentsEnabled && !session) return <Gate title={`Sign in to license this ${pack ? "pack" : "beat"}`} text="Your licence and files are saved to your account, so you can download them again any time." action={<button type="button" className="soundfuel-button" aria-haspopup="dialog" onClick={() => showSignIn(currentPath())}>Sign in</button>} back={beat.href} />;
  if (paymentsEnabled && session && !session.user.onboardingComplete) return <Gate title="Finish setting up your profile" text="It takes a minute: we need your legal name for the licence agreement." action={<Link href="/onboarding" className="soundfuel-button">Continue setup</Link>} back={beat.href} />;

  function choose(plan: Plan) {
    setSelectedPlan(plan); setQuote(null); setAgreed(false); setError("");
  }
  async function prepareAgreement() {
    if (!selectedPlan) return;
    setPreparing(true); setAgreed(false); setError("");
    try {
      const response = await fetch("/api/checkout/prepare", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ listingId: beat.id, licensePlanId: selectedPlan.id, kind: beat.kind }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "We couldn't prepare the agreement. Please try again.");
      setQuote(result); setStep("agreement");
    } catch (e) { setError(e instanceof Error ? e.message : "We couldn't prepare the agreement. Please try again."); } finally { setPreparing(false); }
  }
  async function beginPayment() {
    if (!paymentsEnabled || !selectedPlan || !quote || !agreed) return;
    setPhoneTouched(true);
    if (!validPhone) { document.getElementById("checkout-mobile")?.focus(); return; }
    if (!window.Cashfree) { setError("The secure payment page is still loading. Please try again in a moment."); return; }
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: quote.orderId, agreementHash: quote.hash, acceptedAgreement: true, phone: validPhone }) });
      const checkout = await response.json();
      if (!response.ok) throw new Error(checkout.error || "Checkout failed");
      // Cashfree's hosted checkout takes over the page, then returns to /checkout/complete, which asks the server
      // to confirm the payment with Cashfree. Nothing here marks the order paid.
      const result = await window.Cashfree({ mode: checkout.mode === "production" ? "production" : "sandbox" }).checkout({ paymentSessionId: checkout.paymentSessionId, redirectTarget: "_self" });
      if (result?.error) throw new Error(result.error.message || "Payment could not be started");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
      setLoading(false);
    }
  }

  return <div className={styles.page}>
    {paymentsEnabled && <Script src="https://sdk.cashfree.com/js/v3/cashfree.js" strategy="afterInteractive" />}
    <div className={styles.top}>
      <Link href={beat.href} className={styles.back}><ChevronLeft size={16} aria-hidden="true" />{beat.title}</Link>
      {sandbox && <span className={styles.sandbox} role="status">Sandbox · test payments only, no real money moves</span>}
    </div>

    <ol className={styles.steps} aria-label="Checkout progress">
      {STEPS.map((entry, index) => {
        const state = index < stepIndex ? "done" : index === stepIndex ? "current" : "todo";
        const content = <><span className={styles.stepDot}>{state === "done" ? <Check size={12} strokeWidth={3} aria-hidden="true" /> : index + 1}</span><span className={styles.stepLabel}>{entry.label}</span></>;
        return <li key={entry.id} className={styles.step} data-state={state} aria-current={state === "current" ? "step" : undefined}>
          {state === "done" && !loading ? <button type="button" className={styles.stepButton} onClick={() => setStep(entry.id)} aria-label={`${entry.label}, done. Go back to this step`}>{content}</button> : content}
        </li>;
      })}
    </ol>

    <div className={styles.layout}>
      <Summary beat={beat} plan={selectedPlan} />
      <main className={styles.main}>
        <h1 ref={headingRef} tabIndex={-1} className={styles.title}>{STEPS[stepIndex].title}</h1>
        {!paymentsEnabled && <div className={styles.notice} role="status"><p className={styles.noticeTitle}>Payments aren&apos;t available right now</p><p>You can still compare licences and read the terms. <Link href="/contact">Contact us</Link> if you need help with a purchase.</p></div>}
        {error && <div className={styles.alert} role="alert">{error}</div>}

        <div key={step} className={styles.stepBody}>
          {step === "license" && <>
            <p className={styles.lead}>You&apos;ll see the full licence agreement before you pay.</p>
            <fieldset className={styles.plans}>
              <legend className="sr-only">Licence options</legend>
              {beat.licensePlans.map((plan) => {
                const selected = selectedPlan?.id === plan.id;
                return <label key={plan.id} className={styles.plan} data-selected={selected ? "" : undefined}>
                  <input type="radio" name="licence" value={plan.id} checked={selected} onChange={() => choose(plan)} className={styles.radioInput} />
                  <span className={styles.radio} aria-hidden="true" />
                  <span className={styles.planBody}>
                    <span className={styles.planHead}><span className={styles.planName}>{pack ? "Sound pack licence" : licenceShortName(plan.type)}</span><span className={styles.planPrice}>{formatPrice(plan.price)}</span></span>
                    <span className={styles.planMeta}>{[licenceFiles(plan).join(" · "), termLabel(plan.termMonths), territoryLabel(plan.territory)].join("  ·  ")}</span>
                    {selected && <ul className={styles.highlights}>{licenceHighlights(plan).map((line) => <li key={line}><Check size={14} strokeWidth={2.5} aria-hidden="true" />{line}</li>)}</ul>}
                    {plan.isExclusive && <span className={styles.exclusive}>After your purchase no one else can license this beat. Licences sold before yours stay valid.</span>}
                  </span>
                </label>;
              })}
            </fieldset>
            <div className={styles.actions}>
              <button type="button" className={`soundfuel-button ${styles.primary}`} onClick={prepareAgreement} disabled={!selectedPlan || preparing}>
                {preparing ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" />Preparing your agreement…</> : <>Continue to agreement<ArrowRight size={18} aria-hidden="true" /></>}
              </button>
            </div>
          </>}

          {step === "agreement" && selectedPlan && <>
            <p className={styles.lead}>Here&apos;s what your {licenceName(selectedPlan.type).toLowerCase()} lets you do. The agreement below is the legal version.</p>
            <dl className={styles.rights}>{rightsSummary(selectedPlan).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            {quote && <section className={styles.doc} aria-labelledby="agreement-title">
              <div className={styles.docBar}>
                <h2 id="agreement-title" className={styles.docTitle}><FileText size={16} aria-hidden="true" />Licence agreement</h2>
                <a className={styles.docDownload} download={`soundfuel-${quote.orderId}-agreement.txt`} href={`data:text/plain;charset=utf-8,${encodeURIComponent(quote.content)}`}><Download size={15} aria-hidden="true" />Download</a>
              </div>
              <pre className={styles.docBody} tabIndex={0} aria-label="Full licence agreement text">{quote.content}</pre>
            </section>}
            {quote && <details className={styles.details}><summary>Agreement details</summary><p>This quote is held until {new Date(quote.expiresAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}. Agreement fingerprint: <span className={styles.hash}>{quote.hash}</span></p></details>}
            {paymentsEnabled && quote && <label className={styles.accept} data-checked={agreed ? "" : undefined}>
              <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
              <span><span className={styles.acceptTitle}>I accept this licence agreement</span><span className={styles.acceptNote}>We keep your acceptance, IP address, the agreement version and the payment record as proof of your licence.</span></span>
            </label>}
            <p className={styles.links}>Also see our <Link href="/legal/terms" target="_blank">Terms</Link>, <Link href="/legal/refunds" target="_blank">Refunds</Link> and <Link href="/legal/delivery" target="_blank">Delivery</Link> policies.</p>
            <div className={styles.actions}>
              <button type="button" className={`soundfuel-button ${styles.primary}`} onClick={() => paymentsEnabled && agreed && setStep("payment")} disabled={!paymentsEnabled || !agreed || !quote}>{paymentsEnabled ? <>Continue to payment<ArrowRight size={18} aria-hidden="true" /></> : "Payments unavailable"}</button>
              <button type="button" className={styles.secondary} onClick={() => setStep("license")}>Change licence</button>
            </div>
          </>}

          {step === "payment" && selectedPlan && <>
            <p className={styles.lead}>You&apos;ll finish on Cashfree&apos;s secure page, then come straight back here.</p>
            <div className={styles.field}>
              <label htmlFor="checkout-mobile" className={styles.label}>Mobile number</label>
              <p id="checkout-mobile-help" className={styles.help}>Required by Cashfree to process your payment. Saved for future checkouts.</p>
              <div className={styles.phone} data-invalid={phoneTouched && !validPhone ? "" : undefined}>
                <span className={styles.prefix} aria-hidden="true">+91</span>
                <input id="checkout-mobile" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" value={phone} maxLength={16}
                  onChange={(event) => setPhone(event.target.value)} onBlur={() => { setPhoneTouched(true); if (validPhone) setPhone(formatIndianMobile(validPhone)); }}
                  aria-describedby={`checkout-mobile-help${phoneTouched && !validPhone ? " checkout-mobile-error" : ""}`} aria-invalid={phoneTouched && !validPhone ? true : undefined} required />
              </div>
              {phoneTouched && !validPhone && <p id="checkout-mobile-error" className={styles.fieldError}>Enter a 10-digit Indian mobile number, for example 98765 43210.</p>}
            </div>
            <div className={styles.methods} aria-label="Payment methods on Cashfree">
              <span><Smartphone size={16} aria-hidden="true" />UPI</span><span><CreditCard size={16} aria-hidden="true" />Cards</span><span><Landmark size={16} aria-hidden="true" />Net banking</span>
            </div>
            <div className={styles.actions}>
              <button type="button" className={`soundfuel-button ${styles.primary} ${styles.pay}`} onClick={beginPayment} disabled={loading} aria-busy={loading}>
                {loading ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" />Opening secure payment…</> : <><Lock size={17} aria-hidden="true" />Pay {formatPrice(selectedPlan.price)}</>}
              </button>
              <button type="button" className={styles.secondary} onClick={() => setStep("agreement")} disabled={loading}>Back to agreement</button>
            </div>
            <p className={styles.fine}>Soundfuel never sees or stores your card, UPI or bank details. Your files unlock in your library as soon as Cashfree confirms the payment.</p>
          </>}
        </div>
      </main>
    </div>
  </div>;
}

function Summary({ beat, plan }: { beat: Beat; plan: Plan | null }) {
  return <aside className={styles.summary} aria-label="Order summary">
    <div className={styles.item}>
      <div className={styles.cover}>{beat.coverArt && <img src={beat.coverArt} alt="" />}</div>
      <div className="min-w-0"><p className={styles.itemTitle}>{beat.title}</p><p className={styles.itemMeta}>{beat.producer.displayName} · {beat.kind === "SOUND_PACK" ? "Sound pack" : "Beat"}</p></div>
    </div>
    <dl className={styles.lines}>
      <div><dt>{plan ? licenceName(plan.type) : "Licence"}</dt><dd>{plan ? formatPrice(plan.price) : "Not chosen"}</dd></div>
      <div><dt>Fees</dt><dd>None</dd></div>
      <div className={styles.total}><dt>Total</dt><dd>{plan ? formatPrice(plan.price) : "—"}</dd></div>
    </dl>
    <p className={styles.assurance}><ShieldCheck size={16} aria-hidden="true" />Paid securely through Cashfree. Files unlock in your library right after.</p>
    <p className={styles.helpLine}>Questions? <Link href="/contact">Contact Soundfuel</Link></p>
  </aside>;
}

function Gate({ title, text, action, back }: { title: string; text: string; action: React.ReactNode; back: string }) {
  return <div className={styles.gate}>
    <h1 className={styles.gateTitle}>{title}</h1>
    <p className={styles.gateText}>{text}</p>
    <div className={styles.gateActions}>{action}<Link href={back} className={styles.secondary}>Back to listing</Link></div>
  </div>;
}
