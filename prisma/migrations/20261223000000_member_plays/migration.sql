-- AlterTable
ALTER TABLE "Listing" ADD COLUMN "memberPlays" INTEGER NOT NULL DEFAULT 0;

-- Backfill from the listen records still kept (about three days). Account listeners use the key "u:<userId>".
UPDATE "Listing" AS l
SET "memberPlays" = r.count
FROM (
  SELECT "listingId", COUNT(*)::INTEGER AS count
  FROM "ListenRecord"
  WHERE "listenerKey" LIKE 'u:%'
  GROUP BY "listingId"
) AS r
WHERE l."id" = r."listingId";
