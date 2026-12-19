"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Download, Loader2 } from "lucide-react";

type State = "checking" | "paid" | "pending" | "failed" | "cancelled" | "refunded" | "missing";
const POLL_MS = 3000;
const MAX_POLLS = 40;

export default function CompleteClient({ orderId }: { orderId: string }) {
  const [state, setState] = useState<State>(orderId ? "checking" : "missing");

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
    };
    void check();
    return () => { stopped = true; };
  }, [orderId]);

  return <div className="mx-auto max-w-lg px-4 py-20 text-center" role="status" aria-live="polite">
    {state === "checking" && <><Loader2 className="mx-auto h-8 w-8 animate-spin text-accent-400" /><h1 className="mt-4 text-xl font-semibold">Confirming your payment with Cashfree…</h1></>}
    {state === "paid" && <>
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent-400"><Check className="h-7 w-7 text-black" /></div>
      <h1 className="text-xl font-semibold tracking-tight">Purchase complete</h1>
      <p className="mt-1 mb-6 text-[13px] text-muted">Your files and agreement are ready.</p>
      <Link href="/library" className="soundfuel-button"><Download className="h-4 w-4" /> Open library</Link>
    </>}
    {state === "pending" && <>
      <Loader2 className="mx-auto h-8 w-8 animate-spin text-accent-400" />
      <h1 className="mt-4 text-xl font-semibold">Waiting for Cashfree to confirm</h1>
      <p className="mt-2 text-sm text-secondary">Some payments take a few minutes. You can leave this page: your licence appears in your library as soon as Cashfree confirms the payment.</p>
      <Link href="/library" className="mt-6 inline-block text-sm text-accent-300">Go to library</Link>
    </>}
    {state === "failed" && <>
      <h1 className="text-xl font-semibold">Payment not completed</h1>
      <p className="mt-2 text-sm text-secondary">The payment didn&apos;t go through. If your bank shows a debit, it is reversed automatically. You can safely try again.</p>
      <Link href="/beats" className="soundfuel-button mt-6">Back to beats</Link>
    </>}
    {state === "cancelled" && <>
      <h1 className="text-xl font-semibold">This order closed before your payment completed</h1>
      <p className="mt-2 text-sm text-secondary">For example, the exclusive was sold to another buyer or you started a newer checkout. If you paid for this order, the full amount is refunded to the original payment method.</p>
      <Link href="/beats" className="soundfuel-button mt-6">Back to beats</Link>
    </>}
    {state === "refunded" && <>
      <h1 className="text-xl font-semibold">This order was refunded</h1>
      <p className="mt-2 text-sm text-secondary">The full amount has been returned to the original payment method, and the licence is no longer active.</p>
      <Link href="/beats" className="soundfuel-button mt-6">Back to beats</Link>
    </>}
    {state === "missing" && <>
      <h1 className="text-xl font-semibold">We couldn&apos;t find that order</h1>
      <p className="mt-2 text-sm text-secondary">If you were charged, your licence appears in your library once Cashfree confirms the payment.</p>
      <Link href="/library" className="soundfuel-button mt-6">Go to library</Link>
    </>}
  </div>;
}
