"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import Script from "next/script";
import { Check, FileText, CreditCard, Download, Shield, Loader2 } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { currentPath, useSignIn } from "@/store/sign-in";

declare global {
  interface Window {
    Cashfree?: (options: { mode: "sandbox" | "production" }) => { checkout: (options: { paymentSessionId: string; redirectTarget: "_self" }) => Promise<{ error?: { message?: string } }> };
  }
}

type Step = "license" | "agreement" | "payment" | "success";

export default function CheckoutClient({ beat, paymentsEnabled, sandbox = false, savedPhone = "" }: { beat: any; paymentsEnabled: boolean; sandbox?: boolean; savedPhone?: string }) {
  const { data: session } = useSession();
  const showSignIn = useSignIn((state) => state.show);
  const [step, setStep] = useState<Step>("license");
  const [selectedPlan, setSelectedPlan] = useState<any>(null);
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [phone, setPhone] = useState(savedPhone);
  const [quote, setQuote] = useState<{ orderId: string; content: string; hash: string; expiresAt: string } | null>(null);
  const prepareAgreement = async () => {
    setBusyPreparing(true); setAgreed(false); setError("");
    try {
      const response = await fetch("/api/checkout/prepare", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ listingId: beat.id, licensePlanId: selectedPlan.id, kind: beat.kind }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not prepare agreement");
      setQuote(result); setStep("agreement");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not prepare agreement"); } finally { setBusyPreparing(false); }
  };
  const [busyPreparing, setBusyPreparing] = useState(false);

  if (paymentsEnabled && !session) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <h1 className="text-xl font-semibold tracking-tight mb-4">Sign in to license this beat</h1>
        <button type="button" className="soundfuel-button" aria-haspopup="dialog" onClick={() => showSignIn(currentPath())}>Sign in</button>
      </div>
    );
  }
  if (paymentsEnabled && session && !session.user.onboardingComplete) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <h1 className="text-xl font-semibold tracking-tight mb-4">Complete your Soundfuel profile first</h1>
        <Link href="/onboarding" className="soundfuel-button">Continue setup</Link>
      </div>
    );
  }

  const beginPayment = async () => {
    if (!paymentsEnabled || !selectedPlan || !quote || !agreed) return;
    if (!window.Cashfree) {
      setError("The secure payment page is still loading. Please try again in a moment.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: quote!.orderId, agreementHash: quote!.hash, acceptedAgreement: true, phone }),
      });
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
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      {paymentsEnabled && <Script src="https://sdk.cashfree.com/js/v3/cashfree.js" strategy="afterInteractive" />}
      {sandbox && <p className="mb-6 rounded-lg border border-accent-400/40 bg-accent-400/10 p-3 text-xs text-accent-300" role="status">Cashfree sandbox: test payments only. No real money moves.</p>}
      {!paymentsEnabled && <div className="surface rounded-xl p-5 mb-6" role="status">
        <h1 className="text-xl font-semibold mb-2">Payments are not available right now</h1>
        <p className="text-sm text-secondary">You can still listen, compare prices and review the licence details. Contact us if you need help with a purchase.</p>
        <Link href="/contact" className="inline-block mt-3 text-sm text-accent-400 hover:text-accent-300">Contact Soundfuel</Link>
      </div>}
      {paymentsEnabled && <div className="flex items-center gap-3 mb-8">
        {(["license", "agreement", "payment", "success"] as Step[]).map((item, index) => (
          <div key={item} className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold ${
              step === item || ["license", "agreement", "payment", "success"].indexOf(step) > index
                ? "bg-accent-400 text-black"
                : "bg-foreground/[0.07] text-muted"
            }`}>
              {["license", "agreement", "payment", "success"].indexOf(step) > index ? <Check className="w-3.5 h-3.5" /> : index + 1}
            </div>
            {index < 3 && <div className="w-8 h-px bg-foreground/[0.08]" />}
          </div>
        ))}
      </div>}

      <div className="flex items-center gap-3 p-3 rounded-xl surface mb-6">
        <div className="w-14 h-14 rounded-lg overflow-hidden shrink-0 bg-raised">
          {beat.coverArt && <img src={beat.coverArt} alt="" className="w-full h-full object-cover" />}
        </div>
        <div>
          <h2 className="text-[14px] font-semibold">{beat.title}</h2>
          <p className="text-[12px] text-muted">{beat.producer.displayName}</p>
        </div>
      </div>

      <p className="mb-5 text-xs text-secondary">Seller/licensor: {beat.producer.legalName} · {beat.producer.businessAddress} · {beat.producer.sellerEmail} · {beat.producer.sellerPhone}</p>
      {error && <div className="mb-4 p-3 rounded-lg bg-red-500/10 text-red-300 text-sm">{error}</div>}

      {step === "license" && (
        <div>
          <h3 className="text-base font-semibold mb-3">Choose a licence</h3>
          <div className="space-y-2">
            {beat.licensePlans.map((plan: any) => (
              <button
                key={plan.id}
                onClick={() => { setSelectedPlan(plan); setQuote(null); setAgreed(false); }}
                className={`w-full p-4 rounded-xl text-left border transition-all ${
                  selectedPlan?.id === plan.id ? "bg-accent-400/[0.08] border-accent-400/40" : "surface hover:bg-foreground/[0.06]"
                }`}
              >
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[13px] font-semibold">{plan.type} licence</p>
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-muted">
                      {plan.includesMp3 && <span>MP3</span>}
                      {plan.includesWav && <span>WAV</span>}
                      {plan.includesStems && <span>Stems</span>}
                      <span>{plan.termMonths ? `${plan.termMonths / 12} years` : "Perpetual"}</span>
                      <span>{plan.territory}</span>
                    </div>
                  </div>
                  <span className="text-[15px] font-semibold">{formatPrice(plan.price)}</span>
                </div>
                {plan.isExclusive && (
                  <p className="mt-2 text-[11px] text-accent-400 flex items-center gap-1">
                    <Shield className="w-3 h-3" /> No new licences after purchase; prior licences survive
                  </p>
                )}
              </button>
            ))}
          </div>
          <button onClick={prepareAgreement} disabled={!selectedPlan || busyPreparing} className="soundfuel-button w-full mt-5 disabled:opacity-40">
            {busyPreparing ? "Preparing…" : "Review full agreement"}
          </button>
        </div>
      )}

      {step === "agreement" && (
        <div>
          <h3 className="text-base font-semibold mb-3 flex items-center gap-2"><FileText className="w-4 h-4 text-accent-400" /> Rights summary</h3>
          <div className="p-4 surface rounded-xl text-[13px] text-secondary leading-relaxed space-y-2">
            <p><strong className="text-foreground">Files:</strong> {[selectedPlan.includesMp3 && "MP3", selectedPlan.includesWav && "WAV", selectedPlan.includesStems && "Stems"].filter(Boolean).join(", ")}</p>
            <p><strong className="text-foreground">Territory:</strong> {selectedPlan.territory}</p>
            <p><strong className="text-foreground">Term:</strong> {selectedPlan.termMonths ? `${selectedPlan.termMonths / 12} years` : "Perpetual"}</p>
            <p><strong className="text-foreground">Master recordings:</strong> {selectedPlan.isExclusive ? "Unlimited" : selectedPlan.masterRecordingLimit}</p>
            <p><strong className="text-foreground">YouTube monetization:</strong> {selectedPlan.youtubeMonetization ? "Allowed" : "Not allowed"}</p>
            <p><strong className="text-foreground">Content ID:</strong> {selectedPlan.isExclusive || selectedPlan.contentIdAllowed ? "Allowed for the finished recording" : "Not allowed"}</p>
            <p><strong className="text-foreground">Producer publishing share:</strong> {selectedPlan.producerPublishingPct}%</p>
          </div>
          {quote && <section className="mt-5"><h3 className="font-semibold">Full licence agreement</h3><pre className="mt-3 max-h-[32rem] overflow-auto whitespace-pre-wrap rounded-xl border border-foreground/20 p-4 text-xs leading-relaxed" tabIndex={0}>{quote.content}</pre><a className="mt-3 inline-block text-sm underline" download={`soundfuel-${quote.orderId}-agreement.txt`} href={`data:text/plain;charset=utf-8,${encodeURIComponent(quote.content)}`}>Download agreement before payment</a><p className="mt-2 text-xs text-muted">Quote expires {new Date(quote.expiresAt).toLocaleString()}. Agreement fingerprint: <span className="break-all">{quote.hash}</span></p></section>}
          <p className="mt-4 text-xs"><Link href="/legal/terms" target="_blank" className="underline">Terms</Link> · <Link href="/legal/refunds" target="_blank" className="underline">Refunds</Link> · <Link href="/legal/delivery" target="_blank" className="underline">Delivery</Link> · <Link href="/seller-setup" className="underline">Accept current account terms</Link></p>
          {paymentsEnabled && quote && <label className="flex items-start gap-3 mt-4 cursor-pointer">
            <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} className="w-4 h-4 mt-0.5 accent-accent-400" />
            <span className="text-[13px] text-secondary">I have reviewed and accept this licence. My acceptance, IP address, agreement version and transaction record will be retained.</span>
          </label>}
          <button onClick={() => paymentsEnabled && agreed && setStep("payment")} disabled={!paymentsEnabled || !agreed || !quote} className="soundfuel-button w-full mt-5 disabled:opacity-40">
            {paymentsEnabled ? "Accept and continue" : "Payments unavailable"}
          </button>
          {!paymentsEnabled && <button onClick={() => setStep("license")} className="mt-4 w-full text-sm text-secondary hover:text-foreground">Back to licences</button>}
        </div>
      )}

      {step === "payment" && (
        <div>
          <h3 className="text-base font-semibold mb-3 flex items-center gap-2"><CreditCard className="w-4 h-4 text-accent-400" /> Secure payment</h3>
          <div className="p-4 surface rounded-xl mb-4">
            <div className="flex justify-between text-[13px]"><span className="text-muted">{selectedPlan.type} licence</span><span className="font-semibold">{formatPrice(selectedPlan.price)}</span></div>
          </div>
          <label className="mb-4 block text-[13px]"><span className="text-secondary">Mobile number for the payment receipt</span><input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" autoComplete="tel" placeholder="98765 43210" className="soundfuel-input mt-1.5 w-full" required /></label>
          <p className="text-xs text-muted mb-4">UPI, cards and net banking are handled securely by Cashfree Payments. Soundfuel never stores your payment credentials. Your files unlock once Cashfree confirms the payment to Soundfuel.</p>
          <button onClick={beginPayment} disabled={loading} className="soundfuel-button w-full disabled:opacity-50">
            {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Opening payment…</> : <>Pay {formatPrice(selectedPlan.price)}</>}
          </button>
        </div>
      )}

      {step === "success" && (
        <div className="text-center py-8">
          <div className="w-14 h-14 rounded-full bg-accent-400 flex items-center justify-center mx-auto mb-4"><Check className="w-7 h-7 text-black" /></div>
          <h3 className="text-xl font-semibold tracking-tight mb-1">Purchase complete</h3>
          <p className="text-muted text-[13px] mb-6">Your files and agreement are ready.</p>
          <Link href="/library" className="soundfuel-button"><Download className="w-4 h-4" /> Open library</Link>
        </div>
      )}
    </div>
  );
}
