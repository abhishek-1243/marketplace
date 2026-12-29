"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function PayoutAccountForm({ userId, initialValue }: { userId: string; initialValue: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initialValue);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  return <form className="flex min-w-[270px] flex-wrap items-center gap-2" onSubmit={async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const response = await fetch(`/api/admin/users/${userId}/payout-account`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reference: value, verified: true }) });
    const result = await response.json().catch(() => null);
    setBusy(false);
    if (response.ok) router.refresh();
    else setMessage(result?.error || "Could not save verification");
  }}>
    <label className="w-full text-xs"><input type="checkbox" required /> I verified identity, PAN/tax status and the producer-owned bank/UPI account through our private process. The reference below identifies that record, not a full bank number or PAN.</label>
    <input value={value} onChange={(event) => setValue(event.target.value)} placeholder="Private KYC/bank verification record reference" minLength={5} maxLength={120} required className="soundfuel-input py-1.5" aria-label="Private verification record reference" />
    <button disabled={busy} aria-busy={busy} className="soundfuel-button !px-4 !text-xs">{busy ? "Saving…" : "Confirm verified"}</button>
    {message && <p className="w-full text-xs text-red-300" role="alert">{message}</p>}
  </form>;
}
