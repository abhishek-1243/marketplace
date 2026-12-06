-- CreateTable
CREATE TABLE "ListenRecord" (
    "listingId" TEXT NOT NULL,
    "listenerKey" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListenRecord_pkey" PRIMARY KEY ("listingId","listenerKey","day")
);

-- CreateIndex
CREATE INDEX "ListenRecord_day_idx" ON "ListenRecord"("day");

-- AddForeignKey
ALTER TABLE "ListenRecord" ADD CONSTRAINT "ListenRecord_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
