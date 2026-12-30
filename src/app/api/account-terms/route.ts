import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readJson, requestMetadata, sameOrigin } from "@/lib/request";
import { rateLimited } from "@/lib/rate-limit";
import { accountTermsInput, accountTermsUpdate } from "@/lib/account-terms";
import { COMMERCE_TERMS_VERSION } from "@/lib/commerce-policy";
import { advisoryLock } from "@/lib/db-locks";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const session = await getServerSession(authOptions);
  if (!session?.user.onboardingComplete) return NextResponse.json({ error: "Sign in and complete your profile first" }, { status: 401 });
  const limited = rateLimited(`account-terms:${session.user.id}`, 10, 600_000);
  if (limited) return limited;
  if (!accountTermsInput.safeParse(await readJson(req)).success) return NextResponse.json({ error: "Accept the current Terms and Privacy Policy" }, { status: 400 });
  const meta = requestMetadata(req);
  try {
    await prisma.$transaction(async tx => {
      await advisoryLock(tx, session.user.id);
      // Buying is independent of the buyer's producer role, seller agreement and payout status.
      await tx.user.update({ where: { id: session.user.id }, data: accountTermsUpdate() });
      await tx.auditLog.create({ data: { actorId: session.user.id, action: "ACCOUNT_TERMS_ACCEPTED", entityType: "User", entityId: session.user.id, metadata: { version: COMMERCE_TERMS_VERSION, ip: meta.ip, userAgent: meta.userAgent } } });
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not save your acceptance. Please try again." }, { status: 409 });
  }
}
