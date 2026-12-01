import { prisma } from "./prisma";
import { cleanupUploadSessions } from "./upload-session-cleanup";
import { mediaS3Client, sessionCleanupStore, stagingStorage } from "./upload-session-jobs";

export function startUploadCleanupSchedule(intervalMs: number) {
  const bucket = process.env.AWS_S3_MEDIA_BUCKET;
  if (!bucket) return;
  const deps = { store: sessionCleanupStore(prisma), storage: stagingStorage(mediaS3Client(), bucket) };
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      const report = await cleanupUploadSessions(deps);
      if (report.expired || report.cleared.length || report.failed.length) {
        console.info(`Upload cleanup: ${report.expired} sessions expired, ${report.cleared.length} cleared, ${report.objectsDeleted} files deleted, ${report.failed.length} deferred`);
      }
    } catch (error) {
      console.error("Upload cleanup failed", error instanceof Error ? error.message : "unknown error");
    } finally {
      running = false;
    }
  };
  setTimeout(run, 60_000).unref();
  setInterval(run, intervalMs).unref();
}
