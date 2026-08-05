-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "origineRef" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "tasks_organizationId_origineRef_key" ON "tasks"("organizationId", "origineRef");

