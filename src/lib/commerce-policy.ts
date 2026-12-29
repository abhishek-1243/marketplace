// One published bundle identifies the terms, producer agreement and fee schedule accepted by an account.
export const COMMERCE_TERMS_VERSION = "2026-12-29-manual-v1";
export const LICENCE_VERSION = "2026-12-29-v1";
export const REVIEW_DAYS = 14;
export const PAYOUT_SCHEDULE = "Every Friday, for cleared orders whose 14-day review window ended before that Friday (IST); bank holidays move payment to the next bank working day";

export function producerReady(producer: { producerStatus: string; producerAgreementVersion: string | null; payoutVerifiedAt: Date | null; businessAddress: string | null; sellerEmail: string | null; sellerPhone: string | null }) {
  return producer.producerStatus === "APPROVED" && producer.producerAgreementVersion === COMMERCE_TERMS_VERSION
    && Boolean(producer.payoutVerifiedAt && producer.businessAddress && producer.sellerEmail && producer.sellerPhone);
}

/** Amounts used for withholding and bank reconciliation are integer paise, never floating-point rupees. */
export function payoutNetPaise(grossRupees: number, withheldPaise: number) {
  if (!Number.isSafeInteger(grossRupees) || grossRupees < 0 || !Number.isSafeInteger(withheldPaise) || withheldPaise < 0 || withheldPaise > grossRupees * 100) throw new Error("Invalid payout or withholding amount");
  return grossRupees * 100 - withheldPaise;
}

export function payoutEligibleAt(capturedAt: Date) {
  const end = capturedAt.getTime() + REVIEW_DAYS * 86400_000;
  const ist = new Date(end + 330 * 60_000);
  ist.setUTCHours(0, 0, 0, 0);
  ist.setUTCDate(ist.getUTCDate() + (5 - ist.getUTCDay() + 7) % 7);
  if (ist.getTime() - 330 * 60_000 <= end) ist.setUTCDate(ist.getUTCDate() + 7);
  return new Date(ist.getTime() - 330 * 60_000);
}
