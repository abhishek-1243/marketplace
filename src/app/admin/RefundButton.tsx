"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RefundButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  return <span className="inline-flex flex-wrap items-center gap-2">
    <button type="button" disabled={busy} className="soundfuel-button-secondary !px-3 !py-1 !text-xs" onClick={async () => {
      const reason = window.prompt("Refund the full amount? Give a short reason (shown to Cashfree, 3–100 characters).");
      if (!reason) return;
      setBusy(true);
      setMessage("");
      const response = await fetch(`/api/admin/orders/${orderId}/refund`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason }) });
      const result = await response.json().catch(() => null);
      setBusy(false);
      if (response.ok) router.refresh();
      else setMessage(result?.error || "Refund failed");
    }}>{busy ? "Refunding…" : "Refund"}</button>
    {message && <span className="text-xs text-red-300" role="alert">{message}</span>}
  </span>;
}
