import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { legalReadingMinutes, legalSections } from "./legal-reader";
import { LEGAL_DOCUMENTS, loadLegalDocument } from "./legal-documents";

test("legal navigation uses existing safe heading anchors and readable labels", () => {
  assert.deepEqual(legalSections('<h2 id="1-rights">1. Rights &amp; <strong>choices</strong></h2><h3 id="sub">Subsection</h3><h2 id="1-rights">Duplicate</h2><h2 id="2-data">2. Your data</h2>'), [{ id: "1-rights", title: "Rights & choices" }, { id: "2-data", title: "Your data" }]);
  assert.deepEqual(legalSections('<h2 id="unsafe&quot;onclick">Unsafe</h2>'), []);
});

test("each legal document has a working section outline without changing its content", () => {
  for (const doc of LEGAL_DOCUMENTS) {
    const html = loadLegalDocument(doc.slug)!.html;
    const sections = legalSections(html);
    assert.ok(sections.length > 0, doc.slug);
    for (const section of sections) assert.ok(html.includes('id="' + section.id + '"'), doc.slug);
    assert.ok(legalReadingMinutes(html) >= 1);
  }
  assert.equal(legalReadingMinutes(""), 1);
  assert.equal(legalReadingMinutes("word ".repeat(221)), 2);
});

test("account form styling supports keyboard focus, reduced motion and mobile layouts", () => {
  const css = readFileSync("src/components/account/account-flow.module.css", "utf8");
  assert.ok(css.includes("prefers-reduced-motion"));
  assert.ok(css.includes("prefers-contrast"));
  assert.ok(css.includes(":focus"));
  assert.ok(css.includes("max-width: 760px"));
  const seller = readFileSync("src/app/seller-setup/AcceptanceForm.tsx", "utf8");
  assert.ok(seller.includes('type="checkbox" name="accepted" required'));
  assert.ok(seller.includes('aria-busy={busy}'));
  assert.ok(seller.includes('role={saved ? "status" : "alert"}'));
  const review = readFileSync("src/app/interaction-review/page.tsx", "utf8");
  assert.ok(review.includes('process.env.NODE_ENV !== "development"'));
  assert.ok(review.includes('process.env.SOUNDFUEL_DESIGN_REVIEW !== "true"'));
});
