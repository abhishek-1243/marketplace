import { permanentKeysForSession, stagingPrefix } from "./upload-session";

export type UncleanedSession = { id: string; producerId: string; status: "EXPIRED" | "PUBLISHED" };

export type SessionCleanupStore = {
  countExpirable(now: Date): Promise<number>;
  expireAbandoned(now: Date): Promise<number>;
  listUncleared(limit: number): Promise<UncleanedSession[]>;
  referencedKeys(assetKeys: string[], coverKeys: string[]): Promise<Set<string>>;
  markCleared(id: string, now: Date): Promise<void>;
  pruneExpired(before: Date): Promise<number>;
};

export type StagingStorage = {
  clearPrefix(prefix: string): Promise<{ objects: number; multipartUploads: number }>;
  deleteKeys(keys: string[]): Promise<void>;
};

export type BucketObject = { key: string; lastModified: Date; sizeBytes: number };

const PERMANENT_UPLOAD_KEY = /^beats\/(preview|mp3|wav|stems|pack)\/[^/]+\/[^/]+$/;
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const AUDIT_GRACE_MS = 24 * 60 * 60 * 1000;

export const isPermanentUploadKey = (key: string) => PERMANENT_UPLOAD_KEY.test(key) && !key.includes("..");

export async function cleanupUploadSessions({ store, storage, apply = true, now = new Date(), limit = 200 }: {
  store: SessionCleanupStore;
  storage: StagingStorage;
  apply?: boolean;
  now?: Date;
  limit?: number;
}) {
  const report = { apply, expired: 0, cleared: [] as string[], failed: [] as string[], objectsDeleted: 0, multipartAborted: 0, unpublishedCopiesChecked: 0, pruned: 0 };
  if (!apply) {
    report.expired = await store.countExpirable(now);
    report.cleared = (await store.listUncleared(limit)).map((session) => session.id);
    return report;
  }
  report.expired = await store.expireAbandoned(now);
  for (const session of await store.listUncleared(limit)) {
    try {
      const prefix = stagingPrefix(session.id);
      if (session.status === "EXPIRED") {
        const { assets, covers } = permanentKeysForSession(session.producerId, session.id);
        const referenced = await store.referencedKeys(assets, covers);
        if (referenced.size) throw new Error("An expired session's permanent key is referenced by a listing");
        await storage.deleteKeys([...assets, ...covers]);
        report.unpublishedCopiesChecked += assets.length + covers.length;
      }
      const result = await storage.clearPrefix(prefix);
      report.objectsDeleted += result.objects;
      report.multipartAborted += result.multipartUploads;
      await store.markCleared(session.id, now);
      report.cleared.push(session.id);
    } catch {
      report.failed.push(session.id);
    }
  }
  report.pruned = await store.pruneExpired(new Date(now.getTime() - RETENTION_MS));
  return report;
}

export async function auditUntrackedUploads({ objects, trackedKeys, now = new Date(), sampleSize = 20 }: {
  objects: AsyncIterable<BucketObject[]>;
  trackedKeys: (keys: string[]) => Promise<Set<string>>;
  now?: Date;
  sampleSize?: number;
}) {
  const cutoff = new Date(now.getTime() - AUDIT_GRACE_MS);
  const report = { scanned: 0, untracked: 0, untrackedBytes: 0, sample: [] as string[] };
  for await (const page of objects) {
    const candidates = page.filter((object) => isPermanentUploadKey(object.key));
    report.scanned += candidates.length;
    const old = candidates.filter((object) => object.lastModified < cutoff);
    const tracked = old.length ? await trackedKeys(old.map((object) => object.key)) : new Set<string>();
    for (const object of old) {
      if (tracked.has(object.key)) continue;
      report.untracked += 1;
      report.untrackedBytes += object.sizeBytes;
      if (report.sample.length < sampleSize) report.sample.push(object.key);
    }
  }
  return report;
}
