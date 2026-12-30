"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, CircleAlert, Clock, Download, FileText, Loader2, ReceiptText, RotateCcw } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import styles from "./complete.module.css";

type State = "checking" | "paid" | "pending" | "failed" | "cancelled" | "refunded" | "missing";
export type OrderSummary = { title: string; producer: string; coverArt: string | null; amount: number; licence: string; listingHref: string; checkoutHref: string };
const POLL_MS = 3000;
const MAX_POLLS = 40;

export default function CompleteClient({ orderId, summary }: { orderId: string; summary: OrderSummary | null }) {
  const [state, setState] = useState<State>(orderId ? "checking" : "missing");
  const [stalled, setStalled] = useState(false);

  useEffect(() => {
    if (!orderId) return;
    let stopped = false;
    let polls = 0;
    const check = async () => {
      polls++;
      const response = await fetch("/api/payments/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId }) }).catch(() => null);
      const result = await response?.json().catch(() => null) as { status?: string; attempt?: string } | null;
      if (stopped) return;
      if (response?.status === 404 || response?.status === 400) return setState("missing");
      if (result?.status === "PAID") return setState("paid");
      if (result?.status === "CANCELLED") return setState("cancelled");
      if (result?.status === "REFUNDED") return setState("refunded");
      if (result?.attempt === "FAILED" || result?.attempt === "NONE") return setState("failed");
      setState("pending");
      if (polls < MAX_POLLS) setTimeout(check, POLL_MS);
      else setStalled(true);
    };
    void check();
    return () => { stopped = true; };
  }, [orderId]);

  const back = summary?.listingHref ?? "/beats";
  const view = {
    checking: { tone: "progress", icon: <Loader2 className="animate-spin" />, title: "Confirming your payment", text: "This usually takes a few seconds. Please keep this page open." },
    paid: { tone: "success", icon: <Check strokeWidth={3} />, title: "You're licensed", text: "Your files and licence agreement are ready in your library, whenever you need them." },
    pending: { tone: "progress", icon: stalled ? <Clock /> : <Loader2 className="animate-spin" />, title: stalled ? "Still waiting for your bank" : "Waiting for Cashfree to confirm", text: stalled ? "Some UPI and net-banking payments take longer. You can safely leave: your licence appears in your library as soon as the payment is confirmed." : "Some payments take a minute or two. You can leave this page: your licence appears in your library as soon as Cashfree confirms the payment." },
    failed: { tone: "error", icon: <CircleAlert />, title: "Payment didn't go through", text: "No licence was issued. If money left your account, it is returned automatically, usually within 5–7 business days." },
    cancelled: { tone: "neutral", icon: <RotateCcw />, title: "This order closed before payment finished", text: "For example, the exclusive was sold to someone else or you started a newer checkout. If you paid for this order, the full amount is refunded to your original payment method." },
    refunded: { tone: "neutral", icon: <RotateCcw />, title: "This order was refunded", text: "The full amount has gone back to your original payment method, and the licence is no longer active." },
    missing: { tone: "neutral", icon: <CircleAlert />, title: "We couldn't find that order", text: "If you were charged, your licence appears in your library once Cashfree confirms the payment." },
  }[state];

  return <div className={styles.page}>
    <section className={styles.card} data-tone={view.tone} role="status" aria-live="polite">
      <span className={styles.icon} aria-hidden="true">{view.icon}</span>
      <h1 className={styles.title}>{view.title}</h1>
      <p className={styles.text}>{view.text}</p>

      {summary && state !== "missing" && <div className={styles.order}>
        <div className={styles.cover}>{summary.coverArt && <img src={summary.coverArt} alt="" />}</div>
        <div className={styles.orderText}><p className={styles.orderTitle}>{summary.title}</p><p className={styles.orderMeta}>{summary.licence} · {summary.producer}</p></div>
        <p className={styles.amount}>{formatPrice(summary.amount)}</p>
      </div>}
      {orderId && (state === "paid" || state === "pending") && <p className={styles.reference}>Licence ID <span>{orderId}</span></p>}

      <div className={styles.actions}>
        {state === "paid" && <>
          <Link href="/library" className={`soundfuel-button ${styles.primary}`}><Download size={18} aria-hidden="true" />Download your files</Link>
          <div className={styles.links}>
            <a href={`/api/orders/${orderId}/agreement`}><FileText size={15} aria-hidden="true" />Licence agreement</a>
            <a href={`/api/orders/${orderId}/receipt`}><ReceiptText size={15} aria-hidden="true" />Receipt</a>
          </div>
        </>}
        {(state === "pending" || state === "checking") && <>
          <Link href="/library" className={`soundfuel-button ${styles.primary}`}>Go to your library</Link>
          <Link href="/contact" className={styles.secondary}>Contact support</Link>
        </>}
        {state === "failed" && <>
          {summary && <Link href={summary.checkoutHref} className={`soundfuel-button ${styles.primary}`}>Try again</Link>}
          <Link href={back} className={styles.secondary}>Back to {summary ? summary.title : "beats"}</Link>
        </>}
        {(state === "cancelled" || state === "refunded") && <>
          <Link href={back} className={`soundfuel-button ${styles.primary}`}>Back to {summary ? summary.title : "beats"}</Link>
          <Link href="/contact" className={styles.secondary}>Contact support</Link>
        </>}
        {state === "missing" && <>
          <Link href="/library" className={`soundfuel-button ${styles.primary}`}>Go to your library</Link>
          <Link href="/contact" className={styles.secondary}>Contact support</Link>
        </>}
      </div>
    </section>
    {state !== "paid" && <p className={styles.footnote}>Need help? Quote your licence ID when you <Link href="/contact">contact Soundfuel</Link>.</p>}
  </div>;
}
