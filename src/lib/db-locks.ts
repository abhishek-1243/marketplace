import type { Prisma } from "@prisma/client";

/**
 * Transaction-scoped PostgreSQL advisory lock on a text key (released at commit or rollback).
 * pg_advisory_xact_lock() returns `void`, which Prisma's $queryRaw cannot deserialise ("Failed to deserialize column
 * of type 'void'"), so the call runs in a subquery and the statement returns a plain integer instead.
 */
export async function advisoryLock(tx: Prisma.TransactionClient, key: string) {
  await tx.$queryRaw`SELECT 1 AS locked FROM (SELECT pg_advisory_xact_lock(hashtext(${key}))) AS acquired`;
}
