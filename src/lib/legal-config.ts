// Values for the [[PLACEHOLDERS]] in legal-documents/*.md and in generated licence agreements.
// Company facts are deliberately unset until confirmed: they render as "to be confirmed" on the site.
// Set them here, or through the matching environment variables, once the entity details are final.

const env = (name: string) => process.env[name]?.trim() || undefined;
const host = (url?: string) => { try { return url ? new URL(url).host : undefined; } catch { return undefined; } };

export const LEGAL_DRAFT_VERSION = "Draft 2026-11 (under legal review)";

export function legalValues(): Record<string, string | undefined> {
  const support = env("NEXT_PUBLIC_SUPPORT_EMAIL");
  return {
    "COMPANY LEGAL NAME": env("LEGAL_COMPANY_NAME"),
    CIN: env("LEGAL_COMPANY_CIN"),
    "REGISTERED ADDRESS": env("LEGAL_REGISTERED_ADDRESS"),
    GSTIN: env("LEGAL_GSTIN"),
    DOMAIN: host(env("APP_URL")) || "soundfuel.in",
    "SUPPORT EMAIL": support,
    "LEGAL EMAIL": env("LEGAL_EMAIL") || support,
    "PRIVACY EMAIL": env("LEGAL_PRIVACY_EMAIL") || support,
    "GRIEVANCE OFFICER NAME": env("LEGAL_GRIEVANCE_OFFICER_NAME"),
    "GRIEVANCE OFFICER EMAIL": env("LEGAL_GRIEVANCE_OFFICER_EMAIL"),
    "GRIEVANCE OFFICER PHONE": env("LEGAL_GRIEVANCE_OFFICER_PHONE"),
    "ESCALATION CONTACT": env("LEGAL_ESCALATION_CONTACT"),
    "ESCALATION EMAIL": env("LEGAL_ESCALATION_EMAIL"),
    CITY: env("LEGAL_SEAT_CITY"),
    "PAYMENT PROVIDER": "Cashfree Payments",
    "PAYOUT PROVIDER": "Cashfree Easy Split",
    "HOSTING PROVIDER": "Railway",
    "AWS REGION": env("AWS_REGION"),
    VERSION: LEGAL_DRAFT_VERSION,
    "EFFECTIVE DATE": "not yet in force",
    "TEMPLATE VERSION": "2026-11-draft",
  };
}

/** Placeholder text such as "[[NOTICE DAYS, e.g. 15]]" → configured value, else the suggested default, else null. */
export function resolvePlaceholder(raw: string, values = legalValues()): string | null {
  const [name, ...rest] = raw.split(",");
  const key = name.trim();
  if (values[key]) return values[key]!;
  const hint = rest.join(",").trim().replace(/^(e\.g\.|default)\s*/i, "").trim();
  if (hint && rest.length) return hint;
  // Bare suggested values like "[[14]]" or "[[5–7]]" and choices like "[[weekly / fortnightly]]" are drafting defaults.
  if (/^[\d–\-\s]+$/.test(key) || /^\d+\s*(hours|days)$/i.test(key)) return key;
  return null;
}
