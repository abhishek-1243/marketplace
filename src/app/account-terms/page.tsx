import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { COMMERCE_TERMS_VERSION } from "@/lib/commerce-policy";
import { checkoutReturnPath } from "@/lib/account-terms";
import AccountTermsView from "./AccountTermsView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Review account terms", robots: { index: false } };

export default async function AccountTerms({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  const returnTo = checkoutReturnPath((await searchParams).returnTo);
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (!session.user.onboardingComplete) redirect("/onboarding");
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { termsVersion: true } });
  if (!user) redirect("/login");
  if (user.termsVersion === COMMERCE_TERMS_VERSION) redirect(returnTo);
  return <AccountTermsView returnTo={returnTo} />;
}
