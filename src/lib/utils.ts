export function formatPrice(amount: number, currency = "INR"): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(num: number): string {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toString();
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Soundfuel's commission on a sale: PLATFORM_COMMISSION_BPS basis points (default 1500 = 15%), with no cap. */
export function calculateCommission(
  amount: number,
  rateBps = Number(process.env.PLATFORM_COMMISSION_BPS || 1500),
): {
  commission: number;
  producerAmount: number;
} {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new Error("Amount must be a non-negative integer");
  }
  const commission = Math.round((amount * rateBps) / 10_000);
  return { commission, producerAmount: amount - commission };
}
