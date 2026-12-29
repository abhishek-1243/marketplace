"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { COMMERCE_TERMS_VERSION, PAYOUT_SCHEDULE } from "@/lib/commerce-policy";
export default function AcceptanceForm({ producer, address, email, phone, listings }: { producer: boolean; address: string; email: string; phone: string; listings: { id: string; title: string; text: string }[] }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return <form className="surface mt-6 space-y-5 rounded-xl p-5" onSubmit={async event => {
    event.preventDefault(); setBusy(true); setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/legal-acceptance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accepted: form.get("accepted") === "on", version: COMMERCE_TERMS_VERSION, ...(producer ? { businessAddress: form.get("address"), sellerEmail: form.get("email"), sellerPhone: form.get("phone"), disclosures: listings.filter(l => String(form.get(l.id) || "").trim()).map(l => ({ id: l.id, text: form.get(l.id) })) } : {}) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setMessage(producer ? "Saved. Support must verify your payout details before purchases open for your listings." : "Terms accepted. You can return to the listing and check out.");
      router.refresh();
    } catch (e) { setMessage(e instanceof Error ? e.message : "Could not save"); } finally { setBusy(false); }
  }}>
    {producer && <>
      <p className="text-sm text-secondary">These seller details appear publicly before purchase. Use accurate business contact details, not bank details or PAN. Soundfuel retains 15% (rounded to the nearest rupee); the remaining proceeds are paid manually, less applicable deductions. {PAYOUT_SCHEDULE}.</p>
      <label className="block">Public business address<textarea name="address" defaultValue={address} required minLength={12} maxLength={600} className="soundfuel-input mt-2 w-full" /></label>
      <label className="block">Public customer-care email<input type="email" name="email" defaultValue={email} required className="soundfuel-input mt-2 w-full" /></label>
      <label className="block">Public customer-care phone<input name="phone" defaultValue={phone} required minLength={8} maxLength={30} className="soundfuel-input mt-2 w-full" /></label>
      <p className="text-sm text-secondary">Arrange private identity, PAN/tax and payout verification with support. Never put PAN, full bank numbers or identity documents in these public fields. Updating this form requires renewed payout verification.</p>
      {listings.map(l => <label key={l.id} className="block text-sm">Prior off-platform licences for {l.title} (required for Exclusive; write &quot;None&quot; only if true). Describe prior licence dates, terms, territory, duration and scope without private buyer contact information.<textarea name={l.id} defaultValue={l.text} maxLength={5000} className="soundfuel-input mt-2 w-full" /></label>)}
    </>}
    <p className="text-sm">Read <Link href="/legal/terms" className="underline" target="_blank">Terms</Link> and <Link href="/legal/privacy" className="underline" target="_blank">Privacy</Link>{producer && <>, <Link href="/legal/producer-agreement" className="underline" target="_blank">Producer Agreement</Link>, <Link href="/legal/fees-and-payouts" className="underline" target="_blank">Fees and Payouts</Link> and <Link href="/legal/ai-and-samples" className="underline" target="_blank">AI and Samples</Link></>}. Bundle {COMMERCE_TERMS_VERSION}.</p>
    <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="accepted" required className="mt-1" /><span>I am at least 18 and accept these documents{producer ? ", authorise Soundfuel to issue licences and collect payments as my agent, and confirm that my seller details and disclosures are accurate" : ""}.</span></label>
    <button className="soundfuel-button" disabled={busy}>{busy ? "Saving…" : "Accept and save"}</button>
    {message && <p role="status" className="text-sm">{message}</p>}
  </form>;
}
