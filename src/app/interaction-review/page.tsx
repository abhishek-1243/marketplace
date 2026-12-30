import { notFound } from "next/navigation";
import SellerSetupView from "@/app/seller-setup/SellerSetupView";
import AccountTermsView from "@/app/account-terms/AccountTermsView";

// Local visual fixtures only. Never bypass authentication on the real account routes.
export const dynamic = "force-dynamic";
export const metadata = { title: "Local design review", robots: { index: false, follow: false } };

export default async function InteractionReview({ searchParams }: { searchParams: Promise<{ screen?: string }> }) {
  if (process.env.NODE_ENV !== "development" || process.env.SOUNDFUEL_DESIGN_REVIEW !== "true") notFound();
  const { screen } = await searchParams;
  return screen === "seller" ? <SellerSetupView address="" phone="" listings={[{ id: "fictional-beat", title: "Midnight in Bombay", text: "" }]} /> : <AccountTermsView returnTo="/library" />;
}
