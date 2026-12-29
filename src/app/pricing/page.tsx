import type { Metadata } from "next";
import Link from "next/link";
import PolicyPage from "@/components/legal/PolicyPage";
import { calculateCommission, formatPrice } from "@/lib/utils";
import { env } from "@/lib/env";
import { pageMetadata } from "@/lib/seo";
import { STATIC_PAGES } from "@/lib/seo-pages";

export const metadata: Metadata = pageMetadata(STATIC_PAGES.pricing);

// Reads the commission settings at request time so the page always matches checkout.
export const dynamic = "force-dynamic";

const percent = (bps: number) => `${(bps / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}%`;

export default function PricingPage() {
  const rateBps = Number(process.env.PLATFORM_COMMISSION_BPS || 1500);
  const example = calculateCommission(2999, rateBps);
  return <PolicyPage title="Pricing" updated="19 December 2026" eyebrow="Prices and fees">
    {env.COMMERCE_MODE !== "live" && <p role="status"><strong>Online purchases have not opened yet.</strong> This page explains how prices, fees and payouts work once they do; nothing can be bought or charged today.</p>}
    <section>
      <h2>For buyers</h2>
      <p>Each producer sets the price of every licence tier for their beats. Prices are shown in Indian Rupees (INR) on the listing and again at checkout, before you pay.</p>
      <ul>
        <li><strong>No buyer fee.</strong> The price at checkout is the total amount you pay, including any applicable taxes.</li>
        <li><strong>One-time payment.</strong> A licence is bought once; there are no subscriptions or recurring charges.</li>
        <li><strong>Licence tiers.</strong> Beats are usually offered as Basic, Premium and Exclusive licences. Each tier lists its files (MP3, WAV and/or stems), term, territory, usage limits and the producer&apos;s publishing share. Exclusive licences remove the beat from sale once bought.</li>
        <li><strong>Payment methods.</strong> UPI, debit and credit cards, net banking and other methods offered by our payment partner, Cashfree Payments, at checkout.</li>
        <li><strong>Sound packs.</strong> Sound packs use one royalty-free, zero-publishing-share licence. Availability is shown on each listing.</li>
      </ul>
      <p>Files are delivered online as soon as your payment is confirmed. See the <Link href="/delivery-policy">delivery policy</Link> and the <Link href="/refund-policy">refund and cancellation policy</Link>.</p>
    </section>
    <section>
      <h2>For producers</h2>
      <ul>
        <li><strong>Free to list.</strong> No listing or subscription fee.</li>
        <li><strong>Commission on sales:</strong> {percent(rateBps)} of the licence price, with no cap.</li>
        <li><strong>Example:</strong> on a {formatPrice(2999)} licence, the commission is {formatPrice(example.commission)} and the producer&apos;s share is {formatPrice(example.producerAmount)}.</li>
        <li><strong>Payouts:</strong> Cashfree settles to Soundfuel. We pay producer proceeds manually from the approved settlement account, on Fridays after the 14-day review window, subject to cleared funds, verification, deductions and holds.</li>
      </ul>
      <p>Full details are in the <Link href="/legal/fees-and-payouts">fees and payouts schedule</Link>.</p>
    </section>
    <section>
      <h2>Questions</h2>
      <p>See the <Link href="/contact">contact page</Link>.</p>
    </section>
  </PolicyPage>;
}
