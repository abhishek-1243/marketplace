import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { commerceAllowed, env } from "@/lib/env";
import CompleteClient from "./CompleteClient";

export const metadata: Metadata = { title: "Payment status", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CheckoutCompletePage({ searchParams }: { searchParams: Promise<{ order_id?: string }> }) {
  if (env.COMMERCE_MODE === "off") redirect("/library");
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (!commerceAllowed(session.user.email)) redirect("/library");
  const { order_id: orderId } = await searchParams;
  return <CompleteClient orderId={typeof orderId === "string" ? orderId : ""} />;
}
