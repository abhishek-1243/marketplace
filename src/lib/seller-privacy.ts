/** Only these producer fields may cross a public/client presentation boundary. */
export function publicProducer(producer: { displayName: string; username: string }) {
  return { displayName: producer.displayName, username: producer.username };
}

/** New purchase snapshots identify the licensor without copying private verification contacts. */
export function licensorSnapshot(producer: { legalName: string | null }) {
  return { name: producer.legalName };
}

export function sellerVerificationChanged(current: { businessAddress: string | null; sellerPhone: string | null; sellerEmail: string | null; email: string }, next: { businessAddress?: string; sellerPhone?: string }) {
  return current.businessAddress !== next.businessAddress || current.sellerPhone !== next.sellerPhone || current.sellerEmail !== current.email;
}
