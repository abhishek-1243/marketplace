import { payoutNetPaise } from "./commerce-policy";
export type ManualPayout = { status: string; amount: number; eligibleAt: Date | null; holdReason: string | null; recoveryDuePaise: number; withheldPaise: number };
export function canStartManualPayout(p: ManualPayout, order: { status: string; settlementMode: string; refundStatus?: string | null }, now: Date) {
  return order.settlementMode === "MANUAL" && order.status === "PAID" && !["PENDING", "SUCCESS"].includes(order.refundStatus ?? "")
    && ["PENDING", "FAILED"].includes(p.status) && p.eligibleAt !== null && p.eligibleAt <= now && !p.holdReason && p.recoveryDuePaise === 0;
}
export function validateTransfer(grossRupees: number, withheldPaise: number, paidPaise: number) {
  if (payoutNetPaise(grossRupees, withheldPaise) !== paidPaise) throw new Error("Bank payment must equal gross proceeds less recorded withholding");
}
