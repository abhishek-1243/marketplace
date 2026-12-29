import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateCommission } from "@/lib/utils";
import { licenseSnapshot, renderAgreement, renderSoundPackAgreement } from "@/lib/contracts";
import { COMMERCE_TERMS_VERSION, LICENCE_VERSION, producerReady } from "@/lib/commerce-policy";
import { legalLaunchReady } from "@/lib/legal-config";
import { exclusiveBlocksLicence, normaliseIndianMobile, ORDER_LIFETIME_MS } from "@/lib/cashfree-logic";
import { lockBeat } from "@/lib/orders";
import { readJson, requestMetadata, sameOrigin } from "@/lib/request";
import { rateLimited } from "@/lib/rate-limit";
import { commerceAllowed, env } from "@/lib/env";
import { publicCatalogWhere } from "@/lib/catalog";

const schema = z.object({
  listingId: z.string().cuid(),
  licensePlanId: z.string().cuid(),
  kind: z.enum(["BEAT", "SOUND_PACK"]).default("BEAT"),
  phone: z.string().trim().max(20).optional(),
});

class CheckoutError extends Error {}

const disabled = () => NextResponse.json({ error: "Payments are not available right now", code: "PAYMENTS_DISABLED" }, { status: 503 });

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
  if (env.PLATFORM_COMMISSION_BPS !== 1500) return NextResponse.json({ error: "Commission must match the published 15% schedule" }, { status: 503 });

  if (!legalLaunchReady()) return NextResponse.json({ error: "Operator details and effective legal documents are required before checkout" }, { status: 503 });
  let order: { id: string; totalAmount: number; producerAmount: number; listingId: string; expiresAt: Date; buyer: { name: string; email: string; phone: string } };
  try {
    order = await prisma.$transaction(async (tx) => {
      await lockBeat(tx, parsed.data.listingId);
      if (parsed.data.kind === "SOUND_PACK") {
        const plan = await tx.soundPackLicensePlan.findFirst({ where: { id: parsed.data.licensePlanId, listingId: parsed.data.listingId, active: true, currency: "INR", soundPack: { listing: { ...publicCatalogWhere, kind: "SOUND_PACK" } } }, include: { soundPack: { include: { listing: { include: { producer: true, assets: true } } } } } });
        if (!plan) throw new CheckoutError("Pack licence unavailable");
        const listing = plan.soundPack.listing;
        const artist = await tx.user.findUniqueOrThrow({ where: { id: session.user.id } });
        if (listing.producerId === artist.id || !artist.legalName || !listing.producer.legalName || !producerReady(listing.producer) || artistTermsRequired(artist.termsVersion)) throw new CheckoutError("Complete current terms and seller verification first");
        const pack = listing.assets.find(a => a.type === "PACK");
        if (!pack) throw new CheckoutError("Pack files unavailable");
        const amounts = calculateCommission(plan.price);
        const expiresAt = new Date(Date.now() + ORDER_LIFETIME_MS);
        const snapshot = { kind: "SOUND_PACK", files: { pack: true }, assets: { PACK: pack.objectKey }, plan, seller: { name: listing.producer.legalName, address: listing.producer.businessAddress, email: listing.producer.sellerEmail, phone: listing.producer.sellerPhone } };
        const created = await tx.order.create({ data: { artistId: artist.id, producerId: listing.producerId, totalAmount: plan.price, ...amounts, settlementMode: "MANUAL", expiresAt, item: { create: { listingId: listing.id, soundPackLicensePlanId: plan.id, price: plan.price, currency: "INR", licenseSnapshot: JSON.parse(JSON.stringify(snapshot)) } }, payment: { create: { amount: plan.price, provider: "CASHFREE" } } } });
        const agreement = renderSoundPackAgreement({ orderId: created.id, buyerName: artist.legalName, producerName: listing.producer.legalName, producerDisplayName: listing.producer.displayName, packTitle: listing.title, sampleCount: plan.soundPack.sampleCount, sampleDisclosure: listing.sampleDisclosure, aiDisclosure: listing.aiDisclosure, plan });
        await tx.agreement.create({ data: { orderId: created.id, templateVersion: LICENCE_VERSION, content: agreement.content, contentHash: agreement.hash, artistLegalName: artist.legalName, producerLegalName: listing.producer.legalName, acceptedAt: null } });
        return { ...created, listingId: listing.id, buyer: { name: artist.legalName, email: artist.email, phone: artist.phone ?? "" } };
      }
      // Prices always come from the stored licence plan, never from the request.
      const plan = await tx.beatLicensePlan.findFirst({
        where: { id: parsed.data.licensePlanId, listingId: parsed.data.listingId, active: true, beat: { listing: { ...publicCatalogWhere, kind: "BEAT" } } },
        include: { beat: { include: { listing: { include: { producer: true, assets: true } } } } },
      });
      if (!plan) throw new CheckoutError("Licence is unavailable");
      const listing = plan.beat.listing;
      if (listing.producerId === session.user.id) throw new CheckoutError("You cannot buy your own beat");
      if (!plan.isExclusive && exclusiveBlocksLicence(plan.beat)) throw new CheckoutError("This beat is being sold exclusively. Licences are unavailable for now.");
      if (!producerReady(listing.producer)) throw new CheckoutError("The producer must complete seller verification and accept the current payout terms");
      if (plan.isExclusive && !listing.priorLicenceDisclosure?.trim()) throw new CheckoutError("The producer must disclose prior off-platform licences before an exclusive sale");
      if (artistTermsRequired(listing.producer.termsVersion)) throw new CheckoutError("The producer must accept the current marketplace terms");
      if (plan.currency !== "INR") throw new CheckoutError("This licence is not priced in INR");
      const artist = await tx.user.findUniqueOrThrow({ where: { id: session.user.id } });
      if (artistTermsRequired(artist.termsVersion)) throw new CheckoutError("Accept the current marketplace terms before checkout");
      if (!artist.legalName || !listing.producer.legalName) throw new CheckoutError("Legal names are required before checkout");
      const phone = normaliseIndianMobile(parsed.data.phone || artist.phone);

      if (phone && phone !== artist.phone) await tx.user.update({ where: { id: artist.id }, data: { phone } });
      const snapshot = { ...licenseSnapshot(plan), assets: Object.fromEntries(listing.assets.filter(a => ["MP3", "WAV", "STEMS"].includes(a.type)).map(a => [a.type, a.objectKey])), seller: { name: listing.producer.legalName, address: listing.producer.businessAddress, email: listing.producer.sellerEmail, phone: listing.producer.sellerPhone } };
      for (const type of ["MP3", "WAV", "STEMS"] as const) if (snapshot.files[type.toLowerCase() as "mp3" | "wav" | "stems"] && !snapshot.assets[type]) throw new CheckoutError("Required licence files are missing");
      const amounts = calculateCommission(plan.price);
      const expiresAt = new Date(Date.now() + ORDER_LIFETIME_MS);
      const created = await tx.order.create({
        data: {
          artistId: artist.id,
          producerId: listing.producerId,
          totalAmount: plan.price,
          settlementMode: "MANUAL",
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
        priorOffPlatformLicences: listing.priorLicenceDisclosure ?? undefined,
      });
      await tx.agreement.create({
        data: {
          orderId: created.id,
          templateVersion: snapshot.templateVersion,
          content: agreement.content,
          contentHash: agreement.hash,
          artistLegalName: artist.legalName,
          producerLegalName: listing.producer.legalName,
          acceptedAt: null,
          acceptedIp: meta.ip,
          acceptedUserAgent: meta.userAgent,
        },
      });

      if (plan.isExclusive) {
        // A buyer returning after abandoning Cashfree's page takes over their own unpaid reservation. If the old
        // session is paid later anyway, fulfilment finds that order cancelled and refunds it in full.
        const ownPending = (await tx.order.findMany({
          where: { artistId: artist.id, status: "PENDING_PAYMENT", id: { not: created.id }, item: { listingId: listing.id, beatLicensePlan: { isExclusive: true } } },
          select: { id: true },
        })).map((pending) => pending.id);
        // One conditional update per beat: of two simultaneous buyers, only one can hold the reservation.
        const reserved = await tx.beat.updateMany({
          where: {
            listingId: listing.id,
            OR: [
              { exclusiveState: "AVAILABLE" },
              { exclusiveState: "RESERVED", exclusiveReservedUntil: { lt: new Date() } },
              ...(ownPending.length ? [{ exclusiveState: "RESERVED" as const, exclusiveOrderId: { in: ownPending } }] : []),
            ],
          },
          data: { exclusiveState: "RESERVED", exclusiveOrderId: created.id, exclusiveReservedAt: new Date(), exclusiveReservedUntil: expiresAt },
        });
        if (reserved.count !== 1) throw new CheckoutError("The exclusive licence is currently reserved or sold");
        if (ownPending.length) await tx.order.updateMany({ where: { id: { in: ownPending }, status: "PENDING_PAYMENT" }, data: { status: "CANCELLED" } });
      }
      return { ...created, listingId: listing.id, expiresAt, buyer: { name: artist.legalName, email: artist.email, phone: phone ?? "" } };
    }, { maxWait: 5_000, timeout: 15_000 });
  } catch (error) {
    if (error instanceof CheckoutError) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error("Checkout validation error", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Checkout is unavailable. Please try again." }, { status: 500 });
  }

  // Prisma 5 can report success when a commit fails in a deferred trigger (prisma#17303); never create a
  // Cashfree order for an order that is not actually in the database.
  if (!(await prisma.order.findUnique({ where: { id: order.id }, select: { id: true } }))) {
    console.error("Checkout transaction did not commit");
    return NextResponse.json({ error: "Checkout was interrupted. Please try again." }, { status: 409 });
  }

  const agreement = await prisma.agreement.findUniqueOrThrow({ where: { orderId: order.id } });
  return NextResponse.json({ orderId: order.id, content: agreement.content, hash: agreement.contentHash, expiresAt: order.expiresAt }, { headers: { "Cache-Control": "no-store" } });
}

const artistTermsRequired = (version: string | null) => version !== COMMERCE_TERMS_VERSION;

