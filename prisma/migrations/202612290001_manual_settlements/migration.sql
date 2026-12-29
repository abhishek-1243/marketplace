-- Preserve historic Easy Split orders. Only newly created orders default to MANUAL.
ALTER TABLE "User" ADD COLUMN "producerAgreementVersion" TEXT,
  ADD COLUMN "producerAgreementAcceptedAt" TIMESTAMP(3), ADD COLUMN "businessAddress" TEXT,
  ADD COLUMN "sellerEmail" TEXT, ADD COLUMN "sellerPhone" TEXT, ADD COLUMN "payoutVerifiedAt" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN "settlementMode" TEXT NOT NULL DEFAULT 'LEGACY_SPLIT';
ALTER TABLE "Order" ALTER COLUMN "settlementMode" SET DEFAULT 'MANUAL';
ALTER TABLE "Agreement" ALTER COLUMN "acceptedAt" DROP NOT NULL;
ALTER TABLE "Payout" ADD COLUMN "manualTransferRef" TEXT, ADD COLUMN "paidAt" TIMESTAMP(3),
  ADD COLUMN "eligibleAt" TIMESTAMP(3), ADD COLUMN "withheldPaise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "paidPaise" INTEGER, ADD COLUMN "recoveryDuePaise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "holdReason" TEXT;
CREATE UNIQUE INDEX "Payout_manualTransferRef_key" ON "Payout"("manualTransferRef");
ALTER TABLE "Listing" ADD COLUMN "priorLicenceDisclosure" TEXT;
ALTER TABLE "Payout" ADD CONSTRAINT "Payout_manual_amounts_check" CHECK (
  "withheldPaise" >= 0 AND "withheldPaise" <= "amount" * 100 AND
  ("paidPaise" IS NULL OR "paidPaise" >= 0) AND "recoveryDuePaise" >= 0);
