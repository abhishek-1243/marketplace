import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { LEGAL_DOCUMENTS, loadLegalDocument, markdownToHtml, stripDraftingNotes } from "./legal-documents";
import { resolvePlaceholder } from "./legal-config";

test("every published legal document exists and renders without drafting notes or raw placeholders", () => {
  for (const doc of LEGAL_DOCUMENTS) {
    assert.ok(existsSync(`legal-documents/${doc.file}`), `${doc.file} exists`);
    const rendered = loadLegalDocument(doc.slug)!;
    assert.ok(rendered.html.length > 500, `${doc.slug} has content`);
    assert.doesNotMatch(rendered.html, /\[\[|\]\]/, `${doc.slug} has no unresolved placeholder syntax`);
    assert.doesNotMatch(rendered.html, /Counsel:|\[Product:|DRAFT for review|Notes for review|src\/lib/, `${doc.slug} hides notes for reviewers`);
    assert.doesNotMatch(rendered.html, /<h1/, `${doc.slug} leaves the page title to the page`);
  }
});

test("legal documents render identically with LF, CRLF, CR-only or BOM line endings", () => {
  for (const doc of LEGAL_DOCUMENTS) {
    const lf = readFileSync(`legal-documents/${doc.file}`, "utf8").replace(/\r\n?/g, "\n");
    const render = (markdown: string) => markdownToHtml(stripDraftingNotes(markdown).replace(/^#\s+[^\n]*\n/, ""), doc.slug);
    const expected = render(lf);
    for (const variant of [lf.replace(/\n/g, "\r\n"), lf.replace(/\n/g, "\r"), `\uFEFF${lf.replace(/\n/g, "\r\n")}`]) {
      assert.equal(render(variant), expected, `${doc.slug} renders the same regardless of line endings`);
    }
    assert.doesNotMatch(expected, /\r|<ul><\/ul>|<ol><\/ol>|undefined/, `${doc.slug} has no stray carriage returns or empty lists`);
  }
});

test("the renderer always advances, even on malformed list lines", () => {
  for (const input of ["- item\r", "-\u2028x", "1. \r\r", "  continued without a list", "- a\n\u00a0\u00a0b", "* \n*", "|\n|"]) {
    assert.equal(typeof markdownToHtml(input), "string", JSON.stringify(input));
  }
  assert.match(markdownToHtml("- one\r\n- two\r\n"), /<ul><li>one<\/li><li>two<\/li><\/ul>/);
});

test("existing policy URLs and the footer point at the published documents", () => {
  for (const [route, slug] of [["terms", "terms"], ["privacy", "privacy"], ["refund-policy", "refunds"], ["delivery-policy", "delivery"], ["copyright", "copyright"]]) {
    assert.match(readFileSync(`src/app/${route}/page.tsx`, "utf8"), new RegExp(`<LegalDocumentView slug="${slug}" />`));
  }
  const footer = readFileSync("src/components/layout/Footer.tsx", "utf8");
  assert.ok(footer.includes('"/legal"') && footer.includes('"/legal/grievances"'));
  assert.match(readFileSync("src/components/legal/LegalDocumentView.tsx", "utf8"), /Draft under legal review/);
});

test("placeholders resolve to configured values, suggested defaults, or stay unconfirmed", () => {
  assert.equal(resolvePlaceholder("PAYMENT PROVIDER, e.g. Cashfree Payments", { "PAYMENT PROVIDER": "Cashfree Payments" }), "Cashfree Payments");
  assert.equal(resolvePlaceholder("NOTICE DAYS, e.g. 15", {}), "15");
  assert.equal(resolvePlaceholder("REVIEW WINDOW DAYS, default 14", {}), "14");
  assert.equal(resolvePlaceholder("COMPANY LEGAL NAME", {}), null);
  assert.match(markdownToHtml("Operated by [[COMPANY LEGAL NAME]]."), /class="legal-tbc"[^>]*>to be confirmed</);
});

test("the Markdown renderer escapes HTML and handles tables, lists and cross-references", () => {
  const html = markdownToHtml("## Title\n\n<script>alert(1)</script>\n\n| A | B |\n| --- | --- |\n| 1 | **2** |\n\n- one\n  - nested\n- two\n\nSee the Refund and Cancellation Policy.", "terms");
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /<h2 id="title">Title<\/h2>/);
  assert.match(html, /<th>A<\/th>/);
  assert.match(html, /<td><strong>2<\/strong><\/td>/);
  assert.match(html, /<li>one<ul><li>nested<\/li><\/ul><\/li><li>two<\/li>/);
  assert.match(html, /<a href="\/legal\/refunds">Refund and Cancellation Policy<\/a>/);
  assert.doesNotMatch(stripDraftingNotes("# T\n\n> draft note\n\nBody *[Counsel: check.]* text"), /draft note|Counsel/);
});
