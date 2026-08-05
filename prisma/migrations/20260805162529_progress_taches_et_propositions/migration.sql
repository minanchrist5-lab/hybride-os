-- CreateEnum
CREATE TYPE "SourceProposition" AS ENUM ('LOOP_PDF', 'EXCEL', 'EMAIL', 'MANUELLE');

-- CreateEnum
CREATE TYPE "StatutProposition" AS ENUM ('EN_ATTENTE', 'ACCEPTEE', 'ECARTEE');

-- AlterTable
ALTER TABLE "tasks" ALTER COLUMN "projectId" DROP NOT NULL,
ALTER COLUMN "brandId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "task_proposals" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "source" "SourceProposition" NOT NULL,
    "origine" TEXT NOT NULL,
    "origineRef" TEXT,
    "titre" TEXT NOT NULL,
    "description" TEXT,
    "echeance" TIMESTAMP(3),
    "priorite" "TaskPriority" NOT NULL DEFAULT 'NORMALE',
    "brandId" TEXT,
    "projectId" TEXT,
    "assigneeId" TEXT,
    "confiance" "FieldConfidence" NOT NULL DEFAULT 'HYPOTHESE',
    "statut" "StatutProposition" NOT NULL DEFAULT 'EN_ATTENTE',
    "taskId" TEXT,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "progress_scans" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "source" "SourceProposition" NOT NULL,
    "origine" TEXT NOT NULL,
    "lanceParId" TEXT,
    "examines" INTEGER NOT NULL DEFAULT 0,
    "proposes" INTEGER NOT NULL DEFAULT 0,
    "ignores" INTEGER NOT NULL DEFAULT 0,
    "erreur" TEXT,
    "dureeMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "progress_scans_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "task_proposals_taskId_key" ON "task_proposals"("taskId");

-- CreateIndex
CREATE INDEX "task_proposals_organizationId_statut_createdAt_idx" ON "task_proposals"("organizationId", "statut", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "task_proposals_organizationId_source_origineRef_key" ON "task_proposals"("organizationId", "source", "origineRef");

-- CreateIndex
CREATE INDEX "progress_scans_organizationId_createdAt_idx" ON "progress_scans"("organizationId", "createdAt");

