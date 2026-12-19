import { z } from "zod";

const flag = z.enum(["true", "false"]).default("false").transform((value) => value === "true");

const paymentInputSchema = z.object({
  PAYMENTS_ENABLED: flag,
  COMMERCE_LAUNCH_APPROVED: flag,
  CASHFREE_ENVIRONMENT: z.enum(["sandbox", "production"]).default("sandbox"),
  CASHFREE_CLIENT_ID: z.string().default(""),
  CASHFREE_CLIENT_SECRET: z.string().default(""),
  CASHFREE_SANDBOX_CHECKOUT: flag,
  CASHFREE_SANDBOX_TESTERS: z.string().default(""),
}).superRefine((config, ctx) => {
  const live = config.PAYMENTS_ENABLED && config.COMMERCE_LAUNCH_APPROVED;
  const sandbox = config.CASHFREE_SANDBOX_CHECKOUT;
  if (!live && !sandbox) return;
  if (live && sandbox) ctx.addIssue({ code: "custom", path: ["CASHFREE_SANDBOX_CHECKOUT"], message: "Sandbox checkout cannot run while live payments are enabled" });
  for (const key of ["CASHFREE_CLIENT_ID", "CASHFREE_CLIENT_SECRET"] as const) {
    if (!config[key].trim()) ctx.addIssue({ code: "custom", path: [key], message: "Required when Cashfree checkout is enabled" });
  }
  const expected = live ? "production" : "sandbox";
  if (config.CASHFREE_ENVIRONMENT !== expected) {
    ctx.addIssue({ code: "custom", path: ["CASHFREE_ENVIRONMENT"], message: live ? "Live payments require the production environment" : "Sandbox checkout requires the sandbox environment" });
  }
  // Cashfree sandbox App IDs start with TEST; refusing mismatches keeps live keys out of sandbox mode and vice versa.
  const testKey = config.CASHFREE_CLIENT_ID.trim().startsWith("TEST");
  if (config.CASHFREE_CLIENT_ID.trim() && testKey !== (expected === "sandbox")) {
    ctx.addIssue({ code: "custom", path: ["CASHFREE_CLIENT_ID"], message: `This looks like a ${testKey ? "sandbox" : "production"} App ID` });
  }
  if (sandbox && !testerList(config.CASHFREE_SANDBOX_TESTERS).length) {
    ctx.addIssue({ code: "custom", path: ["CASHFREE_SANDBOX_TESTERS"], message: "List the test accounts allowed to use sandbox checkout" });
  }
});

function testerList(value: string) {
  return value.split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
}

export type CommerceMode = "off" | "sandbox" | "live";

// Live commerce needs both public switches. Sandbox checkout is a separate switch limited to listed test accounts,
// so testing Cashfree never requires turning on the public launch gates.
export const paymentEnvSchema = paymentInputSchema.transform((config) => {
  const live = config.PAYMENTS_ENABLED && config.COMMERCE_LAUNCH_APPROVED;
  return {
    ...config,
    PAYMENTS_ENABLED: live,
    COMMERCE_MODE: (live ? "live" : config.CASHFREE_SANDBOX_CHECKOUT ? "sandbox" : "off") as CommerceMode,
    CASHFREE_SANDBOX_TESTERS: testerList(config.CASHFREE_SANDBOX_TESTERS),
  };
});

export type PaymentConfig = z.infer<typeof paymentEnvSchema>;

/** Whether this account may use checkout: everyone when live, only listed testers in sandbox, nobody when off. */
export function canUseCommerce(config: Pick<PaymentConfig, "COMMERCE_MODE" | "CASHFREE_SANDBOX_TESTERS">, email?: string | null) {
  if (config.COMMERCE_MODE === "live") return true;
  if (config.COMMERCE_MODE !== "sandbox" || !email) return false;
  return config.CASHFREE_SANDBOX_TESTERS.includes(email.trim().toLowerCase());
}
