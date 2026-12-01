import { AbortMultipartUploadCommand, DeleteObjectsCommand, ListMultipartUploadsCommand, ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";
import type { PrismaClient } from "@prisma/client";
import { STAGING_ROOT, STALE_FINALIZING_MS } from "./upload-session";
import type { BucketObject, SessionCleanupStore, StagingStorage, UncleanedSession } from "./upload-session-cleanup";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const SESSION_PERMANENT_KEY = new RegExp(`^(beats/(preview|mp3|wav|stems|pack)/[A-Za-z0-9_-]+/${UUID}\\.(mp3|wav|zip)|profile/[A-Za-z0-9_-]+/${UUID}-cover\\.(jpg|png|webp))$`);

export function mediaS3Client() {
  const { AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY } = process.env;
  return new S3Client({
    region: AWS_REGION,
    credentials: AWS_ACCESS_KEY_ID && AWS_SECRET_ACCESS_KEY ? { accessKeyId: AWS_ACCESS_KEY_ID, secretAccessKey: AWS_SECRET_ACCESS_KEY } : undefined,
  });
}

export function sessionCleanupStore(db: PrismaClient): SessionCleanupStore {
  const abandoned = (now: Date) => ({
    OR: [
      { status: "OPEN" as const, expiresAt: { lt: now } },
      { status: "FINALIZING" as const, expiresAt: { lt: now }, finalizingAt: { lt: new Date(now.getTime() - STALE_FINALIZING_MS) } },
    ],
  });
  return {
    countExpirable: (now) => db.uploadSession.count({ where: abandoned(now) }),
    expireAbandoned: async (now) => (await db.uploadSession.updateMany({ where: abandoned(now), data: { status: "EXPIRED", finalizingAt: null } })).count,
    listUncleared: async (limit) => (await db.uploadSession.findMany({
      where: { status: { in: ["EXPIRED", "PUBLISHED"] }, stagingClearedAt: null },
      orderBy: { updatedAt: "asc" }, take: limit, select: { id: true, producerId: true, status: true },
    })) as UncleanedSession[],
    referencedKeys: async (assetKeys, coverKeys) => {
      const [assets, listings] = await Promise.all([
        db.listingAsset.findMany({ where: { objectKey: { in: assetKeys } }, select: { objectKey: true } }),
        db.listing.findMany({ where: { OR: coverKeys.map((key) => ({ coverArt: { endsWith: `/${key}` } })) }, select: { coverArt: true } }),
      ]);
      return new Set([...assets.map((row) => row.objectKey), ...coverKeys.filter((key) => listings.some((row) => row.coverArt?.endsWith(`/${key}`)))]);
    },
    markCleared: async (id, now) => { await db.uploadSession.update({ where: { id }, data: { stagingClearedAt: now } }); },
    pruneExpired: async (before) => (await db.uploadSession.deleteMany({ where: { status: "EXPIRED", stagingClearedAt: { lt: before } } })).count,
  };
}

export function stagingStorage(s3: S3Client, bucket: string): StagingStorage {
  return {
    async clearPrefix(prefix) {
      if (!prefix.startsWith(STAGING_ROOT) || !prefix.endsWith("/") || prefix.length <= STAGING_ROOT.length + 1) throw new Error("Refusing to clear outside a staging session");
      let objects = 0;
      let ContinuationToken: string | undefined;
      do {
        const page = await s3.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ContinuationToken }));
        const keys = (page.Contents ?? []).map((object) => object.Key).filter((key): key is string => Boolean(key?.startsWith(prefix)));
        if (keys.length) {
          const result = await s3.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true } }));
          if (result.Errors?.length) throw new Error(`Could not delete ${result.Errors.length} staging objects`);
          objects += keys.length;
        }
        ContinuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (ContinuationToken);
      let multipartUploads = 0;
      let KeyMarker: string | undefined;
      let UploadIdMarker: string | undefined;
      do {
        const page = await s3.send(new ListMultipartUploadsCommand({ Bucket: bucket, Prefix: prefix, KeyMarker, UploadIdMarker }));
        for (const upload of page.Uploads ?? []) {
          if (!upload.Key?.startsWith(prefix) || !upload.UploadId) continue;
          await s3.send(new AbortMultipartUploadCommand({ Bucket: bucket, Key: upload.Key, UploadId: upload.UploadId }));
          multipartUploads += 1;
        }
        [KeyMarker, UploadIdMarker] = page.IsTruncated ? [page.NextKeyMarker, page.NextUploadIdMarker] : [undefined, undefined];
      } while (KeyMarker);
      return { objects, multipartUploads };
    },
    async deleteKeys(keys) {
      if (keys.some((key) => !SESSION_PERMANENT_KEY.test(key))) throw new Error("Refusing to delete a key that is not a session copy");
      for (let index = 0; index < keys.length; index += 1000) {
        const result = await s3.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: keys.slice(index, index + 1000).map((Key) => ({ Key })), Quiet: true } }));
        if (result.Errors?.length) throw new Error(`Could not delete ${result.Errors.length} unpublished copies`);
      }
    },
  };
}

export async function* listPermanentUploads(s3: S3Client, bucket: string): AsyncIterable<BucketObject[]> {
  let ContinuationToken: string | undefined;
  do {
    const page = await s3.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: "beats/", ContinuationToken }));
    yield (page.Contents ?? []).flatMap((object) => object.Key && object.LastModified && !object.Key.startsWith(STAGING_ROOT) ? [{ key: object.Key, lastModified: object.LastModified, sizeBytes: object.Size ?? 0 }] : []);
    ContinuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (ContinuationToken);
}

export const listingAssetKeys = (db: PrismaClient) => async (keys: string[]) =>
  new Set((await db.listingAsset.findMany({ where: { objectKey: { in: keys } }, select: { objectKey: true } })).map((row) => row.objectKey));
