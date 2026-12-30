import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readJson, sameOrigin, requestMetadata } from "@/lib/request";
import { COMMERCE_TERMS_VERSION } from "@/lib/commerce-policy";
import { singleLineString } from "@/lib/text";
import { rateLimited } from "@/lib/rate-limit";
import { advisoryLock } from "@/lib/db-locks";
import { sellerVerificationChanged } from "@/lib/seller-privacy";
const input = z.object({
  accepted: z.literal(true), version: z.literal(COMMERCE_TERMS_VERSION),
  businessAddress: z.string().trim().min(12).max(600).optional(),
  sellerPhone: singleLineString(8, 30).optional(),
  disclosures: z.array(z.object({ id: z.string().cuid(), text: z.string().trim().min(4).max(5000) })).max(100).default([]),
});
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const session = await getServerSession(authOptions);
  if (!session?.user.onboardingComplete) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  if (session.user.role !== "PRODUCER") return NextResponse.json({ error: "Seller setup is only for producers. Accept account terms separately." }, { status: 403 });
  const limited = rateLimited(`legal:${session.user.id}`, 10, 600_000);
  if (limited) return limited;
  const data = input.safeParse(await readJson(req));
  if (!data.success) return NextResponse.json({ error: "Accept the current documents and complete the required details" }, { status: 400 });
  const producer = session.user.role === "PRODUCER";
  if (producer && (!data.data.businessAddress || !data.data.sellerPhone)) return NextResponse.json({ error: "A private verification address and phone are required" }, { status: 400 });
  const meta = requestMetadata(req);
  try { await prisma.$transaction(async tx => {
    // All financial flows lock listings before the producer advisory lock. Keep the same order here.
    if (producer) for (const disclosure of [...data.data.disclosures].sort((a, b) => a.id.localeCompare(b.id))) {
      await tx.$queryRaw`SELECT 1 FROM "Listing" WHERE "id" = ${disclosure.id} AND "producerId" = ${session.user.id} FOR UPDATE`;
    }
    await advisoryLock(tx, session.user.id);
    const current = await tx.user.findUniqueOrThrow({ where: { id: session.user.id } });
    const verificationChanged = producer && sellerVerificationChanged(current, data.data);
    if (verificationChanged && await tx.payout.count({ where: { order: { producerId: session.user.id }, status: "PROCESSING" } })) throw new Error("Resolve in-flight transfers before changing seller details");
    await tx.user.update({ where: { id: session.user.id }, data: { termsVersion: COMMERCE_TERMS_VERSION, termsAcceptedAt: new Date(), ...(producer ? { producerAgreementVersion: COMMERCE_TERMS_VERSION, producerAgreementAcceptedAt: new Date(), businessAddress: data.data.businessAddress, sellerEmail: current.email, sellerPhone: data.data.sellerPhone, ...(verificationChanged ? { payoutVerifiedAt: null } : {}) } : {}) } });
    if (producer) for (const disclosure of data.data.disclosures) {
      await tx.listing.updateMany({ where: { id: disclosure.id, producerId: session.user.id, kind: "BEAT" }, data: { priorLicenceDisclosure: disclosure.text } });
    }
    await tx.auditLog.create({ data: { actorId: session.user.id, action: "LEGAL_BUNDLE_ACCEPTED", entityType: "User", entityId: session.user.id, metadata: { version: COMMERCE_TERMS_VERSION, producer, ip: meta.ip, userAgent: meta.userAgent } } });
  }); } catch (e) {
    console.error("Agreement acceptance failed", e instanceof Error ? e.message : "unknown");
    return NextResponse.json({ error: "Could not save. Resolve in-flight transfers before changing seller details, then try again." }, { status: 409 });
  }
  return NextResponse.json({ ok: true });
}
