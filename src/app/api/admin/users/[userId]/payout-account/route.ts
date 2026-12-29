import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readJson, sameOrigin } from "@/lib/request";
import { COMMERCE_TERMS_VERSION } from "@/lib/commerce-policy";
import { advisoryLock } from "@/lib/db-locks";
const schema = z.object({ reference: z.string().trim().min(5).max(120), verified: z.boolean() });
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "ADMIN") return NextResponse.json({ error: "Admin required" }, { status: 403 });
  const input = schema.safeParse(await readJson(req));
  if (!input.success) return NextResponse.json({ error: "A private verification record reference is required (not a bank number or PAN)" }, { status: 400 });
  const { userId } = await params;
  try {
    await prisma.$transaction(async tx => {
      await advisoryLock(tx, userId);
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      if (user.role !== "PRODUCER" || user.producerAgreementVersion !== COMMERCE_TERMS_VERSION || !user.businessAddress || !user.sellerEmail || !user.sellerPhone) throw new Error("Producer must complete current seller setup first");
      if (await tx.payout.count({ where: { order: { producerId: userId }, status: "PROCESSING" } })) throw new Error("Resolve in-flight transfers before changing verification");
      await tx.user.update({ where: { id: userId }, data: { payoutAccountId: input.data.reference, payoutVerifiedAt: input.data.verified ? new Date() : null } });
      await tx.auditLog.create({ data: { actorId: session.user.id, action: "MANUAL_PAYOUT_VERIFICATION", entityType: "User", entityId: userId, metadata: { verified: input.data.verified, reference: input.data.reference } } });
    });
    return NextResponse.json({ ok: true });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Could not save verification" }, { status: 409 }); }
}
