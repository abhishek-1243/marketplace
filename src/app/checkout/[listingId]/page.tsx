import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { commerceAllowed, env } from "@/lib/env";
import CheckoutClient from "./CheckoutClient";
import { publicCatalogWhere } from "@/lib/catalog";
import { listingHref } from "@/lib/listing-kind";
export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ listingId: string }>;
}) {
  const { listingId } = await params;
  // Checkout is for beats only, so go straight to the beat page rather than through the legacy /sounds redirect.
  const details = listingHref({ id: listingId, kind: "BEAT" });
  if (env.COMMERCE_MODE === "off") redirect(details);
  const session = await getServerSession(authOptions);
  // In sandbox mode signed-out visitors can sign in; signed-in accounts outside the tester list never see checkout.
  if (env.COMMERCE_MODE === "sandbox" && session && !commerceAllowed(session.user.email)) redirect(details);
  const beat = await prisma.listing.findUnique({
    where: { id: listingId, ...publicCatalogWhere, kind: "BEAT" },
    include: {
      producer: { select: { displayName: true, username: true } },
      beat: { include: { licensePlans: { where: { active: true }, orderBy: { price: "asc" } } } },
    },
  });

  if (!beat?.beat) return notFound();
  const phone = session ? (await prisma.user.findUnique({ where: { id: session.user.id }, select: { phone: true } }))?.phone ?? "" : "";

  return <CheckoutClient
    beat={{ ...beat, licensePlans: beat.beat.licensePlans }}
    paymentsEnabled
    sandbox={env.COMMERCE_MODE === "sandbox"}
    savedPhone={phone}
  />;
}
