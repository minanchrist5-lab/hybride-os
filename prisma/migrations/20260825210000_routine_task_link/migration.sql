-- AlterTable
ALTER TABLE "routine_activites" ADD COLUMN "taskId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "routine_activites_userId_taskId_key" ON "routine_activites"("userId", "taskId");
