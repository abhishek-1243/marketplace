import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { commerceAllowed, env } from "@/lib/env";
import { COMMERCE_TERMS_VERSION } from "@/lib/commerce-policy";
import CheckoutClient from "./CheckoutClient";
import { publicCatalogWhere } from "@/lib/catalog";
import { listingHref } from "@/lib/listing-kind";
export const metadata = { title: "Checkout", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function CheckoutPage({ params }: { params: Promise<{ listingId: string }> }) {
  const { listingId } = await params;
  // Resolve the product kind at the legacy listing route, without querying the DB in closed checkout.
  if (env.COMMERCE_MODE === "off") redirect(`/sounds/${encodeURIComponent(listingId)}`);
  const listing = await prisma.listing.findFirst({ where: { id: listingId, ...publicCatalogWhere }, include: { producer: { select: { displayName: true, username: true, legalName: true, businessAddress: true, sellerEmail: true, sellerPhone: true } }, beat: { include: { licensePlans: { where: { active: true }, orderBy: { price: "asc" } } } }, soundPack: { include: { licensePlans: { where: { active: true }, orderBy: { price: "asc" } } } } } });
  if (!listing) notFound();
  const session = await getServerSession(authOptions);
  if (session && !commerceAllowed(session.user.email)) redirect(listingHref(listing));
  const user = session ? await prisma.user.findUnique({ where: { id: session.user.id }, select: { termsVersion: true, phone: true } }) : null;
  if (session?.user.onboardingComplete && user?.termsVersion !== COMMERCE_TERMS_VERSION) redirect("/seller-setup");
  const licensePlans = listing.kind === "BEAT" ? listing.beat!.licensePlans : listing.soundPack!.licensePlans.map(p => ({ ...p, type: "SOUND_PACK", includesMp3: false, includesWav: true, includesStems: false, termMonths: null, masterRecordingLimit: "Unlimited", producerPublishingPct: 0, youtubeMonetization: p.commercialUse, isExclusive: false }));
  return <CheckoutClient beat={{ ...listing, licensePlans }} paymentsEnabled sandbox={env.COMMERCE_MODE === "sandbox"} savedPhone={user?.phone ?? ""} />;
}
