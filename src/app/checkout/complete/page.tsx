import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { commerceAllowed, env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { listingHref } from "@/lib/listing-kind";
import { licenceName } from "@/lib/licence-display";
import CompleteClient, { type OrderSummary } from "./CompleteClient";

export const metadata: Metadata = { title: "Payment status", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CheckoutCompletePage({ searchParams }: { searchParams: Promise<{ order_id?: string }> }) {
  if (env.COMMERCE_MODE === "off") redirect("/library");
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (!commerceAllowed(session.user.email)) redirect("/library");
  const { order_id: raw } = await searchParams;
  const orderId = typeof raw === "string" ? raw : "";
  // Only the signed-in buyer's own order is described; anything else shows the "couldn't find that order" state.
  const order = orderId ? await prisma.order.findFirst({
    where: { id: orderId, artistId: session.user.id },
    select: { id: true, totalAmount: true, item: { select: { listing: { select: { id: true, kind: true, title: true, coverArt: true, producer: { select: { displayName: true } } } }, beatLicensePlan: { select: { type: true } } } } },
  }) : null;
  const listing = order?.item?.listing;
  const summary: OrderSummary | null = order && listing ? {
    title: listing.title, producer: listing.producer.displayName, coverArt: listing.coverArt, amount: order.totalAmount,
    licence: licenceName(order.item?.beatLicensePlan?.type ?? "SOUND_PACK"), listingHref: listingHref(listing), checkoutHref: `/checkout/${listing.id}`,
  } : null;
  return <CompleteClient orderId={orderId} summary={summary} />;
}
