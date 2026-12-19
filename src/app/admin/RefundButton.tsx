"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Refund button, or, for a pending refund, a status check that re-reads it from Cashfree. */
export default function RefundButton({ orderId, pending = false }: { orderId: string; pending?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const run = async () => {
    const reason = pending ? null : window.prompt("Refund the full amount? Give a short reason (shown to Cashfree, 3–100 characters).");
    if (!pending && !reason) return;
    setBusy(true);
    setMessage(null);
    const response = await fetch(`/api/admin/orders/${orderId}/refund`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(pending ? { check: true } : { reason }) });
    const result = await response.json().catch(() => null) as { error?: string; refundStatus?: string } | null;
    setBusy(false);
    if (response.status === 202) setMessage({ text: result?.error || "Refund pending at Cashfree", error: false });
    else if (!response.ok) setMessage({ text: result?.error || "Refund failed", error: true });
    else if (pending && result?.refundStatus === "PENDING") setMessage({ text: "Still pending at Cashfree", error: false });
    if (response.ok) router.refresh();
  };
  return <span className="inline-flex flex-wrap items-center gap-2">
    <button type="button" disabled={busy} className="soundfuel-button-secondary !px-3 !py-1 !text-xs" onClick={run}>
      {busy ? (pending ? "Checking…" : "Refunding…") : pending ? "Check status" : "Refund"}
    </button>
    {message && <span className={`text-xs ${message.error ? "text-red-300" : "text-secondary"}`} role="status">{message.text}</span>}
  </span>;
}
