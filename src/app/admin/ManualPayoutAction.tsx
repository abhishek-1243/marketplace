"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export default function ManualPayoutAction({ orderId, amount, status, recovery }: { orderId: string; amount: number; status: string; recovery: number }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  return <details className="mt-3"><summary className="cursor-pointer text-xs underline">Manual payout controls</summary>
    <form className="mt-3 grid gap-2 text-xs" onSubmit={async e => {
      e.preventDefault(); setBusy(true); setMessage("");
      const f = new FormData(e.currentTarget);
      try {
        const r = await fetch(`/api/admin/orders/${orderId}/payout`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: f.get("action"), reference: f.get("reference") || undefined, note: f.get("note"), withheldPaise: Math.round(Number(f.get("withheld")) * 100), paidPaise: Math.round(Number(f.get("paid")) * 100) }) });
        const result = await r.json(); if (!r.ok) throw new Error(result.error); router.refresh(); setMessage("Recorded. This does not send money.");
      } catch (e) { setMessage(e instanceof Error ? e.message : "Could not save"); } finally { setBusy(false); }
    }}>
      <p>Gross proceeds ₹{amount.toFixed(2)}. Recovery due ₹{(recovery / 100).toFixed(2)}. Status {status}. Reserve before transferring. Mark failed only after the bank confirms failure; never retry an uncertain transfer.</p>
      <select name="action" className="soundfuel-input"><option value="start">Reserve / start transfer</option><option value="paid">Record completed transfer</option><option value="failed">Bank confirmed transfer failed</option><option value="hold">Hold</option><option value="release">Release hold</option><option value="recover">Record refund recovery received</option><option value="chargeback">Record final FULL buyer chargeback (already completed)</option></select>
      <p>A chargeback action records a final full reversal confirmed in Cashfree/bank records, not a newly opened dispute. Enter the FULL buyer payment and dispute reference; it revokes access without sending another refund. Partial or contested reversals need separate reconciliation with support/CA.</p>
      <label>Tax withheld (₹, when starting)<input name="withheld" type="number" min="0" step="0.01" defaultValue="0" className="soundfuel-input w-full" /></label>
      <label>Actual bank payment / recovery (₹)<input name="paid" type="number" min="0" step="0.01" defaultValue={amount} className="soundfuel-input w-full" /></label>
      <input name="reference" placeholder="Unique bank/UPI transaction reference" maxLength={100} className="soundfuel-input" aria-label="Transaction reference" />
      <textarea name="note" placeholder="Reconciliation note / tax basis" required minLength={5} maxLength={600} className="soundfuel-input" aria-label="Reconciliation note" />
      <button className="soundfuel-button" disabled={busy}>Record action</button>{message && <p role="status">{message}</p>}
    </form></details>;
}
