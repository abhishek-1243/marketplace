export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NODE_ENV === "production") {
    const { startListenPruneSchedule } = await import("./lib/listen-prune-schedule");
    startListenPruneSchedule();
  }
  const minutes = Number(process.env.UPLOAD_CLEANUP_INTERVAL_MINUTES || (process.env.NODE_ENV === "production" ? 15 : 0));
  if (!Number.isFinite(minutes) || minutes <= 0) return;
  const { startUploadCleanupSchedule } = await import("./lib/upload-cleanup-schedule");
  startUploadCleanupSchedule(Math.max(1, minutes) * 60_000);
}
