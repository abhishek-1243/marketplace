import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { encode } from "next-auth/jwt";
import { COMMERCE_TERMS_VERSION } from "../src/lib/commerce-policy";
import { CASHFREE_API_VERSION } from "../src/lib/cashfree-logic";

/*
 * End-to-end Cashfree sandbox checklist. Needs a running server (npm run dev) using the same .env, a database whose
 * name ends in _test, sandbox keys with CASHFREE_SANDBOX_CHECKOUT=true:
 *   npx tsx --env-file=.env scripts/test-payments.ts
 */
const env = process.env;
const BUYERS = ["payments-buyer-1@soundfuel.test", "payments-buyer-2@soundfuel.test"];
if (!new URL(env.DATABASE_URL || "postgresql://localhost/unset").pathname.endsWith("_test")) throw new Error("Payment tests require a dedicated database ending in _test");
if (env.CASHFREE_ENVIRONMENT !== "sandbox" || env.CASHFREE_SANDBOX_CHECKOUT !== "true" || !env.CASHFREE_CLIENT_ID?.startsWith("TEST")) throw new Error("Run against Cashfree sandbox: CASHFREE_ENVIRONMENT=sandbox, CASHFREE_SANDBOX_CHECKOUT=true and TEST keys");
const testers = (env.CASHFREE_SANDBOX_TESTERS || "").toLowerCase();
for (const email of BUYERS) if (!testers.includes(email)) throw new Error(`Add ${BUYERS.join(",")} to CASHFREE_SANDBOX_TESTERS (and restart the server)`);
if (!env.NEXTAUTH_SECRET || !env.APP_URL || !env.CASHFREE_CLIENT_SECRET) throw new Error("NEXTAUTH_SECRET, APP_URL and CASHFREE_CLIENT_SECRET must match the running server");

const base = env.APP_URL.replace(/\/$/, "");
const db = new PrismaClient();
const created = { users: [] as string[], listings: [] as string[] };
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function cookieFor(user: { id: string; email: string; displayName: string; role: "ARTIST" | "PRODUCER" | "ADMIN"; username: string }) {
  const name = `${base.startsWith("https:") ? "__Secure-" : ""}next-auth.session-token`;
  return `${name}=${await encode({ token: { email: user.email, name: user.displayName, sub: user.id, id: user.id, role: user.role, username: user.username, onboardingComplete: true }, secret: env.NEXTAUTH_SECRET! })}`;
}

async function call(path: string, cookie: string | null, json?: unknown, extraHeaders: Record<string, string> = {}, rawBody?: string) {
  const response = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}), ...extraHeaders },
    body: rawBody ?? JSON.stringify(json ?? {}),
  });
  return { status: response.status, data: await response.json().catch(() => ({})) as Record<string, unknown> };
}

