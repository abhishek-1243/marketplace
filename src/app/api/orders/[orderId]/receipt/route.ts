import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { legalValues } from "@/lib/legal-config";
import { singleLine } from "@/lib/text";
export async function GET(_req: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const { orderId } = await params;
  const order = await prisma.order.findFirst({ where: { id: orderId, artistId: session.user.id, status: { in: ["PAID", "REFUNDED"] } }, include: { agreement: true, payment: true, item: { include: { listing: { select: { title: true } } } } } });
  if (!order?.item) return NextResponse.json({ error: "Receipt unavailable" }, { status: 404 });
  const seller = (order.item.licenseSnapshot as { seller?: { name: string; address: string; email: string; phone: string } }).seller;
  const legal = legalValues();
  const content = [
    "SOUNDFUEL PAYMENT RECEIPT — not a GST tax invoice",
    `Receipt/order ID: ${order.id}`, `Status: ${order.status}`,
    `Payment captured: ${order.payment?.capturedAt?.toISOString() ?? "see payment reference"}`,
    `Seller/licensor: ${seller?.name ?? order.agreement?.producerLegalName ?? "see licence"}`,
    `Seller contact: ${seller ? [seller.address, seller.email, seller.phone].join(" · ") : "contact support"}`,
    `Collection agent: ${legal["OPERATOR NAME"]} trading as Soundfuel`,
    `Buyer: ${order.agreement?.artistLegalName}`, `Work: ${order.item.listing.title}`,
    `Total paid: INR ${order.totalAmount.toFixed(2)} (no separate buyer platform fee)`,
    `Cashfree payment reference: ${order.payment?.providerPaymentId ?? ""}`,
    "Payment to Soundfuel discharges the buyer's payment obligation to the producer. The licence identifies the rights purchased.",
    "Where a GST tax invoice is legally required, request the seller's invoice via support. This payment acknowledgement does not replace it.",
    `Support: ${legal["SUPPORT EMAIL"]}`,
  ].map(singleLine).join("\n");
  return new NextResponse(content, { headers: { "Content-Type": "text/plain; charset=utf-8", "Content-Disposition": `attachment; filename="soundfuel-${order.id}-receipt.txt"`, "Cache-Control": "private, no-store" } });
}
