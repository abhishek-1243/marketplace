import { prisma } from "@/lib/prisma";
import { sendPurchaseEmail } from "@/lib/email";
import { refundRazorpayPayment } from "@/lib/razorpay";

export async function fulfillOrder(input: {
  providerOrderId: string;
  providerPaymentId: string;
  method?: string;
}) {
  const { order: result, reservationLost } = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { providerOrderId: input.providerOrderId },
      include: { item: { include: { listing: true, beatLicensePlan: true } }, artist: true, payment: true },
    });
    if (!order) throw new Error("Order not found");
    if (!order.item) throw new Error("Order item not found");
    if (order.status === "PAID") return { order, reservationLost: false };
    if (order.status === "CANCELLED" && order.payment?.providerPaymentId === input.providerPaymentId) return { order, reservationLost: false };
    if (order.status !== "PENDING_PAYMENT") throw new Error("Order cannot be fulfilled");

    if (order.item.beatLicensePlan?.isExclusive) {
      const held = await tx.beat.updateMany({
        where: { listingId: order.item.listingId, exclusiveOrderId: order.id, exclusiveState: "RESERVED" },
        data: { exclusiveState: "SOLD", exclusiveReservedUntil: null },
      });
      if (held.count !== 1) {
        const cancelled = await tx.order.update({
          where: { id: order.id },
          data: {
            status: "CANCELLED",
            payment: { update: { status: "CAPTURED", providerPaymentId: input.providerPaymentId, method: input.method, capturedAt: new Date() } },
          },
          include: { artist: true, item: { include: { listing: true } } },
        });
        await tx.auditLog.create({
          data: {
            action: "EXCLUSIVE_RESERVATION_LOST",
            entityType: "Order",
            entityId: order.id,
            actorId: order.artistId,
            metadata: { providerPaymentId: input.providerPaymentId },
          },
        });
        return { order: cancelled, reservationLost: true };
      }
      await tx.listing.update({ where: { id: order.item.listingId }, data: { status: "SOLD" } });
    }

    const paid = await tx.order.update({
      where: { id: order.id },
      data: {
        status: "PAID",
        payment: {
          update: {
            status: "CAPTURED",
            providerPaymentId: input.providerPaymentId,
            method: input.method,
            capturedAt: new Date(),
          },
        },
        entitlement: { create: { active: true } },
        payout: {
          upsert: {
            create: { amount: order.producerAmount, currency: order.currency, status: "PROCESSING" },
            update: { status: "PROCESSING" },
          },
        },
      },
      include: { artist: true, item: { include: { listing: true } } },
    });

    await tx.auditLog.create({
      data: {
        action: "ORDER_PAID",
        entityType: "Order",
        entityId: order.id,
        actorId: order.artistId,
        metadata: { providerPaymentId: input.providerPaymentId },
      },
    });
    return { order: paid, reservationLost: false };
  });

  if (reservationLost) {
    await refundRazorpayPayment(input.providerPaymentId, result.totalAmount);
    await prisma.payment.update({ where: { orderId: result.id }, data: { status: "REFUNDED" } });
    return result;
  }
  if (result.status !== "PAID") return result;

  void sendPurchaseEmail({
    to: result.artist.email,
    buyerName: result.artist.displayName,
    beatTitle: result.item!.listing.title,
    orderId: result.id,
  }).catch((error) => console.error("Purchase email failed", error));

  return result;
}

export async function releaseExclusiveReservation(orderId: string) {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { item: { include: { beatLicensePlan: true } } } });
    if (!order || order.status === "PAID") return;
    await tx.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } });
    if (!order.item?.beatLicensePlan?.isExclusive) return;
    await tx.beat.updateMany({
      where: { listingId: order.item.listingId, exclusiveOrderId: order.id, exclusiveState: "RESERVED" },
      data: {
        exclusiveState: "AVAILABLE",
        exclusiveOrderId: null,
        exclusiveReservedAt: null,
        exclusiveReservedUntil: null,
      },
    });
  });
}
