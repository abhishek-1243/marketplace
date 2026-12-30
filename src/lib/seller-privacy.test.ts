import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { licensorSnapshot, publicProducer, sellerVerificationChanged } from "./seller-privacy";

const producer = {
  displayName: "Producer", username: "producer", legalName: "Private Legal Name",
  businessAddress: "Private correspondence address", email: "private@example.com",
  sellerEmail: "private@example.com", sellerPhone: "9999999999", payoutAccountId: "private-record",
};

test("public producer projection drops private contacts, legal identity and verification records", () => {
  assert.deepEqual(publicProducer(producer), { displayName: "Producer", username: "producer" });
  assert.deepEqual(licensorSnapshot(producer), { name: "Private Legal Name" });
});

test("saving unchanged details or disclosures does not invalidate payout verification", () => {
  const details = { businessAddress: producer.businessAddress, sellerPhone: producer.sellerPhone };
  assert.equal(sellerVerificationChanged(producer, details), false);
  assert.equal(sellerVerificationChanged(producer, { ...details, sellerPhone: "8888888888" }), true);
  assert.equal(sellerVerificationChanged(producer, { ...details, businessAddress: "New address" }), true);
  assert.equal(sellerVerificationChanged({ ...producer, email: "changed@example.com" }, details), true);
});

test("listing and checkout presentation do not expose private seller contacts", () => {
  const listing = readFileSync("src/components/beats/ListingDetail.tsx", "utf8");
  const client = readFileSync("src/app/checkout/[listingId]/CheckoutClient.tsx", "utf8");
  const checkout = readFileSync("src/app/checkout/[listingId]/page.tsx", "utf8");
  const catalog = readFileSync("src/lib/catalog.ts", "utf8");
  const receipt = readFileSync("src/app/api/orders/[orderId]/receipt/route.ts", "utf8");
  for (const field of ["businessAddress", "sellerEmail", "sellerPhone"]) {
    assert.ok(!listing.slice(listing.indexOf("return <div")).includes(field), field);
    assert.ok(!client.includes(field), field);
    assert.ok(!checkout.includes(field), field);
    assert.ok(!receipt.includes(field), field);
  }
  assert.ok(!receipt.includes("seller.address"));
  assert.ok(!receipt.includes("seller.email"));
  assert.ok(!receipt.includes("seller.phone"));
  assert.ok(catalog.includes("producer: publicProducer(item.producer)"));
  assert.ok(checkout.includes("producer: publicProducer(listing.producer)"));
  assert.ok(!checkout.includes("beat={{ ...listing"));
  const prepare = readFileSync("src/app/api/checkout/prepare/route.ts", "utf8");
  assert.equal(prepare.split("seller: licensorSnapshot(listing.producer)").length - 1, 2);
});

test("seller setup lives in the studio CTA and asks for no separate public email", () => {
  const studio = readFileSync("src/app/dashboard/page.tsx", "utf8");
  const form = readFileSync("src/app/seller-setup/AcceptanceForm.tsx", "utf8");
  assert.ok(studio.includes('cta: { href: "/seller-setup"'));
  assert.ok(!studio.includes('<Link href="/seller-setup"'));
  assert.ok(studio.includes("prioritizeHero={sellerSetupRequired}"));
  assert.ok(!form.includes('name="email"'));
  assert.ok(!form.includes("Public customer-care"));
  assert.ok(!form.includes("sellerEmail:"));
  const acceptance = readFileSync("src/app/api/legal-acceptance/route.ts", "utf8");
  assert.ok(acceptance.includes("sellerEmail: current.email"));
});
