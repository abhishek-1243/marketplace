import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateCommission } from "@/lib/utils";
import { licenseSnapshot, renderAgreement } from "@/lib/contracts";
import { createCashfreeOrder } from "@/lib/cashfree";
import { buildCreateOrderRequest, normaliseIndianMobile, ORDER_LIFETIME_MS } from "@/lib/cashfree-logic";
import { releaseExclusiveReservation } from "@/lib/orders";
import { readJson, requestMetadata, sameOrigin } from "@/lib/request";
import { rateLimited } from "@/lib/rate-limit";
import { commerceAllowed, env } from "@/lib/env";
import { publicCatalogWhere } from "@/lib/catalog";

const schema = z.object({
  listingId: z.string().cuid(),
  licensePlanId: z.string().cuid(),
  acceptedAgreement: z.literal(true),
  phone: z.string().trim().max(20).optional(),
});

class CheckoutError extends Error {}

const disabled = () => NextResponse.json({ error: "Payments coming soon", code: "PAYMENTS_DISABLED" }, { status: 503 });

export async function POST(req: NextRequest) {
  if (env.COMMERCE_MODE === "off") return disabled();
  if (!sameOrigin(req)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const session = await getServerSession(authOptions);
  if (!commerceAllowed(session?.user.email)) return disabled();
  if (!session?.user.onboardingComplete) return NextResponse.json({ error: "Complete your account first" }, { status: 401 });
  const limited = rateLimited(`checkout:${session.user.id}`, 10, 10 * 60 * 1000);
  if (limited) return limited;
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: "Invalid checkout request" }, { status: 400 });
  const meta = requestMetadata(req);

  let order: { id: string; totalAmount: number; producerAmount: number; listingId: string; vendorId: string; expiresAt: Date; buyer: { name: string; email: string; phone: string } };
  try {
    order = await prisma.$transaction(async (tx) => {
      // Prices always come from the stored licence plan, never from the request.
      const plan = await tx.beatLicensePlan.findFirst({
        where: { id: parsed.data.licensePlanId, listingId: parsed.data.listingId, active: true, beat: { listing: { ...publicCatalogWhere, kind: "BEAT" } } },
        include: { beat: { include: { listing: { include: { producer: true } } } } },
      });
      if (!plan) throw new CheckoutError("Licence is unavailable");
      const listing = plan.beat.listing;
      if (listing.producerId === session.user.id) throw new CheckoutError("You cannot buy your own beat");
      if (!listing.producer.cashfreeVendorId) throw new CheckoutError("This producer is not ready to receive payments");
      if (plan.currency !== "INR") throw new CheckoutError("This licence is not priced in INR");
      const artist = await tx.user.findUniqueOrThrow({ where: { id: session.user.id } });
      if (!artist.legalName || !listing.producer.legalName) throw new CheckoutError("Legal names are required before checkout");
      const phone = normaliseIndianMobile(parsed.data.phone || artist.phone);
      if (!phone) throw new CheckoutError("Add a 10-digit Indian mobile number for payment receipts");
      if (phone !== artist.phone) await tx.user.update({ where: { id: artist.id }, data: { phone } });
      const snapshot = licenseSnapshot(plan);
      const amounts = calculateCommission(plan.price);
      const expiresAt = new Date(Date.now() + ORDER_LIFETIME_MS);
      const created = await tx.order.create({
        data: {
          artistId: artist.id,
          producerId: listing.producerId,
          totalAmount: plan.price,
          commission: amounts.commission,
          producerAmount: amounts.producerAmount,
          item: { create: { listingId: listing.id, beatLicensePlanId: plan.id, price: plan.price, currency: plan.currency, licenseSnapshot: snapshot } },
          expiresAt,
          payment: { create: { amount: plan.price, provider: "CASHFREE" } },
        },
      });
      // An exclusive licence discloses the non-exclusive licences already sold (names and dates only; no contact details).
      const priorLicences = plan.isExclusive
        ? (await tx.order.findMany({
            where: { status: "PAID", item: { listingId: listing.id, beatLicensePlan: { isExclusive: false } } },
            select: { agreement: { select: { artistLegalName: true } }, item: { select: { beatLicensePlan: { select: { type: true, termMonths: true } } } }, payment: { select: { capturedAt: true } }, createdAt: true },
            orderBy: { createdAt: "asc" },
          })).map((prior) => {
            const effective = prior.payment?.capturedAt ?? prior.createdAt;
            const months = prior.item?.beatLicensePlan?.termMonths;
            const expires = months ? new Date(effective) : null;
            expires?.setMonth(expires.getMonth() + months!);
            return { licensee: prior.agreement?.artistLegalName ?? "Licensee", tier: prior.item?.beatLicensePlan?.type ?? "Non-exclusive", effective, expires };
          })
        : [];
      const agreement = renderAgreement({
        orderId: created.id,
        beatTitle: listing.title,
        buyerName: artist.legalName,
        producerName: listing.producer.legalName,
        producerDisplayName: listing.producer.displayName,
        sampleDisclosure: listing.sampleDisclosure,
        aiDisclosure: listing.aiDisclosure,
        snapshot,
        priorLicences,
      });
      await tx.agreement.create({
        data: {
          orderId: created.id,
          templateVersion: snapshot.templateVersion,
          content: agreement.content,
          contentHash: agreement.hash,
          artistLegalName: artist.legalName,
          producerLegalName: listing.producer.legalName,
          acceptedAt: new Date(),
          acceptedIp: meta.ip,
          acceptedUserAgent: meta.userAgent,
        },
      });

      if (plan.isExclusive) {
        // One conditional update per beat: of two simultaneous buyers, only one can hold the reservation.
        const reserved = await tx.beat.updateMany({
          where: { listingId: listing.id, OR: [{ exclusiveState: "AVAILABLE" }, { exclusiveState: "RESERVED", exclusiveReservedUntil: { lt: new Date() } }] },
          data: { exclusiveState: "RESERVED", exclusiveOrderId: created.id, exclusiveReservedAt: new Date(), exclusiveReservedUntil: expiresAt },
        });
        if (reserved.count !== 1) throw new CheckoutError("The exclusive licence is currently reserved or sold");
      }
      return { ...created, listingId: listing.id, vendorId: listing.producer.cashfreeVendorId, expiresAt, buyer: { name: artist.legalName, email: artist.email, phone } };
    });
  } catch (error) {
    if (error instanceof CheckoutError) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error("Checkout validation error", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Checkout is unavailable. Please try again." }, { status: 500 });
  }

  try {
    const providerOrder = await createCashfreeOrder(buildCreateOrderRequest({
      orderId: order.id,
      amountInr: order.totalAmount,
      producerAmountInr: order.producerAmount,
      vendorId: order.vendorId,
      customer: { id: session.user.id, ...order.buyer },
      returnUrl: `${env.APP_URL}/checkout/complete?order_id={order_id}`,
      expiresAt: order.expiresAt,
      listingId: order.listingId,
    }));
    if (providerOrder.order_id !== order.id || !providerOrder.payment_session_id || Math.round(providerOrder.order_amount * 100) !== order.totalAmount * 100) {
      throw new Error("Cashfree returned an order that does not match");
    }
    await prisma.order.update({ where: { id: order.id }, data: { providerOrderId: providerOrder.order_id } });
    return NextResponse.json({ orderId: order.id, paymentSessionId: providerOrder.payment_session_id, mode: env.CASHFREE_ENVIRONMENT });
  } catch (error) {
    await releaseExclusiveReservation(order.id);
    console.error("Checkout provider error", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Payment checkout is temporarily unavailable" }, { status: 502 });
  }
}
