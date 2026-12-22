import type { Metadata } from "next";
import Link from "next/link";
import PolicyPage from "@/components/legal/PolicyPage";
import { legalValues, operatorStatement } from "@/lib/legal-config";
import { pageMetadata } from "@/lib/seo";
import { STATIC_PAGES } from "@/lib/seo-pages";
export const metadata: Metadata = pageMetadata(STATIC_PAGES.contact);

export default function ContactPage() {
  const values = legalValues();
  const support = values["SUPPORT EMAIL"];
  const phone = values["CONTACT PHONE"];
  const hours = values.HOURS || "10:00–18:00";
  return <PolicyPage title="Contact Soundfuel" updated="19 December 2026" eyebrow="Help and support">
    <section>
      <h2>Customer support</h2>
      <dl className="contact-details">
        <div><dt>Email</dt><dd><a href={`mailto:${support}`}>{support}</a></dd></div>
        {phone && <div><dt>Phone</dt><dd><a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a> ({hours} IST, Monday to Friday, except public holidays)</dd></div>}
        {values["REGISTERED ADDRESS"] && <div><dt>Address</dt><dd>{values["REGISTERED ADDRESS"]}</dd></div>}
      </dl>
      <p>We reply to emails within 2 business days. For an existing purchase, include the licence ID shown in your Library, or the date and amount of the payment. Never send passwords, card details, UPI PINs or one-time codes.</p>
    </section>
    <section><h2>Payments and refunds</h2><p>If money was debited but your purchase did not appear, it usually appears in your Library within a few minutes once the payment is confirmed; failed payments are reversed automatically. For anything else, see our <Link href="/refund-policy">refund and cancellation policy</Link>, then email us.</p></section>
    <section><h2>Copyright</h2><p>To report infringement, follow our <Link href="/copyright">copyright policy</Link>.</p></section>
    <section><h2>Complaints</h2><p>If a problem is not resolved, see the <Link href="/legal/grievances">grievance redressal policy</Link> for how to raise a formal complaint with our grievance officer. All of our terms and policies are listed on the <Link href="/legal">legal documents</Link> page.</p></section>
    <section><h2>Who we are</h2><p>{operatorStatement() ?? "Soundfuel"} See <Link href="/about">About Soundfuel</Link>.</p></section>
  </PolicyPage>;
}
