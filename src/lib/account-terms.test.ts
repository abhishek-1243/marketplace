import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { accountTermsHref, accountTermsInput, accountTermsUpdate, checkoutReturnPath } from "./account-terms";
import { COMMERCE_TERMS_VERSION } from "./commerce-policy";
import { isReservedUsername } from "./usernames";

test("buyer consent needs only explicit acceptance of the current account terms", () => {
  const input = { accepted: true, version: COMMERCE_TERMS_VERSION };
  assert.equal(accountTermsInput.safeParse(input).success, true);
  for (const invalid of [{ ...input, accepted: false }, { ...input, version: "old" }, {}, { ...input, businessAddress: "Address" }, { ...input, producerAgreementVersion: COMMERCE_TERMS_VERSION }, { ...input, payoutVerifiedAt: new Date() }]) {
    assert.equal(accountTermsInput.safeParse(invalid).success, false);
  }
});

test("account terms updates leave seller and payout state untouched for artists and producers", () => {
  const now = new Date("2026-12-30T12:00:00Z");
  const changes = accountTermsUpdate(now);
  assert.deepEqual(changes, { termsVersion: COMMERCE_TERMS_VERSION, termsAcceptedAt: now });
  for (const role of ["ARTIST", "PRODUCER"]) {
    for (const verified of [null, new Date(0)]) {
      const user = { role, producerAgreementVersion: null, producerAgreementAcceptedAt: null, payoutVerifiedAt: verified, businessAddress: null, sellerEmail: null, sellerPhone: null };
      const after = { ...user, ...changes };
      for (const key of Object.keys(user) as (keyof typeof user)[]) assert.equal(after[key], user[key], `${role}: ${key}`);
    }
  }
});

test("terms acceptance returns to the original checkout and rejects external or malformed redirects", () => {
  const url = new URL(accountTermsHref("test-listing"), "https://soundfuel.in");
  assert.equal(url.pathname, "/account-terms");
  assert.equal(checkoutReturnPath(url.searchParams.get("returnTo")), "/checkout/test-listing");
  for (const value of [undefined, null, [], ["/checkout/id"], "https://evil.example", "//evil.example", "/seller-setup", "/checkout/../admin", "/checkout/id?next=evil", "/checkout/id\n", "/checkout/%2F%2Fevil", "/checkout/id#x"]) assert.equal(checkoutReturnPath(value), "/library");
  assert.equal(isReservedUsername("account-terms"), true);
});

test("checkout and account terms never direct a buyer into seller setup", () => {
  const checkout = readFileSync("src/app/checkout/[listingId]/page.tsx", "utf8");
  assert.ok(checkout.includes("redirect(accountTermsHref(listing.id))"));
  assert.ok(!checkout.includes("/seller-setup"));
  const form = readFileSync("src/app/account-terms/AcceptanceForm.tsx", "utf8");
  assert.ok(form.includes('fetch("/api/account-terms"'));
  assert.ok(form.includes("router.replace(checkoutReturnPath(returnTo))"));
  for (const file of ["src/app/account-terms/page.tsx", "src/app/account-terms/AcceptanceForm.tsx", "src/app/api/account-terms/route.ts"]) {
    const source = readFileSync(file, "utf8");
    for (const forbidden of ["producerAgreementVersion", "producerAgreementAcceptedAt", "payoutVerifiedAt", "businessAddress", "sellerPhone", "sellerEmail", "producerReady(", "tx.payout", "/seller-setup"]) assert.ok(!source.includes(forbidden), `${file}: ${forbidden}`);
  }
  const route = readFileSync("src/app/api/account-terms/route.ts", "utf8");
  assert.ok(route.includes("data: accountTermsUpdate()"));
  assert.ok(route.includes("ACCOUNT_TERMS_ACCEPTED"));
  assert.ok(route.includes("sameOrigin(req)"));
  assert.ok(route.includes("session?.user.onboardingComplete"));
  const seller = readFileSync("src/app/api/legal-acceptance/route.ts", "utf8");
  assert.ok(seller.includes('session.user.role !== "PRODUCER"'));
});
