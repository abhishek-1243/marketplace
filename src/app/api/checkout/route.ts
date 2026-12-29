import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createCashfreeOrder, fetchCashfreeOrder } from "@/lib/cashfree";
import { buildCreateOrderRequest, normaliseIndianMobile, exclusiveBlocksLicence } from "@/lib/cashfree-logic";
import { COMMERCE_TERMS_VERSION, producerReady, LICENCE_VERSION } from "@/lib/commerce-policy";
import { lockBeat } from "@/lib/orders";
import { readJson, requestMetadata, sameOrigin } from "@/lib/request";
import { rateLimited } from "@/lib/rate-limit";
import { commerceAllowed, env } from "@/lib/env";
import { legalLaunchReady } from "@/lib/legal-config";

const schema = z.object({ orderId: z.string().cuid(), agreementHash: z.string().regex(/^[a-f0-9]{64}$/), acceptedAgreement: z.literal(true), phone: z.string().max(30) });
export async function POST(req: NextRequest) {
  if (env.COMMERCE_MODE === "off") return NextResponse.json({ error: "Payments are not available", code: "PAYMENTS_DISABLED" }, { status: 503 });
  if (!sameOrigin(req)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const session = await getServerSession(authOptions);
  if (!session?.user.onboardingComplete) return NextResponse.json({ error: "Sign in and complete your profile" }, { status: 401 });
  if (!commerceAllowed(session.user.email) || !legalLaunchReady()) return NextResponse.json({ error: "Payments are not available", code: "PAYMENTS_DISABLED" }, { status: 503 });
  const limited = rateLimited(`pay:${session.user.id}`, 10, 600_000);
  if (limited) return limited;
  const input = schema.safeParse(await readJson(req));
  if (!input.success) return NextResponse.json({ error: "Review and accept the full agreement first" }, { status: 400 });
  const phone = normaliseIndianMobile(input.data.phone);
  if (!phone) return NextResponse.json({ error: "Enter a valid Indian mobile number" }, { status: 400 });
  const meta = requestMetadata(req);
  try {
    const order = await prisma.$transaction(async tx => {
      const initial = await tx.order.findFirst({ where: { id: input.data.orderId, artistId: session.user.id }, include: { item: true } });
      if (!initial?.item) throw new Error("Order unavailable");
      await lockBeat(tx, initial.item.listingId);
      await tx.$queryRaw`SELECT 1 FROM "Order" WHERE "id" = ${initial.id} FOR UPDATE`;
      const current = await tx.order.findUniqueOrThrow({ where: { id: initial.id }, include: { agreement: true, artist: true, producer: true, item: { include: { listing: true, beatLicensePlan: { include: { beat: true } } } } } });
      if (current.status !== "PENDING_PAYMENT" || current.expiresAt <= new Date() || current.settlementMode !== "MANUAL") throw new Error("Order expired or no longer payable");
      if (!current.agreement || current.agreement.contentHash !== input.data.agreementHash || current.agreement.templateVersion !== LICENCE_VERSION) throw new Error("Agreement changed");
      if (current.artist.termsVersion !== COMMERCE_TERMS_VERSION || !producerReady(current.producer)) throw new Error("Current terms and seller verification required");
      const listing = current.item!.listing;
      if (listing.status !== "PUBLISHED" || listing.rightsStatus !== "DECLARED" || listing.aiDisclosure === "GENERATED") throw new Error("Listing unavailable");
      const plan = current.item!.beatLicensePlan;
      if (plan?.isExclusive && (plan.beat.exclusiveOrderId !== current.id || plan.beat.exclusiveState !== "RESERVED")) throw new Error("Exclusive reservation lost");
      if (plan && !plan.isExclusive && exclusiveBlocksLicence(plan.beat)) throw new Error("Beat reserved or sold exclusively");
      if (!current.agreement.acceptedAt) {
        await tx.agreement.update({ where: { orderId: current.id }, data: { acceptedAt: new Date(), acceptedIp: meta.ip, acceptedUserAgent: meta.userAgent } });
        await tx.auditLog.create({ data: { actorId: session.user.id, action: "LICENCE_ACCEPTED", entityType: "Order", entityId: current.id, metadata: { hash: current.agreement.contentHash, version: LICENCE_VERSION } } });
      }
      await tx.user.update({ where: { id: session.user.id }, data: { phone } });
      await tx.order.update({ where: { id: current.id }, data: { providerOrderId: current.id } });
      return current;
    }, { maxWait: 5000, timeout: 15000 });
    if (!await prisma.agreement.findFirst({ where: { orderId: order.id, acceptedAt: { not: null }, contentHash: input.data.agreementHash } })) throw new Error("Acceptance could not be saved");
    const request = buildCreateOrderRequest({ orderId: order.id, amountInr: order.totalAmount, customer: { id: session.user.id, name: order.artist.legalName!, email: order.artist.email, phone }, returnUrl: `${env.APP_URL}/checkout/complete?order_id={order_id}`, expiresAt: order.expiresAt, listingId: order.item!.listingId });
    // Unique provider order IDs make retries reuse the same payment, including after ambiguous timeouts.
    let remote;
    try { remote = await createCashfreeOrder(request); }
    catch { remote = await fetchCashfreeOrder(order.id); }
    if (remote.order_id !== order.id || !remote.payment_session_id || remote.order_currency !== "INR" || Math.round(remote.order_amount * 100) !== order.totalAmount * 100 || remote.order_splits?.length) throw new Error("Payment order mismatch");
    await prisma.order.update({ where: { id: order.id }, data: { providerOrderId: remote.order_id } });
    return NextResponse.json({ orderId: order.id, paymentSessionId: remote.payment_session_id, mode: env.CASHFREE_ENVIRONMENT });
  } catch (error) {
    console.error("Checkout unavailable", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "Checkout could not complete. Review a fresh agreement or contact support; do not pay outside checkout." }, { status: 409 });
  }
}
