-- CreateTable
CREATE TABLE "BugReport" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "whatHappened" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BugReport_pkey" PRIMARY KEY ("id")
);
