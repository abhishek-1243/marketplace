import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyCashfreeWebhook } from "@/lib/cashfree";
import { isFreshWebhook, webhookEventKey } from "@/lib/cashfree-logic";
import { applyRefund, applyVendorSettlement, confirmOrderPayment } from "@/lib/orders";
import { readText } from "@/lib/request";
import { env } from "@/lib/env";

const MAX_WEBHOOK_BYTES = 1024 * 1024;

type Payload = {
  type?: string;
  data?: {
    order?: { order_id?: string };
    refund?: { refund_id?: string; order_id?: string };
    settlement?: { settlement_id?: string | number; vendor_id?: string; status?: string; utr?: string | null; payment_from?: string | null; payment_till?: string | null };
  };
};

/**
 * Cashfree webhooks (version 2025-01-01). The signature is verified with Cashfree's SDK over the untouched raw body.
 * Each event only triggers a re-check against Cashfree's API, so payloads are never trusted for amounts or status,
 * and every handler is idempotent: duplicate, delayed or out-of-order deliveries produce one outcome.
 */
export async function POST(req: NextRequest) {
  if (!env.CASHFREE_CLIENT_ID || !env.CASHFREE_CLIENT_SECRET) return NextResponse.json({ error: "Payment credentials unavailable" }, { status: 503 });
  const rawBody = await readText(req, MAX_WEBHOOK_BYTES).catch(() => null);
  if (rawBody === null) return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  const signature = req.headers.get("x-webhook-signature");
  const timestamp = req.headers.get("x-webhook-timestamp");
  const body = signature && timestamp ? verifyCashfreeWebhook(signature, rawBody, timestamp) as Payload | null : null;
  if (!body) return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  if (!isFreshWebhook(timestamp)) return NextResponse.json({ error: "Stale webhook" }, { status: 400 });
  if (typeof body.type !== "string") return NextResponse.json({ error: "Invalid payload" }, { status: 400 });

  const eventKey = webhookEventKey(req.headers.get("x-idempotency-key"), rawBody);
  if (await prisma.paymentEvent.findUnique({ where: { providerEventId: eventKey }, select: { id: true } })) return NextResponse.json({ ok: true });

  try {
    switch (body.type) {
      case "PAYMENT_SUCCESS_WEBHOOK":
      case "PAYMENT_FAILED_WEBHOOK":
      case "PAYMENT_USER_DROPPED_WEBHOOK": {
        const providerOrderId = body.data?.order?.order_id;
        const order = providerOrderId ? await prisma.order.findUnique({ where: { providerOrderId }, select: { id: true } }) : null;
        if (order) await confirmOrderPayment(order.id);
        break;
      }
      case "REFUND_STATUS_WEBHOOK": {
        const refund = body.data?.refund;
        if (refund?.refund_id && refund.order_id) await applyRefund({ refund_id: refund.refund_id, order_id: refund.order_id });
        break;
      }
      case "VENDOR_SETTLEMENT_INITIATED":
      case "VENDOR_SETTLEMENT_SUCCESS":
      case "VENDOR_SETTLEMENT_FAILED":
      case "VENDOR_SETTLEMENT_REVERSED":
        if (body.data?.settlement) await applyVendorSettlement(body.type, body.data.settlement, body.data.settlement as Prisma.InputJsonValue);
        break;
    }
  } catch (error) {
    // Not recorded as processed, so Cashfree's retry runs the (idempotent) handler again.
    console.error("Cashfree webhook processing failed", body.type, error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }

  try {
    await prisma.paymentEvent.create({ data: { providerEventId: eventKey, eventType: body.type, payload: body as Prisma.InputJsonValue } });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
  }
  return NextResponse.json({ ok: true });
}
