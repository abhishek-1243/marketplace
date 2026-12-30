import { blobatarUri } from "blobatar/uri";

/**
 * Generated avatars (blobatar, MIT): a deterministic face drawn from a seed, no network or storage involved.
 * The seed is the public username, so the header and the producer's storefront always draw the same face; accounts
 * without a username yet (before onboarding) fall back to their ID.
 */
export function avatarSeed(user: { username?: string | null; id?: string | null }) {
  return (user.username || user.id || "soundfuel").trim().toLowerCase();
}

/** A `data:` URI for `<img src>`. The square backdrop lets CSS choose the shape (a circle in the header, a rounded tile on storefronts). */
export function generatedAvatar(seed: string) {
  return blobatarUri(seed, { background: "square" });
}
