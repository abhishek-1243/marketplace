import Link from "next/link";
import { notFound } from "next/navigation";
import { loadLegalDocument } from "@/lib/legal-documents";
import { LEGAL_DRAFT_VERSION } from "@/lib/legal-config";

export function ReviewNotice() {
  return (
    <div className="legal-notice" role="note">
      <strong>Draft under legal review.</strong> These documents describe how Soundfuel will work and are being reviewed by
      our lawyers. They are not yet in force, and purchases and payouts are not open. Details marked
      &ldquo;to be confirmed&rdquo; will be completed before launch.
    </div>
  );
}

export default function LegalDocumentView({ slug }: { slug: string }) {
  const doc = loadLegalDocument(slug);
  if (!doc) notFound();
  return (
    <article className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
      <nav aria-label="Breadcrumb" className="text-sm text-secondary">
        <Link href="/legal" className="landing-text-link">Legal documents</Link>
      </nav>
      <h1 className="page-title mt-2">{doc.title}</h1>
      <p className="mt-3 text-sm text-muted">{LEGAL_DRAFT_VERSION} · Applies to: {doc.audience}</p>
      <div className="mt-8"><ReviewNotice /></div>
      <div className="legal-content mt-10 border-t border-line pt-9" dangerouslySetInnerHTML={{ __html: doc.html }} />
    </article>
  );
}
