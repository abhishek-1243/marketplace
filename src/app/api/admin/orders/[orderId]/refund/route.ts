import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readJson, sameOrigin } from "@/lib/request";
import { env } from "@/lib/env";
import { requestRefund } from "@/lib/orders";

const schema = z.object({ reason: z.string().trim().min(3).max(100) }).strict();

/** Admin-initiated full refund. Access is suspended immediately; the refund webhook (or a status check) finalises it. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ orderId: string }> }) {
  if (env.COMMERCE_MODE === "off") return NextResponse.json({ code: "PAYMENTS_DISABLED", error: "Payments are disabled" }, { status: 503 });
  if (!sameOrigin(req)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: "Give a short refund reason (3–100 characters)" }, { status: 400 });
  const { orderId } = await params;
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { status: true, payment: { select: { providerPaymentId: true, refundStatus: true } } } });
  if (!order?.payment?.providerPaymentId) return NextResponse.json({ error: "Order has no captured payment" }, { status: 404 });
  if (order.status !== "PAID" && order.status !== "CANCELLED") return NextResponse.json({ error: `Orders that are ${order.status.toLowerCase()} cannot be refunded` }, { status: 409 });
  try {
    const refund = await requestRefund(orderId, parsed.data.reason, session.user.id);
    return NextResponse.json({ refundId: refund?.refundId, refundStatus: refund?.refundStatus });
  } catch (error) {
    console.error("Refund request failed", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Cashfree did not accept the refund. Access has been restored; try again." }, { status: 502 });
  }
}
