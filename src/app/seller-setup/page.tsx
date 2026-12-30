import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import SellerSetupView from "./SellerSetupView";
export const dynamic = "force-dynamic";
export const metadata = { title: "Account agreements", robots: { index: false } };
export default async function SellerSetup() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (!session.user.onboardingComplete) redirect("/onboarding");
  if (session.user.role !== "PRODUCER") redirect("/account-terms");
  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.user.id }, include: { listings: { where: { kind: "BEAT" }, select: { id: true, title: true, priorLicenceDisclosure: true }, take: 100 } } });
  return <SellerSetupView verified={Boolean(user.payoutVerifiedAt)} address={user.businessAddress ?? ""} phone={user.sellerPhone ?? user.phone ?? ""} listings={user.listings.map(l => ({ id: l.id, title: l.title, text: l.priorLicenceDisclosure ?? "" }))} />;
}
