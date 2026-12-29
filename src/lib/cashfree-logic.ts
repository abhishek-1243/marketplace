import { createHash } from "node:crypto";

export const CASHFREE_API_VERSION = "2025-01-01";
export const ORDER_LIFETIME_MS = 20 * 60 * 1000;
export const WEBHOOK_MAX_AGE_MS = 72 * 60 * 60 * 1000;
export const WEBHOOK_MAX_SKEW_MS = 5 * 60 * 1000;

export type CashfreePayment = {
  cf_payment_id?: string | number;
  order_id?: string;
  payment_status?: string;
  payment_amount?: number;
  payment_currency?: string;
  order_amount?: number;
  order_currency?: string;
  payment_group?: string;
};

export type ExpectedPayment = { providerOrderId: string; amountInr: number; currency: string };

export type ExclusiveHold = { exclusiveState: "AVAILABLE" | "RESERVED" | "SOLD"; exclusiveReservedUntil: Date | null };

/** A sold exclusive, or a reservation that has not lapsed, means no new non-exclusive licence may be sold or fulfilled. */
export function exclusiveBlocksLicence(beat: ExclusiveHold, now = new Date()) {
  if (beat.exclusiveState === "SOLD") return true;
  return beat.exclusiveState === "RESERVED" && beat.exclusiveReservedUntil !== null && beat.exclusiveReservedUntil > now;
}

const paise = (amount: unknown) => (typeof amount === "number" && Number.isFinite(amount) ? Math.round(amount * 100) : NaN);

/**
 * Picks the payment that proves this order was paid: status SUCCESS, our order ID and the exact amount and currency
 * we stored. Order and payment amounts must both match so a surcharge or partial capture never fulfils an order.
 */
export function findVerifiedPayment(payments: CashfreePayment[], expected: ExpectedPayment) {
  const target = expected.amountInr * 100;
  return payments.find((payment) => payment.payment_status === "SUCCESS"
    && payment.order_id === expected.providerOrderId
    && paise(payment.payment_amount) === target
    && (payment.order_amount === undefined || paise(payment.order_amount) === target)
    && payment.payment_currency === expected.currency
    && (payment.order_currency === undefined || payment.order_currency === expected.currency)
    && payment.cf_payment_id !== undefined && String(payment.cf_payment_id) !== "") ?? null;
}

/** Summarises payment attempts for an order that has no verified success yet. */
export function attemptState(payments: CashfreePayment[]): "PENDING" | "FAILED" | "NONE" {
  if (!payments.length) return "NONE";
  if (payments.some((payment) => payment.payment_status === "PENDING" || payment.payment_status === "SUCCESS")) return "PENDING";
  return "FAILED";
}

export function buildCreateOrderRequest(input: {
  orderId: string;
  amountInr: number;
  // Legacy callers may pass these; manual-collection orders NEVER send order_splits.
  producerAmountInr?: number;
  vendorId?: string;
  customer: { id: string; name: string; email: string; phone: string };
  returnUrl: string;
  expiresAt: Date;
  listingId: string;
}) {
  if (!Number.isInteger(input.amountInr) || input.amountInr < 1) throw new Error("Order amount must be a whole rupee amount of at least 1");
  if (input.producerAmountInr !== undefined && (!Number.isInteger(input.producerAmountInr) || input.producerAmountInr < 0 || input.producerAmountInr > input.amountInr)) throw new Error("Producer share is invalid");
  return {
    order_id: input.orderId,
    order_amount: input.amountInr,
    order_currency: "INR",
    customer_details: {
      customer_id: input.customer.id,
      // Cashfree accepts 3–100 characters; a shorter legal name is left out rather than failing checkout.
      ...(input.customer.name.trim().length >= 3 ? { customer_name: input.customer.name.trim().slice(0, 100) } : {}),
      customer_email: input.customer.email,
      customer_phone: input.customer.phone,
    },
    order_meta: { return_url: input.returnUrl },
    order_expiry_time: input.expiresAt.toISOString(),
    order_note: "Soundfuel beat licence",
    order_tags: { soundfuel_order_id: input.orderId, listing_id: input.listingId },
  };
}

export type VendorShare = { vendor_id?: string; amount?: number };

/**
 * Full refund. refund_splits take each vendor's share (as Cashfree recorded it on the order, not the producer's
 * current vendor) back from their Easy Split balance.
 */
export function buildRefundRequest(input: { refundId: string; amountInr: number; splits: VendorShare[]; note: string }) {
  const splits = input.splits.filter((split): split is { vendor_id: string; amount: number } => typeof split.vendor_id === "string" && split.vendor_id !== "" && typeof split.amount === "number" && split.amount > 0);
  if (splits.reduce((sum, split) => sum + split.amount, 0) > input.amountInr) throw new Error("Vendor shares exceed the refund amount");
  return {
    refund_id: input.refundId,
    refund_amount: input.amountInr,
    refund_note: input.note.slice(0, 100).padEnd(3, "."),
    ...(splits.length ? { refund_splits: splits.map((split) => ({ vendor_id: split.vendor_id, amount: split.amount })) } : {}),
  };
}

