import { prisma } from "./prisma";
import { listenRetentionCutoff } from "./listens";

export function startListenPruneSchedule(intervalMs = 6 * 60 * 60_000) {
  const run = () => prisma.listenRecord.deleteMany({ where: { day: { lt: listenRetentionCutoff() } } })
    .catch((error) => console.error("Listen pruning failed", error instanceof Error ? error.message : "unknown error"));
  setTimeout(run, 120_000).unref();
  setInterval(run, intervalMs).unref();
}
