import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import ManualPayoutAction from "../ManualPayoutAction";
export const dynamic = "force-dynamic";
export const metadata = { title: "Producer payout ledger", robots: { index: false } };
export default async function PayoutLedger({ searchParams }: { searchParams: Promise<{ page?: string; all?: string }> }) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "ADMIN") redirect("/");
  const filters = await searchParams;
  const all = filters.all === "1";
  const page = Math.min(100000, Math.max(1, Math.floor(Number(filters.page) || 1)));
  const where = { order: { settlementMode: "MANUAL" }, ...(all ? {} : { OR: [{ status: { in: ["PENDING", "FAILED", "PROCESSING"] as ("PENDING" | "FAILED" | "PROCESSING")[] } }, { recoveryDuePaise: { gt: 0 } }] }) };
  const [rows, count, totals] = await Promise.all([
    prisma.payout.findMany({ where, take: 50, skip: (page - 1) * 50, orderBy: [{ createdAt: "asc" }, { id: "asc" }], include: { order: { include: { producer: { select: { username: true, payoutAccountId: true } } } } } }),
    prisma.payout.count({ where }),
    prisma.payout.aggregate({ where, _sum: { amount: true, recoveryDuePaise: true } }),
  ]);
  return <div className="site-shell py-10"><h1 className="text-2xl font-semibold">Outstanding producer ledger</h1><p className="mt-3 text-sm">{count} entries. Gross amounts on listed entries ₹{totals._sum.amount ?? 0} (includes already-paid entries awaiting recovery; not a net bank liability). Recovery due ₹{((totals._sum.recoveryDuePaise ?? 0) / 100).toFixed(2)}.</p><p className="mt-2 text-sm">No button sends money. Match each transfer to the approved private beneficiary record. Record tax withholding per your CA; tax remittance and filing remain separate obligations.</p>
    <div className="mt-5 grid gap-4 md:grid-cols-2">{rows.map(p => <article key={p.id} className="surface rounded-xl p-5"><h2 className="font-semibold">@{p.order.producer.username} · ₹{p.amount}</h2><p className="break-all text-xs">Order {p.orderId} · {p.order.status} · {p.status}</p><p className="mt-2 text-sm">Eligible {p.eligibleAt?.toISOString() ?? "legacy / not eligible"} · verification record {p.order.producer.payoutAccountId ?? "missing"}</p><p className="text-sm">Held: {p.holdReason ?? "no"} · tax withheld ₹{(p.withheldPaise / 100).toFixed(2)} · completed reference {p.manualTransferRef ?? "none"}</p><ManualPayoutAction orderId={p.orderId} amount={p.amount} status={p.status} recovery={p.recoveryDuePaise} /></article>)}</div>
    <nav className="mt-6 flex gap-5"><Link href={all ? "?" : "?all=1"}>{all ? "Outstanding only" : "All payment history"}</Link>{page > 1 && <Link href={`?page=${page - 1}&all=${all ? "1" : "0"}`}>Previous</Link>}{page * 50 < count && <Link href={`?page=${page + 1}&all=${all ? "1" : "0"}`}>Next</Link>}<Link href="/admin">Back to admin</Link></nav>
  </div>;
}
