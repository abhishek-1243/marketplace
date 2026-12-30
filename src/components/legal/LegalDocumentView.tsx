import Link from "next/link";
import { notFound } from "next/navigation";
import { loadLegalDocument } from "@/lib/legal-documents";
import { legalDocumentsPublished, legalVersionLabel } from "@/lib/legal-config";
import { ArrowLeft, ArrowRight, BookOpen, Clock3 } from "lucide-react";
import { legalReadingMinutes, legalSections } from "@/lib/legal-reader";
import LegalContents from "./LegalContents";
import styles from "./legal-reader.module.css";

export function ReviewNotice() {
  if (legalDocumentsPublished()) return null;
  return (
    <div className="legal-notice" role="note">
      <strong>Draft under legal review.</strong> These documents describe how Soundfuel works and are being reviewed by
      our lawyers. They are not yet in force. Details marked &ldquo;to be confirmed&rdquo; will be completed before launch.
    </div>
  );
}

export default function LegalDocumentView({ slug }: { slug: string }) {
  const doc = loadLegalDocument(slug);
  if (!doc) notFound();
  return (
    <div className={styles.page}>
      <div className={styles.topbar}>
        <nav aria-label="Breadcrumb"><Link href="/legal" className={styles.back}><ArrowLeft size={14} />Legal documents</Link></nav>
        <nav className={styles.tabs} aria-label="Core policies"><Link href="/legal/terms" aria-current={slug === "terms" ? "page" : undefined}>Terms</Link><Link href="/legal/privacy" aria-current={slug === "privacy" ? "page" : undefined}>Privacy</Link></nav>
      </div>
      <header className={styles.header}>
        <p className={styles.eyebrow}><BookOpen size={13} />The details that matter</p>
        <h1 className={styles.title}>{doc.title}</h1>
        <p className={styles.description}>{doc.summary}</p>
        <div className={styles.meta}><span className={styles.audience}>{doc.audience}</span><span><Clock3 size={12} />About {legalReadingMinutes(doc.html)} min read</span><span>{legalVersionLabel()}</span></div>
      </header>
      <div className={styles.layout}>
        <LegalContents sections={legalSections(doc.html)} />
        <article className={styles.article} aria-label={doc.title}>
          {!legalDocumentsPublished() && <div className={styles.notice}><ReviewNotice /></div>}
          <div className="legal-content" dangerouslySetInnerHTML={{ __html: doc.html }} />
          <footer className={styles.end}><Link href="/legal"><ArrowLeft size={13} />All legal documents</Link><Link href="/contact">Need a hand?<ArrowRight size={13} /></Link></footer>
        </article>
      </div>
    </div>
  );
}
