import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { COMMERCE_TERMS_VERSION, payoutEligibleAt, payoutNetPaise, producerReady } from "./commerce-policy";
import { canStartManualPayout, validateTransfer } from "./manual-payout";
import { purchasedAsset } from "./purchase-snapshot";
test("payout eligibility is the first Friday strictly after the 14-day window, in IST", () => {
  assert.equal(payoutEligibleAt(new Date("2026-12-18T10:00:00+05:30")).toISOString(), "2027-01-07T18:30:00.000Z");
  assert.equal(payoutEligibleAt(new Date("2026-12-17T23:59:59+05:30")).toISOString(), "2026-12-31T18:30:00.000Z");
  assert.equal(payoutEligibleAt(new Date("2026-12-18T00:00:00+05:30")).toISOString(), "2027-01-07T18:30:00.000Z");
});
test("only current, verified producers with private verification contact details are ready", () => {
  const p = { producerStatus: "APPROVED", producerAgreementVersion: COMMERCE_TERMS_VERSION, payoutVerifiedAt: new Date(), businessAddress: "Business address", sellerEmail: "seller@example.com", sellerPhone: "9999999999" };
  assert.equal(producerReady(p), true);
  for (const change of [{ producerStatus: "SUSPENDED" }, { producerAgreementVersion: "old" }, { payoutVerifiedAt: null }, { businessAddress: null }, { sellerEmail: null }, { sellerPhone: null }]) assert.equal(producerReady({ ...p, ...change }), false);
});
test("manual payouts cannot start early, while held, refunded, duplicated or awaiting recovery", () => {
  const now = new Date();
  const p = { status: "PENDING", amount: 850, withheldPaise: 0, recoveryDuePaise: 0, holdReason: null, eligibleAt: new Date(now.getTime() - 1) };
  const order = { status: "PAID", settlementMode: "MANUAL" };
  assert.equal(canStartManualPayout(p, order, now), true);
  for (const change of [{ status: "PAID" }, { status: "PROCESSING" }, { status: "REVERSED" }, { holdReason: "Rights claim" }, { recoveryDuePaise: 1 }, { eligibleAt: null }, { eligibleAt: new Date(now.getTime() + 1) }]) assert.equal(canStartManualPayout({ ...p, ...change }, order, now), false);
  for (const change of [{ status: "REFUNDED" }, { settlementMode: "LEGACY_SPLIT" }, { refundStatus: "PENDING" }, { refundStatus: "SUCCESS" }]) assert.equal(canStartManualPayout(p, { ...order, ...change }, now), false);
});
test("withholding and bank reconciliation use paise and reject fractional/negative input", () => {
  assert.equal(payoutNetPaise(850, 125), 84875);
  validateTransfer(850, 125, 84875);
  for (const n of [-1, 0.1, 85001, NaN]) assert.throws(() => payoutNetPaise(850, n));
  assert.throws(() => validateTransfer(850, 125, 85000));
});
test("delivery is authorised by the purchased snapshot, including pack ZIPs", () => {
  const snapshot = { files: { mp3: true, wav: false, pack: true }, assets: { MP3: "private/purchased.mp3", WAV: "not-licensed", PACK: "private/pack.zip" } };
  assert.deepEqual(purchasedAsset(snapshot, "MP3"), { included: true, key: "private/purchased.mp3" });
  assert.deepEqual(purchasedAsset(snapshot, "WAV"), { included: false, key: null });
  assert.deepEqual(purchasedAsset(snapshot, "PACK"), { included: true, key: "private/pack.zip" });
  assert.deepEqual(purchasedAsset(null, "STEMS"), { included: false, key: null });
});
test("checkout binds acceptance to the prepared hash and vendor events cannot pay manual orders", () => {
  const checkout = readFileSync("src/app/api/checkout/route.ts", "utf8");
  const client = readFileSync("src/app/checkout/[listingId]/CheckoutClient.tsx", "utf8");
  const orders = readFileSync("src/lib/orders.ts", "utf8");
  assert.ok(checkout.includes("contentHash !== input.data.agreementHash"));
  assert.ok(checkout.includes("LICENCE_ACCEPTED"));
  assert.ok(client.includes("quote.content"));
  assert.match(client, /agreementHash: quote!?\.hash/);
  assert.ok(orders.includes('settlementMode: "LEGACY_SPLIT", producer'));
  assert.ok(orders.includes("recoveryDuePaise: order.producerAmount * 100"));
});
test("stopping new checkout does not disable reconciliation of existing customer payments", () => {
  const adapter = readFileSync("src/lib/cashfree.ts", "utf8");
  for (const file of ["src/app/api/payments/verify/route.ts", "src/app/api/webhooks/cashfree/route.ts", "src/app/api/admin/orders/[orderId]/refund/route.ts"]) {
    assert.ok(!readFileSync(file, "utf8").includes('env.COMMERCE_MODE === "off"'), file);
  }
  assert.ok(!adapter.includes('env.COMMERCE_MODE === "off"'));
});
test("both checkout stages stop closed commerce before origin checks, authentication or database access", () => {
  for (const file of ["src/app/api/checkout/route.ts", "src/app/api/checkout/prepare/route.ts"]) {
    const handler = readFileSync(file, "utf8").split("export async function POST(req: NextRequest) {")[1];
    const gate = handler.indexOf('env.COMMERCE_MODE === "off"');
    assert.ok(gate >= 0, file);
    for (const guard of ["sameOrigin(req)", "getServerSession(", "readJson(req)", "prisma.$transaction("]) {
      assert.ok(handler.indexOf(guard) > gate, `${file}: closed-commerce gate precedes ${guard}`);
    }
  }
});