async function cashfree<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`https://sandbox.cashfree.com/pg${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "x-client-id": env.CASHFREE_CLIENT_ID!, "x-client-secret": env.CASHFREE_CLIENT_SECRET!, "x-api-version": CASHFREE_API_VERSION, "Content-Type": "application/json", Accept: "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(`Cashfree ${path} failed (${response.status}): ${JSON.stringify(data)}`);
  return data as T;
}

/** Starts a UPI QR payment for the session server-side and drives it to the given status with the sandbox simulator. */
async function payInSandbox(paymentSessionId: string, status: "SUCCESS" | "FAILED" | "PENDING" | "USER_DROPPED") {
  const payment = await cashfree<{ cf_payment_id: string | number }>("/orders/sessions", { payment_session_id: paymentSessionId, payment_method: { upi: { channel: "qrcode" } } });
  // Cashfree requires an error code for unsuccessful outcomes; ISSUER_NOT_AVAILABLE is the one its API reference uses.
  const errorCode = status === "FAILED" || status === "USER_DROPPED" ? { payment_error_code: "ISSUER_NOT_AVAILABLE" } : {};
  await cashfree("/simulate", { entity: "PAYMENTS", entity_id: String(payment.cf_payment_id), entity_simulation: { payment_status: status, ...errorCode } });
  return String(payment.cf_payment_id);
}

function signedWebhook(payload: unknown, options: { timestamp?: number; idempotencyKey?: string; secret?: string } = {}) {
  const raw = JSON.stringify(payload);
  const timestamp = String(options.timestamp ?? Date.now());
  const signature = createHmac("sha256", options.secret ?? env.CASHFREE_CLIENT_SECRET!).update(timestamp + raw).digest("base64");
  return { raw, headers: { "x-webhook-signature": signature, "x-webhook-timestamp": timestamp, ...(options.idempotencyKey ? { "x-idempotency-key": options.idempotencyKey } : {}) } };
}

const sendWebhook = (hook: ReturnType<typeof signedWebhook>) => call("/api/webhooks/cashfree", null, undefined, hook.headers, hook.raw);
const paymentSuccessHook = (orderId: string, paymentId: string, amount: number) => ({ type: "PAYMENT_SUCCESS_WEBHOOK", event_time: new Date().toISOString(), data: { order: { order_id: orderId, order_amount: amount, order_currency: "INR" }, payment: { cf_payment_id: paymentId, payment_status: "SUCCESS", payment_amount: amount, payment_currency: "INR" } } });

async function waitFor<T>(label: string, read: () => Promise<T>, done: (value: T) => boolean, timeoutMs = 30_000) {
  const started = Date.now();
  for (;;) {
    const value = await read();
    if (done(value)) return value;
    if (Date.now() - started > timeoutMs) throw new Error(`Timed out waiting for ${label}`);
    await sleep(1500);
  }
}

async function orderState(orderId: string) {
  return db.order.findUniqueOrThrow({ where: { id: orderId }, include: { agreement: true, entitlement: true, payment: true, payout: true } });
}

async function step(name: string, run: () => Promise<void>) {
  await run();
  console.log(`PASS ${name}`);
}

async function upsertUser(email: string, data: { username: string; displayName: string; role: "ARTIST" | "PRODUCER" | "ADMIN"; cashfreeVendorId?: string }) {
  const fields = { termsVersion: COMMERCE_TERMS_VERSION, producerAgreementVersion: COMMERCE_TERMS_VERSION, producerAgreementAcceptedAt: new Date(), payoutVerifiedAt: new Date(), businessAddress: "Test address Pune India", sellerEmail: "producer@soundfuel.test", sellerPhone: "9999999999", ...data, legalName: data.displayName, onboardingComplete: true, producerStatus: "APPROVED" as const, phone: "9999999999", cashfreeVendorId: data.cashfreeVendorId ?? null };
  const user = await db.user.upsert({ where: { email }, create: { email, ...fields }, update: fields });
  created.users.push(user.id);
  return user;
}

async function main() {
  const run = randomUUID().slice(0, 6);
  const producer = await upsertUser("payments-producer@soundfuel.test", { username: "payments-producer", displayName: "Payments Producer", role: "PRODUCER" });
  const [buyer1, buyer2] = await Promise.all(BUYERS.map((email, index) => upsertUser(email, { username: `payments-buyer-${index + 1}`, displayName: `Payments Buyer ${index + 1}`, role: "ARTIST" })));
  const admin = await upsertUser("payments-admin@soundfuel.test", { username: "payments-admin", displayName: "Payments Admin", role: "ADMIN" });
  const outsider = await upsertUser(`payments-outsider-${run}@soundfuel.test`, { username: `payments-outsider-${run}`, displayName: "Not A Tester", role: "ARTIST" });
  const [c1, c2, cAdmin, cOutsider] = await Promise.all([buyer1, buyer2, admin, outsider].map(cookieFor));
  const listing = await db.listing.create({
    data: { producerId: producer.id, kind: "BEAT", title: `Sandbox beat ${run}`, priorLicenceDisclosure: "None", slug: `sandbox-beat-${run}`, genre: "Test", status: "PUBLISHED", rightsStatus: "DECLARED", aiDisclosure: "NONE", beat: { create: { bpm: 90, licensePlans: { create: [{ type: "BASIC", price: 499 }, { type: "EXCLUSIVE", price: 4999, isExclusive: true, masterRecordingLimit: 0 }] } } } },
    include: { beat: { include: { licensePlans: true } } },
  });
  created.listings.push(listing.id);
  const basic = listing.beat!.licensePlans.find((plan) => plan.type === "BASIC")!;
  const exclusive = listing.beat!.licensePlans.find((plan) => plan.type === "EXCLUSIVE")!;
  await db.listingAsset.create({ data: { listingId: listing.id, type: "MP3", objectKey: `beats/payment-test-${run}.mp3`, contentType: "audio/mpeg", sizeBytes: 1 } });
  const checkout = async (cookie: string, planId = basic.id) => {
    const quote = await call("/api/checkout/prepare", cookie, { listingId: listing.id, licensePlanId: planId });
    if (quote.status !== 200) return quote;
    assert.equal((await db.agreement.findUniqueOrThrow({ where: { orderId: quote.data.orderId as string } })).acceptedAt, null);
    const bad = await call("/api/checkout", cookie, { orderId: quote.data.orderId, agreementHash: "0".repeat(64), acceptedAgreement: true, phone: "9999999999" });
    assert.equal(bad.status, 409);
    return call("/api/checkout", cookie, { orderId: quote.data.orderId, agreementHash: quote.data.hash, acceptedAgreement: true, phone: "9999999999" });
  };
  const verify = (cookie: string, orderId: string) => call("/api/payments/verify", cookie, { orderId });

  await step("sandbox checkout is closed to accounts outside the tester list", async () => {
    const response = await checkout(cOutsider);
    assert.equal(response.status, 503);
    assert.equal(response.data.code, "PAYMENTS_DISABLED");
  });

  let paidOrderId = "";
  await step("successful payment → exactly one paid order, agreement and download entitlement", async () => {
    const started = await checkout(c1);
    assert.equal(started.status, 200, JSON.stringify(started.data));
    assert.equal(started.data.mode, "sandbox");
    paidOrderId = started.data.orderId as string;
    await payInSandbox(started.data.paymentSessionId as string, "SUCCESS");
    const result = await waitFor("verified payment", () => verify(c1, paidOrderId), (value) => value.data.status === "PAID");
    assert.equal(result.status, 200);
    const order = await orderState(paidOrderId);
    assert.ok(order.agreement, "Agreement exists");
    assert.equal(order.entitlement?.active, true);
    assert.equal(order.payment?.status, "CAPTURED");
    assert.equal(await db.order.count({ where: { artistId: buyer1.id, item: { listingId: listing.id }, status: "PAID" } }), 1);
    assert.equal(await db.entitlement.count({ where: { orderId: paidOrderId } }), 1);
    assert.equal(await db.agreement.count({ where: { orderId: paidOrderId } }), 1);
    assert.equal((await verify(c2, paidOrderId)).status, 404, "Another buyer cannot confirm or read this order");
  });

  await step("ordinary collection → no split; producer proceeds wait for review", async () => {
    const order = await orderState(paidOrderId);
    assert.equal(order.commission + order.producerAmount, order.totalAmount);
    assert.equal(order.totalAmount, 499);
    const remote = await cashfree<{ order_amount: number; order_splits?: { vendor_id: string; amount: number }[] }>(`/orders/${paidOrderId}`);
    assert.equal(remote.order_amount, 499);
    assert.deepEqual(remote.order_splits ?? [], []);
    assert.equal(order.payout?.amount, order.producerAmount);
    assert.equal(order.payout?.status, "PENDING");
  });

  await step("failed and pending payments → no entitlement", async () => {
    for (const status of ["FAILED", "PENDING", "USER_DROPPED"] as const) {
      const started = await checkout(c2);
      assert.equal(started.status, 200, JSON.stringify(started.data));
      await payInSandbox(started.data.paymentSessionId as string, status);
      const result = await verify(c2, started.data.orderId as string);
      assert.equal(result.data.status, "PENDING_PAYMENT", status);
      const order = await orderState(started.data.orderId as string);
      assert.equal(order.status, "PENDING_PAYMENT");
      assert.equal(order.entitlement, null, `${status} must not unlock files`);
    }
  });

  let webhookOrderId = "";
  let webhookPaymentId = "";
  await step("browser closes after payment → the webhook completes the order", async () => {
    const started = await checkout(c2);
    webhookOrderId = started.data.orderId as string;
    webhookPaymentId = await payInSandbox(started.data.paymentSessionId as string, "SUCCESS");
    // No call to /api/payments/verify: the buyer never returns.
    if (env.PAYMENT_TEST_REAL_WEBHOOKS === "true") {
      await waitFor("Cashfree's webhook", () => orderState(webhookOrderId), (order) => order.status === "PAID", 120_000);
    } else {
      const response = await sendWebhook(signedWebhook(paymentSuccessHook(webhookOrderId, webhookPaymentId, 499), { idempotencyKey: `success-${webhookOrderId}` }));
      assert.equal(response.status, 200, JSON.stringify(response.data));
    }
    const order = await orderState(webhookOrderId);
    assert.equal(order.status, "PAID");
    assert.equal(order.entitlement?.active, true);
  });

  await step("duplicate, concurrent and delayed notifications → no duplicate fulfilment", async () => {
    const hook = signedWebhook(paymentSuccessHook(webhookOrderId, webhookPaymentId, 499), { idempotencyKey: `success-${webhookOrderId}` });
    const results = await Promise.all([sendWebhook(hook), sendWebhook(hook), sendWebhook(hook), verify(c2, webhookOrderId), verify(c2, webhookOrderId)]);
    for (const result of results) assert.ok(result.status === 200, JSON.stringify(result));
    const delayed = await sendWebhook(signedWebhook(paymentSuccessHook(webhookOrderId, webhookPaymentId, 499), { timestamp: Date.now() - 6 * 3600_000, idempotencyKey: `late-${webhookOrderId}` }));
    assert.equal(delayed.status, 200, "A delayed retry is accepted and changes nothing");
    assert.equal(await db.entitlement.count({ where: { orderId: webhookOrderId } }), 1);
    assert.equal(await db.auditLog.count({ where: { action: "ORDER_PAID", entityId: webhookOrderId } }), 1);
    assert.equal(await db.paymentEvent.count({ where: { providerEventId: `cashfree:success-${webhookOrderId}` } }), 1);
    const forged = await sendWebhook(signedWebhook(paymentSuccessHook(webhookOrderId, webhookPaymentId, 499), { secret: "not-the-secret" }));
    assert.equal(forged.status, 400, "Wrong signature is rejected");
    const stale = await sendWebhook(signedWebhook(paymentSuccessHook(webhookOrderId, webhookPaymentId, 499), { timestamp: Date.now() - 80 * 3600_000 }));
    assert.equal(stale.status, 400, "Replays outside the retry window are rejected");
    const fakeAmount = await sendWebhook(signedWebhook(paymentSuccessHook(paidOrderId, "123", 1), { idempotencyKey: `fake-${run}` }));
    assert.equal(fakeAmount.status, 200);
    assert.equal(await db.entitlement.count({ where: { orderId: paidOrderId } }), 1, "Payload amounts are never trusted");
  });

  await step("manual payout requires review-window expiry and bank reconciliation", async () => {
    const action = (body: unknown) => call(`/api/admin/orders/${webhookOrderId}/payout`, cAdmin, body);
    assert.equal((await action({ action: "start", note: "Test payout" })).status, 409);
    await db.payout.update({ where: { orderId: webhookOrderId }, data: { eligibleAt: new Date(0) } });
    assert.equal((await action({ action: "start", note: "Verified cleared funds and fixture tax status", withheldPaise: 0 })).status, 200);
    assert.equal((await action({ action: "start", note: "Duplicate attempt" })).status, 409);
    const p = (await orderState(webhookOrderId)).payout!;
    assert.equal((await action({ action: "paid", note: "Bank confirmed test transfer", reference: `SIM-${run}`, paidPaise: p.amount * 100 })).status, 200);
    assert.equal((await action({ action: "paid", note: "Duplicate completion", reference: `SIM-${run}`, paidPaise: p.amount * 100 })).status, 409);
  });

  await step("refund → entitlement revoked and producer share reversed", async () => {
    // In sandbox a refund_note of SUCCESS makes Cashfree complete the refund.
    const refund = await call(`/api/admin/orders/${paidOrderId}/refund`, cAdmin, { reason: "SUCCESS" });
    assert.equal(refund.status, 200, JSON.stringify(refund.data));
    assert.equal((await orderState(paidOrderId)).entitlement?.active, false, "Access is suspended as soon as the refund is requested");
    // The refund webhook (re-checked against Cashfree) and the admin status check both finalise the refund.
    await sendWebhook(signedWebhook({ type: "REFUND_STATUS_WEBHOOK", event_time: new Date().toISOString(), data: { refund: { refund_id: refund.data.refundId, order_id: paidOrderId, refund_status: "SUCCESS" } } }));
    const order = await waitFor("refund success", async () => {
      const check = await call(`/api/admin/orders/${paidOrderId}/refund`, cAdmin, { check: true });
      assert.equal(check.status, 200, JSON.stringify(check.data));
      return orderState(paidOrderId);
    }, (value) => value.status === "REFUNDED", 120_000);
    assert.equal(order.payment?.status, "REFUNDED");
    assert.equal(order.payment?.refundStatus, "SUCCESS");
    assert.equal(order.entitlement?.active, false);
    assert.equal(order.payout?.status, "REVERSED");
    const again = await call(`/api/admin/orders/${paidOrderId}/refund`, cAdmin, { reason: "SUCCESS" });
    assert.equal(again.status, 409, "A refunded order cannot be refunded twice");
  });

  await step("exclusive beat → simultaneous buyers cannot both purchase it", async () => {
    const [first, second] = await Promise.all([checkout(c1, exclusive.id), checkout(c2, exclusive.id)]);
    const statuses = [first.status, second.status].sort();
    assert.deepEqual(statuses, [200, 409], `Only one buyer can hold the reservation; got ${JSON.stringify([first, second])}`);
    const [abandoned, winnerCookie, loserCookie] = first.status === 200 ? [first, c1, c2] : [second, c2, c1];
    // The reservation holder abandons Cashfree's page and checks out again: they take over their own reservation.
    const winner = await checkout(winnerCookie, exclusive.id);
    assert.equal(winner.status, 200, JSON.stringify(winner.data));
    assert.equal((await orderState(abandoned.data.orderId as string)).status, "CANCELLED", "The abandoned order is closed");
    assert.equal((await checkout(loserCookie, exclusive.id)).status, 409, "Other buyers are still locked out");
    // The winner's reservation lapses and the other buyer reserves before the winner's payment lands.
    await db.beat.update({ where: { listingId: listing.id }, data: { exclusiveReservedUntil: new Date(Date.now() - 1000) } });
    const late = await checkout(loserCookie, exclusive.id);
    assert.equal(late.status, 200, JSON.stringify(late.data));
    await payInSandbox(winner.data.paymentSessionId as string, "SUCCESS");
    const lost = await waitFor("reservation-lost outcome", () => verify(winnerCookie, winner.data.orderId as string), (value) => value.data.status === "CANCELLED");
    assert.equal(lost.data.status, "CANCELLED");
    const lostOrder = await orderState(winner.data.orderId as string);
    assert.equal(lostOrder.entitlement, null, "The late payer gets no licence");
    assert.ok(lostOrder.payment?.refundStatus, "The late payment is refunded automatically");
    // Paying the abandoned session later is also refunded, never fulfilled.
    await payInSandbox(abandoned.data.paymentSessionId as string, "SUCCESS");
    await waitFor("closed-order refund", () => verify(winnerCookie, abandoned.data.orderId as string), (value) => value.data.status === "CANCELLED");
    const closed = await orderState(abandoned.data.orderId as string);
    assert.equal(closed.entitlement, null);
    assert.ok(closed.payment?.refundStatus, "A payment for a closed order is refunded automatically");
    await payInSandbox(late.data.paymentSessionId as string, "SUCCESS");
    await waitFor("exclusive sale", () => verify(loserCookie, late.data.orderId as string), (value) => value.data.status === "PAID");
    assert.equal(await db.order.count({ where: { item: { beatLicensePlanId: exclusive.id }, status: "PAID" } }), 1);
    assert.equal((await db.listing.findUniqueOrThrow({ where: { id: listing.id } })).status, "SOLD");
    assert.equal((await checkout(c1, exclusive.id)).status, 409, "No one can buy a sold exclusive");
  });
}

async function cleanup() {
  const orders = await db.order.findMany({ where: { item: { listingId: { in: created.listings } } }, select: { id: true } });
  const orderIds = orders.map((order) => order.id);
  await db.auditLog.deleteMany({ where: { OR: [{ entityId: { in: orderIds } }, { actorId: { in: created.users } }] } });
  await db.order.deleteMany({ where: { id: { in: orderIds } } });
  await db.listing.deleteMany({ where: { id: { in: created.listings } } });
  await db.user.deleteMany({ where: { id: { in: created.users } } });
}

main()
  .then(() => console.log("All payment checks passed."))
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => (env.PAYMENT_TEST_KEEP_DATA === "true" ? Promise.resolve() : cleanup()).finally(() => db.$disconnect()));
