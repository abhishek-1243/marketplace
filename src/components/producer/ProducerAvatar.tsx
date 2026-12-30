import { avatarSeed, generatedAvatar } from "@/lib/user-avatar";

/** Storefront avatar: the producer's uploaded photo, or the same generated avatar the header shows for them. */
export default function ProducerAvatar({ username, displayName, profileImage, className = "" }: { username: string; displayName: string; profileImage: string | null; className?: string }) {
  return <img src={profileImage ?? generatedAvatar(avatarSeed({ username }))} alt={displayName} className={className} width={176} height={176} />;
}
