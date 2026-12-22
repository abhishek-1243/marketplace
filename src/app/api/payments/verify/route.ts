import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { confirmOrderPayment } from "@/lib/orders";
import { readJson, sameOrigin } from "@/lib/request";
import { rateLimited } from "@/lib/rate-limit";
import { commerceAllowed, env } from "@/lib/env";

const schema = z.object({ orderId: z.string().cuid() }).strict();
const disabled = () => NextResponse.json({ error: "Payments are not available right now", code: "PAYMENTS_DISABLED" }, { status: 503 });

/**
 * Called when the buyer returns from Cashfree. Confirms with Cashfree's API, never with what the browser reports,
 * and only for the signed-in buyer's own order. The webhook completes the same order if the buyer never returns.
 */
export async function POST(req: NextRequest) {
  if (env.COMMERCE_MODE === "off") return disabled();
  if (!sameOrigin(req)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!commerceAllowed(session.user.email)) return disabled();
  const limited = rateLimited(`verify:${session.user.id}`, 60, 10 * 60 * 1000);
  if (limited) return limited;
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: "Invalid order" }, { status: 400 });
  const order = await prisma.order.findUnique({ where: { id: parsed.data.orderId }, select: { id: true, artistId: true } });
  if (!order || order.artistId !== session.user.id) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  try {
    const result = await confirmOrderPayment(order.id);
    return NextResponse.json({ orderId: result.orderId, status: result.status, attempt: result.attempt }, { status: result.status === "PENDING_PAYMENT" ? 202 : 200 });
  } catch (error) {
    console.error("Payment verification failed", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ orderId: order.id, status: "PENDING_PAYMENT", attempt: "PENDING" }, { status: 202 });
  }
}
