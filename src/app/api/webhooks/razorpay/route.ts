import { NextRequest, NextResponse } from "next/server";
import { PayoutStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { fulfillOrder } from "@/lib/orders";
import { reverseTransfer, verifyWebhookSignature } from "@/lib/razorpay";
import { readText } from "@/lib/request";
import { env } from "@/lib/env";

const MAX_WEBHOOK_BYTES = 1024 * 1024;
const TRANSFER_STATUS: Record<string, PayoutStatus> = {
  "transfer.processed": "PAID",
  "transfer.failed": "FAILED",
  "transfer.reversed": "REVERSED",
};
const NEXT_PAYOUT_STATUS: Record<PayoutStatus, PayoutStatus[]> = {
  PENDING: ["PROCESSING", "PAID", "FAILED", "REVERSED"],
  PROCESSING: ["PAID", "FAILED", "REVERSED"],
  FAILED: ["PAID", "REVERSED"],
  PAID: ["REVERSED"],
  REVERSED: [],
};

type RazorpayPayload = {
  event: string;
  payload?: {
    payment?: { entity?: { id?: string; order_id?: string; method?: string; amount?: number; currency?: string; notes?: { soundfuelOrderId?: string } } };
    order?: { entity?: { id?: string; notes?: { soundfuelOrderId?: string } } };
    refund?: { entity?: { id?: string; payment_id?: string } };
    transfer?: { entity?: { id?: string; status?: string; notes?: { soundfuelOrderId?: string } } };
  };
};

export async function POST(req: NextRequest) {
  if (!env.PAYMENTS_ENABLED) return NextResponse.json({ error: "Payments are disabled", code: "PAYMENTS_DISABLED" }, { status: 503 });
  const rawBody = await readText(req, MAX_WEBHOOK_BYTES).catch(() => null);
  if (rawBody === null) return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  const signature = req.headers.get("x-razorpay-signature");
  const eventId = req.headers.get("x-razorpay-event-id");
  if (!signature || !eventId || !verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }
  if (await prisma.paymentEvent.findUnique({ where: { providerEventId: eventId } })) {
    return NextResponse.json({ ok: true });
  }
  let body: RazorpayPayload;
  try {
    body = JSON.parse(rawBody) as RazorpayPayload;
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
  if (typeof body?.event !== "string") return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  const payment = body.payload?.payment?.entity;
  const providerOrderId = payment?.order_id || body.payload?.order?.entity?.id;

  if (body.event === "payment.captured" && providerOrderId && payment?.id) {
    const order = await prisma.order.findUnique({ where: { providerOrderId }, select: { id: true, totalAmount: true, currency: true } });
    if (order && payment.amount === order.totalAmount * 100 && payment.currency === order.currency) {
      await fulfillOrder({ providerOrderId, providerPaymentId: payment.id, method: payment.method });
    } else {
      console.error("Captured payment does not match a known order amount", { providerOrderId, orderId: order?.id });
    }
  } else if (body.event === "refund.processed") {
    const paymentId = body.payload?.refund?.entity?.payment_id;
    const order = paymentId ? await prisma.order.findFirst({ where: { status: "PAID", payment: { providerPaymentId: paymentId } }, select: { id: true, producerAmount: true, payout: { select: { providerRef: true } } } }) : null;
    if (order) {
      if (!order.payout?.providerRef) throw new Error("Transfer reference is not available for refund reversal");
      await reverseTransfer(order.payout.providerRef, order.producerAmount);
      await prisma.order.update({
        where: { id: order.id },
        data: {
          status: "REFUNDED",
          payment: { update: { status: "REFUNDED" } },
          entitlement: { update: { active: false, revokedAt: new Date() } },
          payout: { update: { status: "REVERSED" } },
        },
      });
    }
  } else if (TRANSFER_STATUS[body.event]) {
    const status = TRANSFER_STATUS[body.event];
    const transfer = body.payload?.transfer?.entity;
    const orderId = transfer?.notes?.soundfuelOrderId;
    if (orderId && transfer?.id) {
      const order = await prisma.order.findUnique({ where: { id: orderId }, select: { producerAmount: true, currency: true, payout: { select: { status: true, providerRef: true } } } });
      if (order && !order.payout) {
        await prisma.payout.create({ data: { orderId, amount: order.producerAmount, currency: order.currency, providerRef: transfer.id, status } });
      } else if (order?.payout) {
        const { payout } = order;
        if (payout.providerRef && payout.providerRef !== transfer.id) {
          console.error("Transfer event does not match the recorded transfer", { orderId });
        } else if (NEXT_PAYOUT_STATUS[payout.status].includes(status)) {
          await prisma.payout.updateMany({ where: { orderId, status: payout.status }, data: { providerRef: transfer.id, status } });
        }
      }
    }
  }

  try {
    await prisma.paymentEvent.create({
      data: { providerEventId: eventId, eventType: body.event, payload: body as Prisma.InputJsonValue },
    });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
  }
  return NextResponse.json({ ok: true });
}
