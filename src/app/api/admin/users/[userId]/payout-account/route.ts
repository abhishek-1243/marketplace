import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readJson, sameOrigin } from "@/lib/request";
import { env } from "@/lib/env";
import { CashfreeApiError, fetchCashfreeVendor } from "@/lib/cashfree";
import { VENDOR_ID_PATTERN } from "@/lib/cashfree-logic";

/** Links a producer to their Cashfree Easy Split vendor. Only ACTIVE vendors can receive splits. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  if (env.COMMERCE_MODE === "off") return NextResponse.json({ code: "PAYMENTS_DISABLED", error: "Payout configuration is unavailable while payments are switched off" }, { status: 503 });
  if (!sameOrigin(req)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { userId } = await params;
  const body = await readJson(req);
  const vendorId = body && typeof body === "object" && "vendorId" in body ? body.vendorId : null;
  if (typeof vendorId !== "string" || !VENDOR_ID_PATTERN.test(vendorId)) {
    return NextResponse.json({ error: "Enter the Cashfree Easy Split vendor ID (letters, numbers and underscores)" }, { status: 400 });
  }
  try {
    const vendor = await fetchCashfreeVendor(vendorId);
    if (vendor.status !== "ACTIVE") return NextResponse.json({ error: `Vendor is ${vendor.status}. Only ACTIVE vendors can receive payouts.` }, { status: 409 });
  } catch (error) {
    if (error instanceof CashfreeApiError && error.status === 404) return NextResponse.json({ error: "No Easy Split vendor with that ID" }, { status: 404 });
    console.error("Vendor lookup failed", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Could not reach Cashfree. Try again." }, { status: 502 });
  }
  const taken = await prisma.user.findFirst({ where: { cashfreeVendorId: vendorId, id: { not: userId } }, select: { id: true } });
  if (taken) return NextResponse.json({ error: "That vendor is linked to another producer" }, { status: 409 });
  const updated = await prisma.user.updateMany({ where: { id: userId, role: "PRODUCER" }, data: { cashfreeVendorId: vendorId } });
  if (updated.count !== 1) return NextResponse.json({ error: "Producer not found" }, { status: 404 });
  await prisma.auditLog.create({ data: { action: "PAYOUT_ACCOUNT_CONNECTED", entityType: "User", entityId: userId, actorId: session.user.id, metadata: { provider: "CASHFREE", vendorId } } });
  return NextResponse.json({ ok: true });
}
