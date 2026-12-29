import "server-only";
import { Cashfree, CFEnvironment } from "cashfree-pg";
import { env } from "@/lib/env";
import { CASHFREE_API_VERSION, type CashfreePayment, type VendorShare } from "@/lib/cashfree-logic";

export type CashfreeOrder = { order_id: string; cf_order_id?: string | number; order_status: string; order_amount: number; order_currency: string; payment_session_id?: string; order_splits?: VendorShare[] };
export type CashfreeRefund = { refund_id: string; order_id: string; refund_status: string; refund_amount: number; cf_refund_id?: string | number };
export type CashfreeVendor = { vendor_id: string; status: string; name?: string };

export class CashfreeApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) { super(message); }
}

const baseUrl = () => (env.CASHFREE_ENVIRONMENT === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg");

function assertEnabled() {
  // Stopping NEW checkouts must not strand existing captures, refunds or webhook retries.
  if (!env.CASHFREE_CLIENT_ID || !env.CASHFREE_CLIENT_SECRET) throw new Error("Payment credentials are unavailable");
}

async function request<T>(path: string, init: { method?: "GET" | "POST"; body?: unknown; idempotencyKey?: string } = {}): Promise<T> {
  assertEnabled();
  const response = await fetch(`${baseUrl()}${path}`, {
    method: init.method ?? "GET",
    headers: {
      "x-client-id": env.CASHFREE_CLIENT_ID,
      "x-client-secret": env.CASHFREE_CLIENT_SECRET,
      "x-api-version": CASHFREE_API_VERSION,
      Accept: "application/json",
      ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(init.idempotencyKey ? { "x-idempotency-key": init.idempotencyKey } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const data = await response.json().catch(() => null) as ({ message?: string; code?: string } & T) | null;
  // Cashfree error messages can echo request fields; log the status and code only.
  if (!response.ok || !data) throw new CashfreeApiError(`Cashfree ${init.method ?? "GET"} ${path.split("/").slice(0, 3).join("/")} failed (${response.status}${data?.code ? ` ${data.code}` : ""})`, response.status, data?.code);
  return data;
}

const encode = encodeURIComponent;

export const createCashfreeOrder = (body: Record<string, unknown>) => request<CashfreeOrder>("/orders", { method: "POST", body });
export const fetchCashfreeOrder = (orderId: string) => request<CashfreeOrder>(`/orders/${encode(orderId)}`);
export const fetchCashfreePayments = (orderId: string) => request<CashfreePayment[]>(`/orders/${encode(orderId)}/payments`);
export const fetchCashfreeRefund = (orderId: string, refundId: string) => request<CashfreeRefund>(`/orders/${encode(orderId)}/refunds/${encode(refundId)}`);
export const fetchCashfreeVendor = (vendorId: string) => request<CashfreeVendor>(`/easy-split/vendors/${encode(vendorId)}`);

/** Creates the refund, or returns the existing one when the same refund ID was already submitted. */
export async function createCashfreeRefund(orderId: string, body: { refund_id: string } & Record<string, unknown>) {
  try {
    return await request<CashfreeRefund>(`/orders/${encode(orderId)}/refunds`, { method: "POST", body });
  } catch (error) {
    if (error instanceof CashfreeApiError && error.status === 409) return fetchCashfreeRefund(orderId, body.refund_id);
    throw error;
  }
}

let verifier: Cashfree | null = null;

/**
 * Verifies the x-webhook-signature over the untouched raw body with Cashfree's official SDK. The SDK's Sentry
 * error reporting (on by default) is disabled so payment data never leaves this server through it.
 */
export function verifyCashfreeWebhook(signature: string, rawBody: string, timestamp: string) {
  assertEnabled();
  verifier ??= new Cashfree(
    env.CASHFREE_ENVIRONMENT === "production" ? CFEnvironment.PRODUCTION : CFEnvironment.SANDBOX,
    env.CASHFREE_CLIENT_ID,
    env.CASHFREE_CLIENT_SECRET,
    undefined,
    undefined,
    undefined,
    false,
  );
  try {
    return verifier.PGVerifyWebhookSignature(signature, rawBody, timestamp).object as { type?: string; data?: Record<string, unknown> };
  } catch {
    return null;
  }
}
