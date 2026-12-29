// Values for the [[PLACEHOLDERS]] in legal-documents/*.md and in generated licence agreements.
// Operator facts are deliberately unset until confirmed: they render as "to be confirmed" on the site.
// Set them through the matching environment variables once they are final.

import { COMMERCE_TERMS_VERSION, LICENCE_VERSION, PAYOUT_SCHEDULE } from "./commerce-policy";

const env = (name: string) => process.env[name]?.trim() || undefined;
const host = (url?: string) => { try { return url ? new URL(url).host : undefined; } catch { return undefined; } };

/** Who legally operates Soundfuel. An individual or sole proprietor uses their own PAN; a company has a CIN. */
export type OperatorType = "individual" | "proprietorship" | "company";

export function operatorType(): OperatorType {
  const value = env("LEGAL_OPERATOR_TYPE");
  return value === "proprietorship" || value === "company" ? value : "individual";
}

/** The operator's legal name: the person's name (as on their PAN) or the company's registered name. */
export const operatorName = () => env("LEGAL_OPERATOR_NAME") || env("LEGAL_COMPANY_NAME");

/**
 * Documents are drafts until the operator publishes them by setting LEGAL_EFFECTIVE_DATE (YYYY-MM-DD). Publishing is
 * the operator's decision; have the documents reviewed by a lawyer first.
 */
export function legalEffectiveDate() {
  const value = env("LEGAL_EFFECTIVE_DATE");
  if (!value || value < "2026-12-29" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  return parsed.toISOString().slice(0, 10) === value ? parsed : null;
}

export const legalDocumentsPublished = () => legalEffectiveDate() !== null;

/** Publication is not legal advice: this only checks required operator facts and the effective date. */
export function legalLaunchReady(now = new Date()) {
  const date = legalEffectiveDate();
  if (!date || date > now) return false;
  const values = legalValues();
  return ["OPERATOR IDENTITY", "REGISTERED ADDRESS", "SUPPORT EMAIL", "CONTACT PHONE", "GRIEVANCE OFFICER NAME", "GRIEVANCE OFFICER EMAIL", "GRIEVANCE OFFICER PHONE", "CITY"].every(key => Boolean(values[key]));
}

const formatDate = (date: Date) => date.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const LEGAL_TEMPLATE_VERSION = COMMERCE_TERMS_VERSION;
export const LEGAL_DRAFT_VERSION = `Draft ${COMMERCE_TERMS_VERSION} (under legal review)`;

/** "Version 2026-12, effective 1 January 2027" once published, otherwise the draft label. */
export function legalVersionLabel() {
  const effective = legalEffectiveDate();
  return effective ? `Version ${LEGAL_TEMPLATE_VERSION} · Effective ${formatDate(effective)}` : LEGAL_DRAFT_VERSION;
}

/** One-line operator statement for the footer, About and Contact pages, e.g. "Operated by Asha Rao (individual), Pune". */
export function operatorStatement() {
  const name = operatorName();
  if (!name) return null;
  const type = operatorType();
  const suffix = type === "company" ? "" : type === "proprietorship" ? " (sole proprietor)" : " (individual)";
  return `Soundfuel is operated by ${name}${suffix}${env("LEGAL_SEAT_CITY") ? `, ${env("LEGAL_SEAT_CITY")}` : ""}.`;
}

function operatorIdentity() {
  const name = operatorName();
  if (!name) return undefined;
  const address = env("LEGAL_REGISTERED_ADDRESS");
  const type = operatorType();
  if (type === "company") {
    const cin = env("LEGAL_COMPANY_CIN");
    return `${name}, a company incorporated in India${cin ? ` (CIN ${cin})` : ""}${address ? `, with its registered office at ${address}` : ""}`;
  }
  const trading = type === "proprietorship" ? "a sole proprietor" : "an individual resident in India";
  return `${name}, ${trading}, trading as "Soundfuel"${address ? `, of ${address}` : ""}`;
}

export function legalValues(): Record<string, string | undefined> {
  const support = env("NEXT_PUBLIC_SUPPORT_EMAIL");
  const phone = env("LEGAL_CONTACT_PHONE");
  const effective = legalEffectiveDate();
  return {
    "OPERATOR IDENTITY": operatorIdentity(),
    "COMPANY LEGAL NAME": operatorName(),
    "OPERATOR NAME": operatorName(),
    "OPERATOR TYPE": { individual: "Individual", proprietorship: "Sole proprietor", company: "Company" }[operatorType()],
    CIN: env("LEGAL_COMPANY_CIN") || (operatorType() === "company" ? undefined : "not applicable"),
    "REGISTERED ADDRESS": env("LEGAL_REGISTERED_ADDRESS"),
    GSTIN: env("LEGAL_GSTIN") || "not registered",
    DOMAIN: host(env("APP_URL")) || "soundfuel.in",
    "SUPPORT EMAIL": support,
    "CONTACT PHONE": phone,
    "LEGAL EMAIL": env("LEGAL_EMAIL") || support,
    "PRIVACY EMAIL": env("LEGAL_PRIVACY_EMAIL") || support,
    "GRIEVANCE OFFICER NAME": env("LEGAL_GRIEVANCE_OFFICER_NAME") || (operatorType() === "company" ? undefined : operatorName()),
    "GRIEVANCE OFFICER EMAIL": env("LEGAL_GRIEVANCE_OFFICER_EMAIL") || support,
    "GRIEVANCE OFFICER PHONE": env("LEGAL_GRIEVANCE_OFFICER_PHONE") || phone,
    "ESCALATION CONTACT": env("LEGAL_ESCALATION_CONTACT") || (operatorType() === "company" ? undefined : operatorName()),
    "ESCALATION EMAIL": env("LEGAL_ESCALATION_EMAIL") || env("LEGAL_EMAIL") || support,
    CITY: env("LEGAL_SEAT_CITY"),
    HOURS: env("LEGAL_SUPPORT_HOURS"),
    "PAYOUT SCHEDULE": PAYOUT_SCHEDULE,
    "PAYMENT PROVIDER": "Cashfree Payments",
    "PAYOUT PROVIDER": "Soundfuel manual bank/UPI transfers",
    "HOSTING PROVIDER": "Railway",
    "AWS REGION": env("AWS_REGION"),
    VERSION: effective ? LEGAL_TEMPLATE_VERSION : LEGAL_DRAFT_VERSION,
    "EFFECTIVE DATE": effective ? formatDate(effective) : "not yet in force",
    // Licence agreement template version; must match LICENCE_TEMPLATE_VERSION in contracts.ts.
    "TEMPLATE VERSION": LICENCE_VERSION,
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
