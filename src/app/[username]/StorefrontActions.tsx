"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, PencilLine, Share, UserCheck, UserPlus } from "lucide-react";
import { currentPath, useSignIn } from "@/store/sign-in";
import styles from "./storefront.module.css";

/** Follow (or Edit profile on your own page) and Share. Share uses the system share sheet where there is one, else copies the link. */
export default function StorefrontActions({ producerId, producerName, isFollowing: initialFollowing }: { producerId: string; producerName: string; isFollowing: boolean }) {
  const { data: session } = useSession();
  const router = useRouter();
  const showSignIn = useSignIn((state) => state.show);
  const [following, setFollowing] = useState(initialFollowing);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const isOwnPage = session?.user.id === producerId;

  async function follow() {
    if (!session) { showSignIn(currentPath()); return; }
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/follow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: producerId }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update follow status");
      setFollowing(data.following);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update follow status");
    } finally {
      setLoading(false);
    }
  }

  async function share() {
    const url = window.location.href.split("?")[0];
    try {
      if (navigator.share) { await navigator.share({ title: `${producerName} on Soundfuel`, url }); return; }
      await navigator.clipboard.writeText(url);
      setStatus("Link copied");
      setTimeout(() => setStatus(""), 2400);
    } catch { /* share sheet dismissed */ }
  }

  return <div>
    <div className={styles.actions}>
      {isOwnPage
        ? <button type="button" onClick={() => router.push("/dashboard/settings")} className={`soundfuel-button-secondary ${styles.follow}`}><PencilLine size={16} aria-hidden="true" />Edit profile</button>
        : <button type="button" onClick={follow} disabled={loading} aria-pressed={following} aria-busy={loading} className={`${following ? "soundfuel-button-secondary" : "soundfuel-button"} ${styles.follow}`}>
            {loading ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : following ? <UserCheck size={16} aria-hidden="true" /> : <UserPlus size={16} aria-hidden="true" />}
            {following ? "Following" : "Follow"}
          </button>}
      <button type="button" onClick={share} className={styles.round} aria-label={`Share ${producerName}'s storefront`}><Share size={17} aria-hidden="true" /></button>
    </div>
    <p role="status" aria-live="polite" className={styles.status}>{status}</p>
    {error && <p role="alert" className={styles.error}>{error}</p>}
  </div>;
}
