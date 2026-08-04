-- CreateEnum
CREATE TYPE "StatutBrief" AS ENUM ('BROUILLON', 'QUALIFIE', 'ARCHIVE');

-- CreateTable
CREATE TABLE "briefs" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "texteSource" TEXT NOT NULL,
    "synthese" TEXT,
    "analyse" JSONB,
    "modele" TEXT,
    "genereLe" TIMESTAMP(3),
    "statut" "StatutBrief" NOT NULL DEFAULT 'BROUILLON',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "briefs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "briefs_brandId_statut_idx" ON "briefs"("brandId", "statut");

-- CreateIndex
CREATE INDEX "briefs_organizationId_idx" ON "briefs"("organizationId");

-- AddForeignKey
ALTER TABLE "briefs" ADD CONSTRAINT "briefs_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;
