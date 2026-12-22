import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ReviewNotice } from "@/components/legal/LegalDocumentView";
import { LEGAL_DOCUMENTS, legalHref } from "@/lib/legal-documents";
import { pageMetadata } from "@/lib/seo";
import { STATIC_PAGES } from "@/lib/seo-pages";
import { legalDocumentsPublished, legalVersionLabel } from "@/lib/legal-config";

export const metadata: Metadata = pageMetadata(STATIC_PAGES.legal);

const groups = [
  { title: "For everyone", slugs: ["terms", "acceptable-use", "privacy", "cookies", "copyright", "grievances", "preview-licence"] },
  { title: "Buying licences", slugs: ["beat-licence", "sound-pack-licence", "refunds", "delivery"] },
  { title: "Selling on Soundfuel", slugs: ["producer-agreement", "fees-and-payouts", "ai-and-samples"] },
];

export default function LegalIndexPage() {
  const docs = new Map(LEGAL_DOCUMENTS.map((doc) => [doc.slug, doc]));
  return (
    <div className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
      <h1 className="page-title">Legal documents</h1>
      <p className="page-description">The terms, licences and policies that govern Soundfuel. {legalVersionLabel()}.</p>
      {!legalDocumentsPublished() && <div className="mt-8"><ReviewNotice /></div>}
      {groups.map((group) => (
        <section key={group.title} className="mt-12" aria-labelledby={`legal-${group.title}`}>
          <h2 id={`legal-${group.title}`} className="section-title">{group.title}</h2>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {group.slugs.map((slug) => {
              const doc = docs.get(slug)!;
              return (
                <li key={slug}>
                  <Link href={legalHref(slug)} className="legal-index-link">
                    <span><strong>{doc.title}</strong><span>{doc.summary}</span></span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
