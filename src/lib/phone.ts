// Indian mobile numbers, shared by checkout (browser) and the Cashfree order request (server). No Node-only imports.

export const INDIAN_MOBILE_PATTERN = /^[6-9]\d{9}$/;

/** Accepts +91, 91, 0 prefixes and spaces; returns the 10-digit mobile number Cashfree expects, or null. */
export function normaliseIndianMobile(value: string | null | undefined) {
  const digits = (value ?? "").replace(/[\s()-]/g, "").replace(/^\+?91(?=\d{10}$)/, "").replace(/^0(?=\d{10}$)/, "");
  return INDIAN_MOBILE_PATTERN.test(digits) ? digits : null;
}

/** "9876543210" → "98765 43210", the grouping Indian numbers are usually read in. */
export const formatIndianMobile = (digits: string) => (digits.length === 10 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits);
