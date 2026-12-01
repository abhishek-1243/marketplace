import { PrismaClient } from "@prisma/client";
import { auditUntrackedUploads, cleanupUploadSessions } from "../src/lib/upload-session-cleanup";
import { listingAssetKeys, listPermanentUploads, mediaS3Client, sessionCleanupStore, stagingStorage } from "../src/lib/upload-session-jobs";

const USAGE = `Usage: npm run uploads:cleanup -- [--apply] [--audit]

The web service runs this cleanup automatically every 15 minutes. Use this command to inspect or force a run.
Default is a dry run that lists what would be cleaned without changing anything.
  --apply   Expire abandoned upload sessions and delete their staging files (beats/staging/<session>/ only).
  --audit   Also report permanent beats/ files that no listing references. Never deletes.`;

const args = process.argv.slice(2);
if (args.includes("--help") || args.some((arg) => !["--apply", "--audit"].includes(arg))) {
  console.log(USAGE);
  process.exit(args.includes("--help") ? 0 : 1);
}
const bucket = process.env.AWS_S3_MEDIA_BUCKET;
if (!bucket || !process.env.AWS_REGION || !process.env.DATABASE_URL) {
  console.error("DATABASE_URL, AWS_REGION and AWS_S3_MEDIA_BUCKET must be set");
  process.exit(1);
}
const apply = args.includes("--apply");
const db = new PrismaClient();
const s3 = mediaS3Client();

async function main() {
  const report = await cleanupUploadSessions({ apply, store: sessionCleanupStore(db), storage: stagingStorage(s3, bucket!) });
  if (apply) {
    console.log(`Expired ${report.expired} abandoned sessions. Cleared staging for ${report.cleared.length} sessions: ${report.objectsDeleted} files deleted, ${report.multipartAborted} unfinished uploads aborted. Pruned ${report.pruned} old session records.`);
    for (const id of report.failed) console.log(`  deferred ${id} (retried on the next run)`);
  } else {
    console.log(`Dry run: ${report.expired} sessions would expire; ${report.cleared.length} expired or published sessions still have staging files.`);
    for (const id of report.cleared) console.log(`  would clear beats/staging/${id}/`);
    console.log("Re-run with --apply to clean them.");
  }
  if (args.includes("--audit")) {
    const audit = await auditUntrackedUploads({ objects: listPermanentUploads(s3, bucket!), trackedKeys: listingAssetKeys(db) });
    console.log(`Audit: ${audit.scanned} permanent beats/ files; ${audit.untracked} (${(audit.untrackedBytes / 1024 / 1024).toFixed(1)} MiB) older than 24 hours have no listing. Not deleted; review manually.`);
    for (const key of audit.sample) console.log(`  untracked ${key}`);
  }
  if (report.failed.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}).finally(() => db.$disconnect());
