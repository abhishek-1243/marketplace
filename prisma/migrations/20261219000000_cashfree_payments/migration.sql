-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('PENDING', 'SUCCESS', 'FAILED');

-- AlterTable: producers receive their split through a Cashfree Easy Split vendor. The legacy Razorpay
-- payoutAccountId column is left untouched for history; it is no longer read.
ALTER TABLE "User" ADD COLUMN "cashfreeVendorId" TEXT;

-- AlterTable: new payments default to Cashfree; existing rows keep their recorded provider.
ALTER TABLE "Payment" ALTER COLUMN "provider" SET DEFAULT 'CASHFREE',
ADD COLUMN "refundId" TEXT,
ADD COLUMN "refundStatus" "RefundStatus",
ADD COLUMN "refundRequestedAt" TIMESTAMP(3),
ADD COLUMN "refundedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "VendorSettlement" (
    "id" TEXT NOT NULL,
    "settlementId" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "utr" TEXT,
    "paymentFrom" TIMESTAMP(3),
    "paymentTill" TIMESTAMP(3),
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VendorSettlement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_cashfreeVendorId_key" ON "User"("cashfreeVendorId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_refundId_key" ON "Payment"("refundId");

-- CreateIndex
CREATE UNIQUE INDEX "VendorSettlement_settlementId_key" ON "VendorSettlement"("settlementId");

-- CreateIndex
CREATE INDEX "VendorSettlement_vendorId_idx" ON "VendorSettlement"("vendorId");
