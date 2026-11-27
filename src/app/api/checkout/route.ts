import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateCommission } from "@/lib/utils";
import { licenseSnapshot, renderAgreement } from "@/lib/contracts";
import { createRazorpayOrder } from "@/lib/razorpay";
import { releaseExclusiveReservation } from "@/lib/orders";
import { readJson, requestMetadata, sameOrigin } from "@/lib/request";
import { rateLimited } from "@/lib/rate-limit";
import { env } from "@/lib/env";
import { publicCatalogWhere } from "@/lib/catalog";

const schema = z.object({
  listingId: z.string().cuid(),
  licensePlanId: z.string().cuid(),
  acceptedAgreement: z.literal(true),
});

class CheckoutError extends Error {}

export async function POST(req: NextRequest) {
  if (!env.PAYMENTS_ENABLED) return NextResponse.json({ error: "Payments coming soon", code: "PAYMENTS_DISABLED" }, { status: 503 });
  if (!sameOrigin(req)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const session = await getServerSession(authOptions);
  if (!session?.user.onboardingComplete) return NextResponse.json({ error: "Complete your account first" }, { status: 401 });
  const limited = rateLimited(`checkout:${session.user.id}`, 10, 10 * 60 * 1000);
  if (limited) return limited;
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: "Invalid checkout request" }, { status: 400 });
  const meta = requestMetadata(req);

  let order: { id: string; totalAmount: number; producerAmount: number; listingId: string; payoutAccountId: string };
  try {
    order = await prisma.$transaction(async (tx) => {
    const plan = await tx.beatLicensePlan.findFirst({
      where: {
        id: parsed.data.licensePlanId,
        listingId: parsed.data.listingId,
        active: true,
        beat: { listing: { ...publicCatalogWhere, kind: "BEAT" } },
      },
      include: {
        beat: { include: { listing: { include: { producer: true } } } },
      },
    });
    if (!plan) throw new CheckoutError("Licence is unavailable");
    const listing = plan.beat.listing;
    if (listing.producerId === session.user.id) throw new CheckoutError("You cannot buy your own beat");
    if (!listing.producer.payoutAccountId) throw new CheckoutError("This producer is not ready to receive payments");
    const artist = await tx.user.findUniqueOrThrow({ where: { id: session.user.id } });
    if (!artist.legalName || !listing.producer.legalName) throw new CheckoutError("Legal names are required before checkout");
    const snapshot = licenseSnapshot(plan);
    const amounts = calculateCommission(plan.price);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    const created = await tx.order.create({
      data: {
        artistId: artist.id,
        producerId: listing.producerId,
        totalAmount: plan.price,
        commission: amounts.commission,
        producerAmount: amounts.producerAmount,
        item: { create: { listingId: listing.id, beatLicensePlanId: plan.id, price: plan.price, currency: plan.currency, licenseSnapshot: snapshot } },
        expiresAt,
        payment: { create: { amount: plan.price } },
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
      const reserved = await tx.beat.updateMany({
        where: {
          listingId: listing.id,
          OR: [
            { exclusiveState: "AVAILABLE" },
            { exclusiveState: "RESERVED", exclusiveReservedUntil: { lt: new Date() } },
          ],
        },
        data: {
          exclusiveState: "RESERVED",
          exclusiveOrderId: created.id,
          exclusiveReservedAt: new Date(),
          exclusiveReservedUntil: expiresAt,
        },
      });
      if (reserved.count !== 1) throw new CheckoutError("The exclusive licence is currently reserved or sold");
    }
    return { ...created, listingId: listing.id, payoutAccountId: listing.producer.payoutAccountId };
    });
  } catch (error) {
    if (error instanceof CheckoutError) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error("Checkout validation error", error);
    return NextResponse.json({ error: "Checkout is unavailable. Please try again." }, { status: 500 });
  }

  try {
    const providerOrder = await createRazorpayOrder({
      amountInr: order.totalAmount,
      receipt: order.id,
      notes: { soundfuelOrderId: order.id, listingId: order.listingId },
      transfer: { accountId: order.payoutAccountId, amountInr: order.producerAmount },
    });
    await prisma.order.update({ where: { id: order.id }, data: { providerOrderId: providerOrder.id } });
    return NextResponse.json({
      orderId: order.id,
      providerOrderId: providerOrder.id,
      amountPaise: providerOrder.amount,
      currency: providerOrder.currency,
      keyId: env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      customer: { name: session.user.name, email: session.user.email },
    });
  } catch (error) {
    await releaseExclusiveReservation(order.id);
    console.error("Checkout provider error", error);
    return NextResponse.json({ error: "Payment checkout is temporarily unavailable" }, { status: 502 });
  }
}
