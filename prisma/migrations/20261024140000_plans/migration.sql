-- CreateEnum
CREATE TYPE "PlanRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "Shop" ADD COLUMN     "paidServices" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "paidUntil" TIMESTAMP(3),
ADD COLUMN     "services" TEXT[] DEFAULT ARRAY['bills', 'items', 'udhaar', 'expenses']::TEXT[],
ADD COLUMN     "trialEndsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "PlanRequest" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "services" TEXT[],
    "months" INTEGER NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "reference" TEXT,
    "status" "PlanRequestStatus" NOT NULL DEFAULT 'PENDING',
    "requestedBy" TEXT,
    "decidedBy" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlanRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlanRequest_status_createdAt_idx" ON "PlanRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "PlanRequest_shopId_createdAt_idx" ON "PlanRequest"("shopId", "createdAt");

-- AddForeignKey
ALTER TABLE "PlanRequest" ADD CONSTRAINT "PlanRequest_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Existing shops start a fresh 14-day free trial, so nothing locks the day this ships.
UPDATE "Shop" SET "trialEndsAt" = CURRENT_TIMESTAMP + INTERVAL '14 days';
