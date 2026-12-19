import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendPurchaseEmail } from "@/lib/email";
import {
  attemptState, buildRefundRequest, canMovePayout, findVerifiedPayment, payoutStateForSettlement, refundOutcome,
  settlementWindow, type PayoutState,
} from "@/lib/cashfree-logic";
import { createCashfreeRefund, fetchCashfreePayments, fetchCashfreeRefund, type CashfreeRefund } from "@/lib/cashfree";

type Fulfilment = { orderId: string; providerPaymentId: string; method?: string };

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
    if (order.payment?.providerPaymentId === input.providerPaymentId) return { order, refundReason: null };
    const captured = { status: "CAPTURED" as const, providerPaymentId: input.providerPaymentId, method: input.method, capturedAt: new Date() };

    const claimed = await tx.order.updateMany({ where: { id: order.id, status: "PENDING_PAYMENT" }, data: { status: "PAID" } });
    if (claimed.count !== 1) {
      // Paid after the order was cancelled or expired: keep the money traceable and refund it in full.
      const closed = await tx.order.update({ where: { id: order.id }, data: { payment: { update: captured } } });
      await tx.auditLog.create({ data: { action: "PAYMENT_FOR_CLOSED_ORDER", entityType: "Order", entityId: order.id, actorId: order.artistId, metadata: { providerPaymentId: input.providerPaymentId, status: order.status } } });
      return { order: closed, refundReason: "Order closed before payment completed" };
    }

    if (order.item.beatLicensePlan?.isExclusive) {
      const held = await tx.beat.updateMany({
        where: { listingId: order.item.listingId, exclusiveOrderId: order.id, exclusiveState: "RESERVED" },
        data: { exclusiveState: "SOLD", exclusiveReservedUntil: null },
      });
      if (held.count !== 1) {
        const cancelled = await tx.order.update({ where: { id: order.id }, data: { status: "CANCELLED", payment: { update: captured } } });
        await tx.auditLog.create({ data: { action: "EXCLUSIVE_RESERVATION_LOST", entityType: "Order", entityId: order.id, actorId: order.artistId, metadata: { providerPaymentId: input.providerPaymentId } } });
        return { order: cancelled, refundReason: "Exclusive licence already sold" };
      }
      await tx.listing.update({ where: { id: order.item.listingId }, data: { status: "SOLD" } });
    }

    const paid = await tx.order.update({
      where: { id: order.id },
      data: {
        payment: { update: captured },
        entitlement: { create: { active: true } },
        payout: { upsert: { create: { amount: order.producerAmount, currency: order.currency, status: "PROCESSING" }, update: { status: "PROCESSING" } } },
      },
    });
    await tx.auditLog.create({ data: { action: "ORDER_PAID", entityType: "Order", entityId: order.id, actorId: order.artistId, metadata: { providerPaymentId: input.providerPaymentId } } });
    return { order: paid, refundReason: null };
  });

  if (refundReason) {
    await requestRefund(result.id, refundReason);
    return result;
  }
  if (result.status === "PAID") {
    const details = await prisma.order.findUnique({ where: { id: result.id }, select: { artist: { select: { email: true, displayName: true } }, item: { select: { listing: { select: { title: true } } } } } });
    if (details?.item) void sendPurchaseEmail({ to: details.artist.email, buyerName: details.artist.displayName, beatTitle: details.item.listing.title, orderId: result.id }).catch((error) => console.error("Purchase email failed", error instanceof Error ? error.message : "unknown error"));
  }
  return result;
}

/**
 * Requests a full refund once. Access is suspended while the refund is pending and restored if Cashfree rejects it.
 * The producer's share is taken back from their Easy Split vendor balance through refund_splits.
 */
export async function requestRefund(orderId: string, reason: string, actorId?: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { payment: true, producer: { select: { cashfreeVendorId: true } } } });
  if (!order?.payment?.providerPaymentId || !order.providerOrderId) throw new Error("Order has no captured payment to refund");
  const body = buildRefundRequest({ orderId: order.id, amountInr: order.totalAmount, producerAmountInr: order.producerAmount, vendorId: order.producer.cashfreeVendorId, note: reason });
  const started = await prisma.$transaction(async (tx) => {
    const claimed = await tx.payment.updateMany({
      where: { orderId: order.id, providerPaymentId: { not: null }, OR: [{ refundStatus: null }, { refundStatus: "FAILED" }] },
      data: { refundId: body.refund_id, refundStatus: "PENDING", refundRequestedAt: new Date() },
    });
    if (claimed.count !== 1) return false;
    await tx.entitlement.updateMany({ where: { orderId: order.id }, data: { active: false, revokedAt: new Date() } });
    await tx.auditLog.create({ data: { action: "REFUND_REQUESTED", entityType: "Order", entityId: order.id, actorId: actorId ?? null, metadata: { refundId: body.refund_id, amount: order.totalAmount, producerAdjustment: order.producerAmount, reason } } });
    return true;
  });
  if (!started) return prisma.payment.findUnique({ where: { orderId: order.id }, select: { refundId: true, refundStatus: true } });
  try {
    const refund = await createCashfreeRefund(order.providerOrderId, body);
    await applyRefund(refund);
  } catch (error) {
    await settleRefund(order.id, "FAILED");
    throw error;
  }
  return prisma.payment.findUnique({ where: { orderId: order.id }, select: { refundId: true, refundStatus: true } });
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
    const order = await tx.order.findUnique({ where: { id: orderId }, select: { status: true, producerAmount: true, payment: { select: { refundStatus: true } }, payout: { select: { status: true } } } });
    if (!order || order.payment?.refundStatus !== "PENDING") return;
    if (outcome === "SUCCESS") {
      await tx.payment.update({ where: { orderId }, data: { status: "REFUNDED", refundStatus: "SUCCESS", refundedAt: new Date() } });
      if (order.status === "PAID") await tx.order.update({ where: { id: orderId }, data: { status: "REFUNDED" } });
      await tx.entitlement.updateMany({ where: { orderId }, data: { active: false, revokedAt: new Date() } });
      if (order.payout && canMovePayout(order.payout.status, "REVERSED", false)) await tx.payout.update({ where: { orderId }, data: { status: "REVERSED" } });
      await tx.auditLog.create({ data: { action: "ORDER_REFUNDED", entityType: "Order", entityId: orderId, metadata: { producerAdjustment: order.producerAmount } } });
    } else {
      await tx.payment.update({ where: { orderId }, data: { refundStatus: "FAILED" } });
      if (order.status === "PAID") await tx.entitlement.updateMany({ where: { orderId }, data: { active: true, revokedAt: null } });
      await tx.auditLog.create({ data: { action: "REFUND_FAILED", entityType: "Order", entityId: orderId } });
    }
  });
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
      order: { producer: { cashfreeVendorId: settlement.vendor_id } },
      OR: [{ providerRef: settlementId }, ...(window ? [{ providerRef: null, order: { status: "PAID" as const, payment: { capturedAt: { gte: window.from, lte: window.till } } } }] : [])],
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
  });
}
