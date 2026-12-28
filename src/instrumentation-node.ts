// Node.js-only start-up work, loaded from instrumentation.ts. Kept in its own module so the Edge build (used by
// middleware) never bundles Node built-ins such as node:crypto.
export async function registerNode() {
  if (process.env.NODE_ENV === "production") {
    const { startListenPruneSchedule } = await import("./lib/listen-prune-schedule");
    startListenPruneSchedule();
  }
  const minutes = Number(process.env.UPLOAD_CLEANUP_INTERVAL_MINUTES || (process.env.NODE_ENV === "production" ? 15 : 0));
  if (!Number.isFinite(minutes) || minutes <= 0) return;
  const { startUploadCleanupSchedule } = await import("./lib/upload-cleanup-schedule");
  startUploadCleanupSchedule(Math.max(1, minutes) * 60_000);
}
