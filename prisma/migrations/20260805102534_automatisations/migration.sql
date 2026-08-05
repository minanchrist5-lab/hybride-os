-- CreateEnum
CREATE TYPE "StatutExecution" AS ENUM ('SUCCES', 'ECHEC', 'IGNOREE');

-- CreateTable
CREATE TABLE "automation_rules" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "description" TEXT,
    "declencheur" TEXT,
    "cron" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Africa/Abidjan',
    "conditions" JSONB NOT NULL DEFAULT '[]',
    "actions" JSONB NOT NULL DEFAULT '[]',
    "responsableId" TEXT,
    "delaiMinutes" INTEGER NOT NULL DEFAULT 0,
    "effetExterne" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "dernierLancement" TIMESTAMP(3),
    "prochainLancement" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "automation_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "automation_runs" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "eventId" TEXT,
    "statut" "StatutExecution" NOT NULL,
    "actionsProduites" JSONB NOT NULL DEFAULT '[]',
    "erreur" TEXT,
    "motif" TEXT,
    "dureeMs" INTEGER,
    "executeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "automation_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "automation_rules_organizationId_active_idx" ON "automation_rules"("organizationId", "active");

-- CreateIndex
CREATE INDEX "automation_rules_declencheur_idx" ON "automation_rules"("declencheur");

-- CreateIndex
CREATE INDEX "automation_runs_ruleId_executeLe_idx" ON "automation_runs"("ruleId", "executeLe");

-- CreateIndex
CREATE INDEX "automation_runs_organizationId_executeLe_idx" ON "automation_runs"("organizationId", "executeLe");

-- AddForeignKey
ALTER TABLE "automation_runs" ADD CONSTRAINT "automation_runs_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "automation_rules"("id") ON DELETE CASCADE ON UPDATE CASCADE;