/** A new ID per attempt, so a refund Cashfree rejected can be requested again. Alphanumeric, at most 40 characters. */
export const refundIdFor = (orderId: string, now = Date.now()) => `rf${orderId.replace(/[^A-Za-z0-9]/g, "").slice(0, 28)}${now.toString(36)}`.slice(0, 40);

/** Only a definite rejection proves Cashfree did not create the refund; timeouts and 5xx/429 may have created it. */
export const refundDefinitelyRejected = (status: number) => status >= 400 && status < 500 && status !== 408 && status !== 409 && status !== 429;
export const VENDOR_ID_PATTERN = /^[A-Za-z0-9_]{3,50}$/;
export const INDIAN_MOBILE_PATTERN = /^[6-9]\d{9}$/;

/** Accepts +91, 91, 0 prefixes and spaces; returns the 10-digit mobile number Cashfree expects, or null. */
export function normaliseIndianMobile(value: string | null | undefined) {
  const digits = (value ?? "").replace(/[\s()-]/g, "").replace(/^\+?91(?=\d{10}$)/, "").replace(/^0(?=\d{10}$)/, "");
  return INDIAN_MOBILE_PATTERN.test(digits) ? digits : null;
}

/**
 * Cashfree signs the timestamp together with the body, but its SDK never checks how old the timestamp is.
 * Reject future-dated requests and anything older than the retry window; idempotent handlers cover the rest.
 */
export function isFreshWebhook(timestamp: string | null, now = Date.now()) {
  if (!timestamp || !/^\d{9,14}$/.test(timestamp)) return false;
  const value = Number(timestamp);
  const millis = value < 1e12 ? value * 1000 : value;
  return millis <= now + WEBHOOK_MAX_SKEW_MS && now - millis <= WEBHOOK_MAX_AGE_MS;
}

/** Cashfree's x-idempotency-key is unique per webhook payload (version 2025-01-01); fall back to a body hash. */
export function webhookEventKey(idempotencyKey: string | null, rawBody: string) {
  const key = idempotencyKey?.trim();
  return key ? `cashfree:${key.slice(0, 200)}` : `cashfree:sha256:${createHash("sha256").update(rawBody).digest("hex")}`;
}

export type PayoutState = "PENDING" | "PROCESSING" | "PAID" | "FAILED" | "REVERSED";

const SETTLEMENT_STATUS: Record<string, PayoutState> = {
  VENDOR_SETTLEMENT_INITIATED: "PROCESSING",
  VENDOR_SETTLEMENT_SUCCESS: "PAID",
  VENDOR_SETTLEMENT_FAILED: "FAILED",
  // A reversed settlement means the bank returned the money; the producer still has to be paid.
  VENDOR_SETTLEMENT_REVERSED: "FAILED",
};

export const payoutStateForSettlement = (eventType: string) => SETTLEMENT_STATUS[eventType] ?? null;

const NEXT_PAYOUT_STATE: Record<PayoutState, PayoutState[]> = {
  PENDING: ["PROCESSING", "PAID", "FAILED", "REVERSED"],
  PROCESSING: ["PAID", "FAILED", "REVERSED"],
  FAILED: ["PROCESSING", "PAID", "REVERSED"],
  PAID: ["FAILED", "REVERSED"],
  REVERSED: [],
};

/** Whether a payout may move between states; refund reversals are final and paid payouts only change on a reversal. */
export function canMovePayout(from: PayoutState, to: PayoutState, sameSettlement: boolean) {
  if (from === to) return false;
  if (from === "PAID" && to === "FAILED") return sameSettlement;
  return NEXT_PAYOUT_STATE[from].includes(to);
}

/** Settlement webhooks cover whole IST days of payments; convert them to an absolute time range. */
export function settlementWindow(paymentFrom: string | null | undefined, paymentTill: string | null | undefined) {
  const day = /^\d{4}-\d{2}-\d{2}$/;
  if (!paymentFrom || !paymentTill || !day.test(paymentFrom) || !day.test(paymentTill)) return null;
  const from = new Date(`${paymentFrom}T00:00:00+05:30`);
  const till = new Date(`${paymentTill}T23:59:59.999+05:30`);
  return from <= till ? { from, till } : null;
}

export type RefundOutcome = "SUCCESS" | "PENDING" | "FAILED";

export function refundOutcome(status: string | undefined): RefundOutcome {
  if (status === "SUCCESS") return "SUCCESS";
  if (status === "CANCELLED" || status === "REJECTED" || status === "FAILED") return "FAILED";
  return "PENDING";
}
