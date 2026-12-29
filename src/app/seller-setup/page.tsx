import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import AcceptanceForm from "./AcceptanceForm";
export const dynamic = "force-dynamic";
export const metadata = { title: "Account agreements", robots: { index: false } };
export default async function SellerSetup() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (!session.user.onboardingComplete) redirect("/onboarding");
  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.user.id }, include: { listings: { where: { kind: "BEAT" }, select: { id: true, title: true, priorLicenceDisclosure: true }, take: 100 } } });
  return <div className="site-shell max-w-3xl py-10"><h1 className="text-2xl font-semibold">Account agreements and seller setup</h1><p className="mt-3 text-sm">Payout verification: {user.payoutVerifiedAt ? "verified" : "not yet verified"}.</p><AcceptanceForm producer={user.role === "PRODUCER"} address={user.businessAddress ?? ""} email={user.sellerEmail ?? ""} phone={user.sellerPhone ?? ""} listings={user.listings.map(l => ({ id: l.id, title: l.title, text: l.priorLicenceDisclosure ?? "" }))} /><Link href="/dashboard" className="mt-5 inline-block underline">Return to creator studio</Link></div>;
}
