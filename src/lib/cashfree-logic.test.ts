import assert from "node:assert/strict";
import test from "node:test";
import {
  attemptState, buildCreateOrderRequest, buildRefundRequest, canMovePayout, exclusiveBlocksLicence, findVerifiedPayment, isFreshWebhook,
  normaliseIndianMobile, payoutStateForSettlement, refundDefinitelyRejected, refundIdFor, refundOutcome, settlementWindow, webhookEventKey,
} from "./cashfree-logic";

const expected = { providerOrderId: "order123", amountInr: 1499, currency: "INR" };
const success = { cf_payment_id: 9876, order_id: "order123", payment_status: "SUCCESS", payment_amount: 1499, payment_currency: "INR", order_amount: 1499, order_currency: "INR", payment_group: "upi" };

test("only a SUCCESS payment for this order with the exact amount and currency verifies", () => {
  assert.equal(findVerifiedPayment([success], expected), success);
  assert.equal(findVerifiedPayment([{ ...success, payment_amount: 1499.00000001 }], expected)?.cf_payment_id, 9876, "Rounding noise is tolerated at paise precision");
  for (const bad of [
    { payment_status: "PENDING" }, { payment_status: "FAILED" }, { payment_status: "USER_DROPPED" },
    { order_id: "other" }, { payment_amount: 1498.99 }, { payment_amount: 14.99 }, { payment_currency: "USD" },
    { order_amount: 100 }, { order_currency: "USD" }, { cf_payment_id: undefined }, { payment_amount: "1499" as unknown as number },
  ]) assert.equal(findVerifiedPayment([{ ...success, ...bad }], expected), null, JSON.stringify(bad));
  assert.equal(findVerifiedPayment([{ ...success, payment_status: "FAILED", cf_payment_id: 1 }, success], expected), success, "A retry after a failed attempt verifies");
});

test("a sold or live exclusive reservation blocks non-exclusive licences; a lapsed one does not", () => {
  const now = new Date("2026-12-23T10:00:00Z");
  assert.equal(exclusiveBlocksLicence({ exclusiveState: "AVAILABLE", exclusiveReservedUntil: null }, now), false);
  assert.equal(exclusiveBlocksLicence({ exclusiveState: "SOLD", exclusiveReservedUntil: null }, now), true);
  assert.equal(exclusiveBlocksLicence({ exclusiveState: "RESERVED", exclusiveReservedUntil: new Date("2026-12-23T10:05:00Z") }, now), true);
  assert.equal(exclusiveBlocksLicence({ exclusiveState: "RESERVED", exclusiveReservedUntil: new Date("2026-12-23T09:59:00Z") }, now), false);
  assert.equal(exclusiveBlocksLicence({ exclusiveState: "RESERVED", exclusiveReservedUntil: null }, now), false);
});

test("attempts without a verified success report pending or failed, never paid", () => {
  assert.equal(attemptState([]), "NONE");
  assert.equal(attemptState([{ payment_status: "FAILED" }, { payment_status: "USER_DROPPED" }]), "FAILED");
  assert.equal(attemptState([{ payment_status: "FAILED" }, { payment_status: "PENDING" }]), "PENDING");
});

test("orders are created from stored whole-rupee prices with the producer's exact share split to their vendor", () => {
  const request = buildCreateOrderRequest({
    orderId: "order123", amountInr: 1499, producerAmountInr: 1349, vendorId: "producer_1",
    customer: { id: "user1", name: "Test Artist", email: "artist@test.dev", phone: "9999999999" },
    returnUrl: "https://soundfuel.test/checkout/complete?order_id={order_id}", expiresAt: new Date("2026-12-19T10:20:00Z"), listingId: "listing1",
  });
  assert.equal(request.order_amount, 1499);
  assert.equal(request.order_currency, "INR");
  assert.deepEqual(request.order_splits, [{ vendor_id: "producer_1", amount: 1349 }]);
  assert.equal(request.order_expiry_time, "2026-12-19T10:20:00.000Z");
  const base = { orderId: "o", vendorId: "v", customer: { id: "u", name: "n", email: "e", phone: "9999999999" }, returnUrl: "r", expiresAt: new Date(), listingId: "l" };
  assert.throws(() => buildCreateOrderRequest({ ...base, amountInr: 14.99, producerAmountInr: 1 }));
  assert.throws(() => buildCreateOrderRequest({ ...base, amountInr: 100, producerAmountInr: 101 }));
  assert.throws(() => buildCreateOrderRequest({ ...base, amountInr: 0, producerAmountInr: 0 }));
});

