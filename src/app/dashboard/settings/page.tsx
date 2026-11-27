import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import SettingsForm from "./SettingsForm";
export const metadata: Metadata = { title: "Profile settings", robots: { index: false } };

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const userId = session.user.id;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      displayName: true,
      username: true,
      email: true,
      bio: true,
      genres: true,
      profileImage: true,
      banner: true,
      instagram: true,
      youtube: true,
      spotify: true,
      otherLinks: true,
      legalName: true,
      phone: true,
      role: true,
      producerStatus: true,
    },
  });

  if (!user) redirect("/login");

  const { role, producerStatus, ...profile } = user;
  const hasStorefront = role === "PRODUCER" && producerStatus === "APPROVED";

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-xl font-semibold tracking-tight mb-1">Profile Settings</h1>
      <p className="text-[13px] text-muted mb-8">{hasStorefront ? "Customize your storefront" : "Customize your profile"}</p>
      <SettingsForm hasStorefront={hasStorefront} user={{ ...profile, genres: Array.isArray(profile.genres) ? profile.genres.filter((genre): genre is string => typeof genre === "string") : null }} />
    </div>
  );
}
