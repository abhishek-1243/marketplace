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
    const response = await fetch(`/api/admin/users/${userId}/payout-account`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ vendorId: value }) });
    const result = await response.json().catch(() => null);
    setBusy(false);
    if (response.ok) router.refresh();
    else setMessage(result?.error || "Could not save the vendor");
  }}>
    <input value={value} onChange={(event) => setValue(event.target.value)} placeholder="Easy Split vendor ID" pattern="[A-Za-z0-9_]{3,50}" required className="soundfuel-input py-1.5" aria-label="Cashfree Easy Split vendor ID" />
    <button disabled={busy} aria-busy={busy} className="soundfuel-button !px-4 !text-xs">{busy ? "Checking…" : "Save"}</button>
    {message && <p className="w-full text-xs text-red-300" role="alert">{message}</p>}
  </form>;
}