test("full refunds take the vendor shares recorded on the Cashfree order back from their balances", () => {
  assert.deepEqual(buildRefundRequest({ refundId: "rf1", amountInr: 1499, splits: [{ vendor_id: "producer_1", amount: 1349 }], note: "Exclusive already sold" }), {
    refund_id: "rf1", refund_amount: 1499, refund_note: "Exclusive already sold", refund_splits: [{ vendor_id: "producer_1", amount: 1349 }],
  });
  const noSplit = buildRefundRequest({ refundId: "rf2", amountInr: 10, splits: [{ vendor_id: "", amount: 5 }, { vendor_id: "v", amount: 0 }], note: "x" });
  assert.equal(noSplit.refund_note, "x..");
  assert.equal("refund_splits" in noSplit, false, "Empty or zero shares are not sent");
  assert.throws(() => buildRefundRequest({ refundId: "rf3", amountInr: 10, splits: [{ vendor_id: "v", amount: 11 }], note: "too much" }));
});

test("each refund attempt gets a new alphanumeric ID of at most 40 characters", () => {
  const order = "cm4x7k2p90000abcd1234efgh";
  const first = refundIdFor(order, Date.parse("2026-12-19T10:00:00Z"));
  const retry = refundIdFor(order, Date.parse("2026-12-19T10:05:00Z"));
  assert.notEqual(first, retry);
  for (const id of [first, retry, refundIdFor("c".repeat(60))]) assert.match(id, /^[A-Za-z0-9]{3,40}$/);
  assert.equal(refundDefinitelyRejected(400), true);
  for (const status of [408, 409, 429, 500, 502, 503]) assert.equal(refundDefinitelyRejected(status), false, String(status));
});

test("Indian mobile numbers are normalised to the 10 digits Cashfree requires", () => {
  for (const input of ["9876543210", "+91 98765 43210", "919876543210", "09876543210", "98765-43210"]) assert.equal(normaliseIndianMobile(input), "9876543210", input);
  for (const input of ["12345", "5876543210", "", null, "+1 415 555 0100"]) assert.equal(normaliseIndianMobile(input), null, String(input));
});

test("webhooks must be recent and not future-dated", () => {
  const now = Date.parse("2026-12-19T12:00:00Z");
  assert.equal(isFreshWebhook(String(now - 60_000), now), true, "Milliseconds");
  assert.equal(isFreshWebhook(String(Math.floor((now - 60_000) / 1000)), now), true, "Seconds");
  assert.equal(isFreshWebhook(String(now - 71 * 3600_000), now), true, "Retries within 72 hours");
  assert.equal(isFreshWebhook(String(now - 73 * 3600_000), now), false, "Old replays are refused");
  assert.equal(isFreshWebhook(String(now + 10 * 60_000), now), false);
  for (const value of [null, "", "abc", "12"]) assert.equal(isFreshWebhook(value, now), false);
});

test("duplicate webhook deliveries share one event key", () => {
  assert.equal(webhookEventKey("abc123", "{}"), "cashfree:abc123");
  assert.equal(webhookEventKey(null, '{"a":1}'), webhookEventKey("  ", '{"a":1}'));
  assert.notEqual(webhookEventKey(null, '{"a":1}'), webhookEventKey(null, '{"a":2}'));
});

test("vendor settlements move payouts forward and refund reversals stay final", () => {
  assert.equal(payoutStateForSettlement("VENDOR_SETTLEMENT_SUCCESS"), "PAID");
  assert.equal(payoutStateForSettlement("VENDOR_SETTLEMENT_REVERSED"), "FAILED", "Bank-returned settlements still owe the producer");
  assert.equal(payoutStateForSettlement("PAYMENT_SUCCESS_WEBHOOK"), null);
  assert.equal(canMovePayout("PROCESSING", "PAID", false), true);
  assert.equal(canMovePayout("PAID", "FAILED", false), false, "Another settlement cannot unpay a payout");
  assert.equal(canMovePayout("PAID", "FAILED", true), true, "The same settlement reversing does");
  assert.equal(canMovePayout("REVERSED", "PAID", true), false);
  assert.equal(canMovePayout("PAID", "PAID", true), false);
});

test("settlement windows cover whole IST days", () => {
  const window = settlementWindow("2026-12-18", "2026-12-19");
  assert.equal(window?.from.toISOString(), "2026-12-17T18:30:00.000Z");
  assert.equal(window?.till.toISOString(), "2026-12-19T18:29:59.999Z");
  assert.equal(settlementWindow("2026-12-19", "2026-12-18"), null);
  assert.equal(settlementWindow(null, "2026-12-18"), null);
});

test("refund statuses map to final or pending outcomes", () => {
  assert.equal(refundOutcome("SUCCESS"), "SUCCESS");
  for (const status of ["CANCELLED", "REJECTED", "FAILED"]) assert.equal(refundOutcome(status), "FAILED");
  for (const status of ["PENDING", "ONHOLD", "PENDING_APPROVAL", undefined]) assert.equal(refundOutcome(status), "PENDING");
});
