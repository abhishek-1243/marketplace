import "server-only";
import { payoutEligibleAt } from "./commerce-policy";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendPurchaseEmail } from "@/lib/email";
import {
  attemptState, buildRefundRequest, canMovePayout, exclusiveBlocksLicence, findVerifiedPayment, payoutStateForSettlement, refundDefinitelyRejected,
  refundIdFor, refundOutcome, settlementWindow, type PayoutState,
} from "@/lib/cashfree-logic";
import { CashfreeApiError, createCashfreeRefund, fetchCashfreeOrder, fetchCashfreePayments, fetchCashfreeRefund, type CashfreeRefund } from "@/lib/cashfree";
import { advisoryLock } from "@/lib/db-locks";

export async function lockOrderFinance(tx: Prisma.TransactionClient, orderId: string) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { item: true } });
  if (!order.item) throw new Error("Order item missing");
  await lockBeat(tx, order.item.listingId);
  await tx.$queryRaw`SELECT 1 FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
  await advisoryLock(tx, order.producerId);
}

type Fulfilment = { orderId: string; providerPaymentId: string; method?: string };

// Concurrent confirmations of one order queue on its row lock; leave room for that instead of Prisma's 5 s default.
const TX_OPTIONS = { maxWait: 5_000, timeout: 15_000 };

/**
 * Serialises checkout and fulfilment of one beat on its row, so an exclusive reservation and a non-exclusive sale
 * cannot interleave. Take it before any order row lock to keep the lock order consistent.
 */
export async function lockBeat(tx: Prisma.TransactionClient, listingId: string) {
  await tx.$queryRaw`SELECT 1 FROM "Listing" WHERE "id" = ${listingId} FOR UPDATE`;
  await tx.$queryRaw`SELECT 1 FROM "Beat" WHERE "listingId" = ${listingId} FOR UPDATE`;
}

/**
 * Asks Cashfree for the order's payments and fulfils only on a SUCCESS payment whose order ID, amount and currency
 * match what we stored. The browser's report of success is never used.
 */
export async function confirmOrderPayment(orderId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true, status: true, providerOrderId: true, totalAmount: true, currency: true } });
  if (!order) throw new Error("Order not found");
  if (!order.providerOrderId || order.status === "PAID" || order.status === "REFUNDED") return { orderId: order.id, status: order.status, attempt: null };
  const payments = await fetchCashfreePayments(order.providerOrderId);
  const verified = findVerifiedPayment(payments, { providerOrderId: order.providerOrderId, amountInr: order.totalAmount, currency: order.currency });
  if (verified) {
    const result = await fulfillOrder({ orderId: order.id, providerPaymentId: String(verified.cf_payment_id), method: verified.payment_group });
    return { orderId: result.id, status: result.status, attempt: "SUCCESS" as const };
  }
  const attempt = attemptState(payments);
  if (attempt === "FAILED" && order.status === "PENDING_PAYMENT") {
    await prisma.payment.updateMany({ where: { orderId: order.id, status: "CREATED" }, data: { status: "FAILED" } });
  }
  return { orderId: order.id, status: order.status, attempt };
}

/**
 * Marks a verified order paid exactly once. The PENDING_PAYMENT → PAID claim is a conditional update, so duplicate or
 * concurrent confirmations (browser return, webhook retries) cannot create a second entitlement.
 */
export async function fulfillOrder(input: Fulfilment) {
  const { order: result, refundReason } = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: input.orderId }, include: { item: { include: { beatLicensePlan: true } }, payment: true } });
    if (!order?.item) throw new Error("Order not found");
    if (order.status === "PAID" || order.status === "REFUNDED") return { order, refundReason: null };
    if (order.payment?.providerPaymentId === input.providerPaymentId) {
      // Already recorded. A closed order whose automatic refund never started (e.g. Cashfree was unreachable) retries it.
      const retry = order.status === "CANCELLED" && !order.payment.refundStatus;
      return { order, refundReason: retry ? "Order closed before payment completed" : null };
    }
    const captured = { status: "CAPTURED" as const, providerPaymentId: input.providerPaymentId, method: input.method, capturedAt: new Date() };

    await lockBeat(tx, order.item.listingId);
    const claimed = await tx.order.updateMany({ where: { id: order.id, status: "PENDING_PAYMENT" }, data: { status: "PAID" } });
    if (claimed.count !== 1) {
      // Paid after the order was cancelled or expired: keep the money traceable and refund it in full.
      const closed = await tx.order.update({ where: { id: order.id }, data: { payment: { update: captured } } });
      await tx.auditLog.create({ data: { action: "PAYMENT_FOR_CLOSED_ORDER", entityType: "Order", entityId: order.id, actorId: order.artistId, metadata: { providerPaymentId: input.providerPaymentId, status: order.status } } });
      return { order: closed, refundReason: "Order closed before payment completed" };
    }

    if (order.item.beatLicensePlan?.isExclusive) {
      // The agreement lists the non-exclusive licences paid before checkout. One paid since then (possible only after
      // this reservation lapsed) would be missing from it, so the exclusive cannot complete.
      const licensedSince = await tx.order.count({
        where: { id: { not: order.id }, status: "PAID", item: { listingId: order.item.listingId, beatLicensePlan: { isExclusive: false } }, payment: { capturedAt: { gte: order.createdAt } } },
      });
      const held = licensedSince ? { count: 0 } : await tx.beat.updateMany({
        where: { listingId: order.item.listingId, exclusiveOrderId: order.id, exclusiveState: "RESERVED" },
        data: { exclusiveState: "SOLD", exclusiveReservedUntil: null },
      });
      if (held.count !== 1) {
        const cancelled = await tx.order.update({ where: { id: order.id }, data: { status: "CANCELLED", payment: { update: captured } } });
        await tx.auditLog.create({ data: { action: "EXCLUSIVE_RESERVATION_LOST", entityType: "Order", entityId: order.id, actorId: order.artistId, metadata: { providerPaymentId: input.providerPaymentId } } });
        return { order: cancelled, refundReason: "Exclusive licence already sold" };
      }
      await tx.listing.update({ where: { id: order.item.listingId }, data: { status: "SOLD" } });
    } else if (order.item.beatLicensePlan) {
      const beat = await tx.beat.findUnique({ where: { listingId: order.item.listingId }, select: { exclusiveState: true, exclusiveReservedUntil: true } });
      if (beat && exclusiveBlocksLicence(beat)) {
        const cancelled = await tx.order.update({ where: { id: order.id }, data: { status: "CANCELLED", payment: { update: captured } } });
        await tx.auditLog.create({ data: { action: "LICENCE_BLOCKED_BY_EXCLUSIVE", entityType: "Order", entityId: order.id, actorId: order.artistId, metadata: { providerPaymentId: input.providerPaymentId, exclusiveState: beat.exclusiveState } } });
        return { order: cancelled, refundReason: "Beat reserved or sold exclusively" };
      }
    }

    if (order.settlementMode === "MANUAL" && !await tx.agreement.findFirst({ where: { orderId: order.id, acceptedAt: { not: null } } })) throw new Error("Agreement acceptance required");
    const manual = order.settlementMode === "MANUAL";
    const payoutData = { status: manual ? "PENDING" as const : "PROCESSING" as const, eligibleAt: manual ? payoutEligibleAt(captured.capturedAt) : null };
    const paid = await tx.order.update({
      where: { id: order.id },
      data: {
        payment: { update: captured },
        entitlement: { create: { active: true } },
        payout: { upsert: { create: { amount: order.producerAmount, currency: order.currency, ...payoutData }, update: payoutData } },
      },
    });
    await tx.auditLog.create({ data: { action: "ORDER_PAID", entityType: "Order", entityId: order.id, actorId: order.artistId, metadata: { providerPaymentId: input.providerPaymentId } } });
    return { order: paid, refundReason: null };
  }, TX_OPTIONS);

  if (refundReason) {
    await requestRefund(result.id, refundReason);
    return result;
  }
  if (result.status === "PAID") {
    // Guard against a silently failed commit (prisma#17303): fail so the webhook or buyer retry runs again.
    if (!(await prisma.entitlement.findUnique({ where: { orderId: result.id }, select: { id: true } }))) throw new Error("Fulfilment did not commit");
    const details = await prisma.order.findUnique({ where: { id: result.id }, select: { artist: { select: { email: true, displayName: true } }, item: { select: { listing: { select: { title: true } } } } } });
    if (details?.item) void sendPurchaseEmail({ to: details.artist.email, buyerName: details.artist.displayName, beatTitle: details.item.listing.title, orderId: result.id }).catch((error) => console.error("Purchase email failed", error instanceof Error ? error.message : "unknown error"));
  }
  return result;
}

/**
 * Requests a full refund. Access is suspended while the refund is pending and restored if Cashfree rejects it.
 * Each vendor's share, as recorded on the Cashfree order, is taken back from their Easy Split balance.
 */
export async function requestRefund(orderId: string, reason: string, actorId?: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { payment: true } });
  if (!order?.payment?.providerPaymentId || !order.providerOrderId) throw new Error("Order has no captured payment to refund");
  if (order.payment.refundStatus === "PENDING" || order.payment.refundStatus === "SUCCESS") return { refundId: order.payment.refundId, refundStatus: order.payment.refundStatus };
  const remote = await fetchCashfreeOrder(order.providerOrderId);
  const body = buildRefundRequest({ refundId: refundIdFor(order.id), amountInr: order.totalAmount, splits: remote.order_splits ?? [], note: reason });
  const started = await prisma.$transaction(async (tx) => {
    await lockOrderFinance(tx, order.id);
    if (await tx.payout.findFirst({ where: { orderId, status: "PROCESSING", order: { settlementMode: "MANUAL" } } })) throw new Error("Resolve the in-flight manual bank transfer before refunding this order");
    const claimed = await tx.payment.updateMany({
      where: { orderId: order.id, providerPaymentId: { not: null }, OR: [{ refundStatus: null }, { refundStatus: "FAILED" }] },
      data: { refundId: body.refund_id, refundStatus: "PENDING", refundRequestedAt: new Date() },
    });
    if (claimed.count !== 1) return false;
    await tx.entitlement.updateMany({ where: { orderId: order.id }, data: { active: false, revokedAt: new Date() } });
    await tx.auditLog.create({ data: { action: "REFUND_REQUESTED", entityType: "Order", entityId: order.id, actorId: actorId ?? null, metadata: { refundId: body.refund_id, amount: order.totalAmount, refundSplits: body.refund_splits ?? [], reason } } });
    return true;
  }, TX_OPTIONS);
  if (started) {
    try {
      await createCashfreeRefund(order.providerOrderId, body);
      await applyRefund({ refund_id: body.refund_id, order_id: order.providerOrderId });
    } catch (error) {
      // Only a definite rejection restores access. After a timeout or 5xx the refund may exist, so it stays pending
      // until the refund webhook or an admin status check (syncRefund) resolves it.
      if (error instanceof CashfreeApiError && refundDefinitelyRejected(error.status)) await settleRefund(order.id, "FAILED");
      throw error;
    }
  }
  return prisma.payment.findUnique({ where: { orderId: order.id }, select: { refundId: true, refundStatus: true } });
}

/** Re-reads a pending refund from Cashfree; for admins when no refund webhook arrived. */
export async function syncRefund(orderId: string) {
  const payment = await prisma.payment.findUnique({ where: { orderId }, select: { refundId: true, refundStatus: true, order: { select: { providerOrderId: true } } } });
  if (!payment?.refundId || payment.refundStatus !== "PENDING" || !payment.order.providerOrderId) return payment?.refundStatus ?? null;
  try {
    return await applyRefund({ refund_id: payment.refundId, order_id: payment.order.providerOrderId });
  } catch (error) {
    if (!(error instanceof CashfreeApiError && error.status === 404)) throw error;
    // Cashfree never created this refund (the request failed before reaching it).
    await settleRefund(orderId, "FAILED");
    return "FAILED" as const;
  }
}
/** Applies a refund status, re-reading it from Cashfree so a forged or stale notification cannot change state. */
export async function applyRefund(refund: Pick<CashfreeRefund, "refund_id" | "order_id">) {
  const payment = await prisma.payment.findUnique({ where: { refundId: refund.refund_id }, select: { orderId: true, refundStatus: true, order: { select: { providerOrderId: true, totalAmount: true } } } });
  if (!payment || payment.order.providerOrderId !== refund.order_id) return null;
  if (payment.refundStatus === "SUCCESS") return "SUCCESS";
  const current = await fetchCashfreeRefund(refund.order_id, refund.refund_id);
  const outcome = refundOutcome(current.refund_status);
  if (outcome === "SUCCESS" && Math.round(current.refund_amount * 100) !== payment.order.totalAmount * 100) {
    console.error("Refund amount does not match the order total", { orderId: payment.orderId });
    return "PENDING";
  }
  if (outcome !== "PENDING") await settleRefund(payment.orderId, outcome);
  return outcome;
}

async function settleRefund(orderId: string, outcome: "SUCCESS" | "FAILED") {
  await prisma.$transaction(async (tx) => {
    await lockOrderFinance(tx, orderId);
    // Conditional claim: the refund webhook and an admin status check can arrive together; only one settles it.
    const claimed = await tx.payment.updateMany({
      where: { orderId, refundStatus: "PENDING" },
      data: outcome === "SUCCESS" ? { status: "REFUNDED", refundStatus: "SUCCESS", refundedAt: new Date() } : { refundStatus: "FAILED" },
    });
    if (claimed.count !== 1) return;
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { status: true, settlementMode: true, producerAmount: true, payout: { select: { status: true } } } });
    if (outcome === "SUCCESS") {
      if (order.status === "PAID") await tx.order.update({ where: { id: orderId }, data: { status: "REFUNDED" } });
      await tx.entitlement.updateMany({ where: { orderId }, data: { active: false, revokedAt: new Date() } });
      if (order.settlementMode === "MANUAL" && order.payout?.status === "PAID") await tx.payout.update({ where: { orderId }, data: { recoveryDuePaise: order.producerAmount * 100 } });
      else if (order.payout && canMovePayout(order.payout.status, "REVERSED", false)) await tx.payout.update({ where: { orderId }, data: { status: "REVERSED" } });
      await tx.auditLog.create({ data: { action: "ORDER_REFUNDED", entityType: "Order", entityId: orderId, metadata: { producerAdjustment: order.producerAmount } } });
    } else {
      if (order.status === "PAID") await tx.entitlement.updateMany({ where: { orderId }, data: { active: true, revokedAt: null } });
      await tx.auditLog.create({ data: { action: "REFUND_FAILED", entityType: "Order", entityId: orderId } });
    }
  }, TX_OPTIONS);
}

type Settlement = { settlement_id?: string | number; vendor_id?: string; status?: string; utr?: string | null; payment_from?: string | null; payment_till?: string | null };

/**
 * Records an Easy Split vendor settlement and moves the payouts it covers. Settlements are per vendor and cover whole
 * IST days of captured payments; Cashfree's settlement report stays the authoritative per-order record.
 */
export async function applyVendorSettlement(eventType: string, settlement: Settlement, payload: Prisma.InputJsonValue) {
  const state = payoutStateForSettlement(eventType);
  const settlementId = settlement.settlement_id === undefined ? "" : String(settlement.settlement_id);
  if (!state || !settlementId || !settlement.vendor_id) return 0;
  const window = settlementWindow(settlement.payment_from, settlement.payment_till);
  const record = { vendorId: settlement.vendor_id, status: settlement.status ?? eventType, eventType, utr: settlement.utr ?? null, paymentFrom: window?.from ?? null, paymentTill: window?.till ?? null, payload };
  await prisma.vendorSettlement.upsert({ where: { settlementId }, create: { settlementId, ...record }, update: record });

  const payouts = await prisma.payout.findMany({
    where: {
      order: { settlementMode: "LEGACY_SPLIT", producer: { cashfreeVendorId: settlement.vendor_id } },
      // Unsettled payouts in the window, or ones whose earlier settlement failed (Cashfree pays them in a later one).
      OR: [{ providerRef: settlementId }, ...(window ? [{ OR: [{ providerRef: null }, { status: "FAILED" as const }], order: { status: "PAID" as const, payment: { capturedAt: { gte: window.from, lte: window.till } } } }] : [])],
    },
    select: { orderId: true, status: true, providerRef: true },
  });
  let moved = 0;
  for (const payout of payouts) {
    const target: PayoutState = state;
    const same = payout.providerRef === settlementId;
    if (payout.status === target) {
      if (!same) await prisma.payout.updateMany({ where: { orderId: payout.orderId, status: payout.status, providerRef: null }, data: { providerRef: settlementId } });
      continue;
    }
    if (!canMovePayout(payout.status, target, same)) continue;
    const updated = await prisma.payout.updateMany({ where: { orderId: payout.orderId, status: payout.status }, data: { status: target, providerRef: settlementId } });
    moved += updated.count;
  }
  return moved;
}

export async function releaseExclusiveReservation(orderId: string) {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { item: { include: { beatLicensePlan: true } } } });
    if (!order || order.status !== "PENDING_PAYMENT") return;
    await tx.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } });
    if (!order.item?.beatLicensePlan?.isExclusive) return;
    await tx.beat.updateMany({
      where: { listingId: order.item.listingId, exclusiveOrderId: order.id, exclusiveState: "RESERVED" },
      data: { exclusiveState: "AVAILABLE", exclusiveOrderId: null, exclusiveReservedAt: null, exclusiveReservedUntil: null },
    });
  }, TX_OPTIONS);
}
