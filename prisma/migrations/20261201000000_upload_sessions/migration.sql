-- CreateEnum
CREATE TYPE "UploadSlot" AS ENUM ('PREVIEW', 'MP3', 'WAV', 'STEMS', 'PACK', 'COVER');

-- CreateEnum
CREATE TYPE "UploadSessionStatus" AS ENUM ('OPEN', 'FINALIZING', 'PUBLISHED', 'EXPIRED');

-- CreateTable
CREATE TABLE "UploadSession" (
    "id" TEXT NOT NULL,
    "producerId" TEXT NOT NULL,
    "status" "UploadSessionStatus" NOT NULL DEFAULT 'OPEN',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "finalizingAt" TIMESTAMP(3),
    "listingId" TEXT,
    "stagingClearedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UploadSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UploadSessionFile" (
    "sessionId" TEXT NOT NULL,
    "slot" "UploadSlot" NOT NULL,
    "objectKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "multipartUploadId" TEXT,
    "etag" TEXT,
    "checksum" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UploadSessionFile_pkey" PRIMARY KEY ("sessionId","slot")
);

-- CreateIndex
CREATE UNIQUE INDEX "UploadSession_listingId_key" ON "UploadSession"("listingId");

-- CreateIndex
CREATE INDEX "UploadSession_status_expiresAt_idx" ON "UploadSession"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "UploadSession_producerId_status_idx" ON "UploadSession"("producerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "UploadSessionFile_objectKey_key" ON "UploadSessionFile"("objectKey");

-- CreateIndex
CREATE INDEX "ListingAsset_objectKey_idx" ON "ListingAsset"("objectKey");

-- AddForeignKey
ALTER TABLE "UploadSession" ADD CONSTRAINT "UploadSession_producerId_fkey" FOREIGN KEY ("producerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UploadSession" ADD CONSTRAINT "UploadSession_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UploadSessionFile" ADD CONSTRAINT "UploadSessionFile_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "UploadSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
