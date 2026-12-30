import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { commerceAllowed, env } from "@/lib/env";
import { COMMERCE_TERMS_VERSION } from "@/lib/commerce-policy";
import CheckoutClient from "./CheckoutClient";
import { publicCatalogWhere } from "@/lib/catalog";
import { listingHref } from "@/lib/listing-kind";
import { publicProducer } from "@/lib/seller-privacy";
import { accountTermsHref } from "@/lib/account-terms";
export const metadata = { title: "Checkout", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function CheckoutPage({ params, searchParams }: { params: Promise<{ listingId: string }>; searchParams: Promise<{ plan?: string }> }) {
  const { listingId } = await params;
  const { plan: requestedPlan } = await searchParams;
  // Resolve the product kind at the legacy listing route, without querying the DB in closed checkout.
  if (env.COMMERCE_MODE === "off") redirect(`/sounds/${encodeURIComponent(listingId)}`);
  const listing = await prisma.listing.findFirst({ where: { id: listingId, ...publicCatalogWhere }, include: { producer: { select: { displayName: true, username: true } }, beat: { include: { licensePlans: { where: { active: true }, orderBy: { price: "asc" } } } }, soundPack: { include: { licensePlans: { where: { active: true }, orderBy: { price: "asc" } } } } } });
  if (!listing) notFound();
  const session = await getServerSession(authOptions);
  if (session && !commerceAllowed(session.user.email)) redirect(listingHref(listing));
  const user = session ? await prisma.user.findUnique({ where: { id: session.user.id }, select: { termsVersion: true, phone: true } }) : null;
  if (session?.user.onboardingComplete && user?.termsVersion !== COMMERCE_TERMS_VERSION) redirect(accountTermsHref(listing.id));
  const licensePlans = listing.kind === "BEAT" ? listing.beat!.licensePlans : listing.soundPack!.licensePlans.map(p => ({ ...p, type: "SOUND_PACK", includesMp3: false, includesWav: true, includesStems: false, termMonths: null, masterRecordingLimit: "Unlimited", producerPublishingPct: 0, youtubeMonetization: p.commercialUse, isExclusive: false }));
  // Explicit projection: never serialize private seller verification fields to the browser.
  return <CheckoutClient beat={{ id: listing.id, kind: listing.kind, title: listing.title, coverArt: listing.coverArt, href: listingHref(listing), producer: publicProducer(listing.producer), licensePlans }} paymentsEnabled sandbox={env.COMMERCE_MODE === "sandbox"} savedPhone={user?.phone ?? ""} initialPlanId={typeof requestedPlan === "string" ? requestedPlan : undefined} />;
}
