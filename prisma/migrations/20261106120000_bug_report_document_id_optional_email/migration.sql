-- AlterTable
ALTER TABLE "BugReport" ADD COLUMN     "documentId" TEXT,
ALTER COLUMN "email" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "BugReport_documentId_idx" ON "BugReport"("documentId");
