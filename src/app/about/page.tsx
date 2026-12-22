import type { Metadata } from "next";
import Link from "next/link";
import PolicyPage from "@/components/legal/PolicyPage";
import { operatorStatement } from "@/lib/legal-config";
import { pageMetadata } from "@/lib/seo";
import { STATIC_PAGES } from "@/lib/seo-pages";

export const metadata: Metadata = pageMetadata(STATIC_PAGES.about);

export default function AboutPage() {
  const operator = operatorStatement();
  return <PolicyPage title="About Soundfuel" updated="19 December 2026" eyebrow="Who we are">
    <section>
      <h2>What Soundfuel is</h2>
      <p>Soundfuel is an online marketplace for original beats and sound packs made by independent Indian producers. Artists, songwriters and creators listen to previews, compare licence options and buy a licence to use a beat in their own music.</p>
      <p>Every Work is made by a producer we have approved. Producers own their music; Soundfuel hosts it, presents the licence, takes payment on the producer&apos;s behalf and delivers the files.</p>
    </section>
    <section>
      <h2>What you can buy</h2>
      <p>Each beat is offered under licence tiers (for example Basic, Premium and Exclusive) with the files, term, territory and permitted uses shown on the listing and in the licence agreement before you pay. Purchases are digital: files and the licence agreement are delivered to your Library as soon as your payment is confirmed. See <Link href="/pricing">Pricing</Link> and the <Link href="/delivery-policy">delivery policy</Link>.</p>
    </section>
    <section>
      <h2>Payments</h2>
      <p>Payments are processed securely by our payment gateway partner, Cashfree Payments. When a payment succeeds, the producer&apos;s share is paid to them through Cashfree, and Soundfuel keeps a commission. Refunds follow our <Link href="/refund-policy">refund and cancellation policy</Link>.</p>
    </section>
    <section>
      <h2>Who runs Soundfuel</h2>
      <p>{operator ?? "Operator details are being finalised."} Contact details, including our address and phone number, are on the <Link href="/contact">contact page</Link>. Our <Link href="/terms">terms of service</Link> and all other <Link href="/legal">legal documents</Link> explain how the marketplace works in detail.</p>
    </section>
  </PolicyPage>;
}
