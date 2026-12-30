-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "shareToken" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "Shop" ADD COLUMN     "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata';

-- CreateIndex
CREATE UNIQUE INDEX "Sale_shareToken_key" ON "Sale"("shareToken");

