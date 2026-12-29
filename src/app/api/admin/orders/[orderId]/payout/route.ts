import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readJson, sameOrigin } from "@/lib/request";
import { lockOrderFinance } from "@/lib/orders";
import { canStartManualPayout, validateTransfer } from "@/lib/manual-payout";
import { producerReady, payoutNetPaise } from "@/lib/commerce-policy";
const schema = z.object({
  action: z.enum(["start", "paid", "failed", "hold", "release", "recover", "chargeback"]),
  reference: z.string().trim().min(3).max(100).optional(),
  note: z.string().trim().min(5).max(600),
  withheldPaise: z.number().int().nonnegative().default(0),
  paidPaise: z.number().int().nonnegative().optional(),
});
export async function POST(req: NextRequest, { params }: { params: Promise<{ orderId: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "ADMIN") return NextResponse.json({ error: "Admin required" }, { status: 403 });
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: "Select an action and enter a reconciliation note" }, { status: 400 });
  const { orderId } = await params;
  const input = parsed.data;
  try {
    await prisma.$transaction(async tx => {
      await lockOrderFinance(tx, orderId);
      const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { payout: true, producer: true, payment: true } });
      const p = order.payout;
      if (!p || order.settlementMode !== "MANUAL") throw new Error("Not a manual-settlement order");
      if (input.action === "start") {
        if (!producerReady(order.producer) || !canStartManualPayout(p, { ...order, refundStatus: order.payment?.refundStatus }, new Date())) throw new Error("Not eligible: check review window, verification, refund and holds");
        if (await tx.payout.count({ where: { recoveryDuePaise: { gt: 0 }, order: { producerId: order.producerId } } })) throw new Error("Resolve this producer's refund recoveries before another payout");
        const net = payoutNetPaise(p.amount, input.withheldPaise);
        if (!net) throw new Error("A zero-net settlement requires separate tax reconciliation; do not initiate a bank transfer");
        await tx.payout.update({ where: { orderId }, data: { status: "PROCESSING", withheldPaise: input.withheldPaise, paidPaise: null } });
      } else if (input.action === "paid") {
        if (p.status !== "PROCESSING" || !input.reference || input.paidPaise === undefined) throw new Error("Start the payout first, then record the actual completed bank transfer");
        validateTransfer(p.amount, p.withheldPaise, input.paidPaise);
        await tx.payout.update({ where: { orderId }, data: { status: "PAID", manualTransferRef: input.reference.toUpperCase(), paidPaise: input.paidPaise, paidAt: new Date(), ...(order.status === "REFUNDED" ? { recoveryDuePaise: p.amount * 100 } : {}) } });
      } else if (input.action === "failed") {
        if (p.status !== "PROCESSING") throw new Error("Only an in-flight transfer can be marked failed");
        await tx.payout.update({ where: { orderId }, data: { status: order.status === "REFUNDED" ? "REVERSED" : "FAILED", ...(order.status === "REFUNDED" ? { recoveryDuePaise: 0 } : {}) } });
      } else if (input.action === "chargeback") {
        if (order.status !== "PAID" || !input.reference || input.paidPaise !== order.totalAmount * 100 || order.payment?.refundStatus === "PENDING") throw new Error("Reconcile pending refunds first. Confirm a final full chargeback in Cashfree/bank records and enter the full buyer payment");
        // This records a bank/provider reversal already completed externally. It NEVER sends a second refund.
        await tx.order.update({ where: { id: orderId }, data: { status: "REFUNDED" } });
        await tx.payment.update({ where: { orderId }, data: { status: "REFUNDED", refundStatus: "SUCCESS", refundedAt: new Date() } });
        await tx.entitlement.updateMany({ where: { orderId }, data: { active: false, revokedAt: new Date() } });
        if (p.status === "PAID" || p.status === "PROCESSING") await tx.payout.update({ where: { orderId }, data: { recoveryDuePaise: p.amount * 100 } });
        else await tx.payout.update({ where: { orderId }, data: { status: "REVERSED", recoveryDuePaise: 0 } });
      } else if (input.action === "hold" || input.action === "release") {
        if (!["PENDING", "FAILED"].includes(p.status)) throw new Error("Only unpaid transfers can be held or released");
        await tx.payout.update({ where: { orderId }, data: { holdReason: input.action === "hold" ? input.note : null } });
      } else {
        if (p.recoveryDuePaise <= 0 || !input.reference || input.paidPaise !== p.recoveryDuePaise) throw new Error("Record the full recovery received with its bank reference; do not clear an unpaid recovery");
        if (await tx.auditLog.findFirst({ where: { action: "MANUAL_PAYOUT_RECOVERY", metadata: { path: ["reference"], equals: input.reference.toUpperCase() } } })) throw new Error("Recovery reference already recorded");
        await tx.payout.update({ where: { orderId }, data: { recoveryDuePaise: 0 } });
      }
      await tx.auditLog.create({ data: { actorId: session.user.id, action: input.action === "recover" ? "MANUAL_PAYOUT_RECOVERY" : "MANUAL_PAYOUT_" + input.action.toUpperCase(), entityType: "Order", entityId: orderId, metadata: { ...input, reference: input.reference?.toUpperCase() ?? null, previousStatus: p.status, grossAmount: p.amount, priorRecoveryPaise: p.recoveryDuePaise, verificationReference: order.producer.payoutAccountId } } });
    }, { maxWait: 5000, timeout: 15000 });
    return NextResponse.json({ ok: true });
  } catch (e) { console.error("Manual payout failed", e instanceof Error ? e.message : "unknown"); return NextResponse.json({ error: "Payout action refused. Check status, amount, duplicate reference, verification and holds. No transfer is sent by this button." }, { status: 409 }); }
}
