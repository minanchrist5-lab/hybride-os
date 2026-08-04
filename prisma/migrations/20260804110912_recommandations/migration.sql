-- CreateEnum
CREATE TYPE "StatutRecommandation" AS ENUM ('BROUILLON', 'A_VALIDER', 'VALIDEE', 'ARCHIVE');

-- CreateTable
CREATE TABLE "recommandations" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "briefId" TEXT,
    "titre" TEXT NOT NULL,
    "consignes" TEXT,
    "synthese" TEXT,
    "contenu" JSONB,
    "modele" TEXT,
    "genereLe" TIMESTAMP(3),
    "statut" "StatutRecommandation" NOT NULL DEFAULT 'A_VALIDER',
    "valideePar" TEXT,
    "valideeLe" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recommandations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "recommandations_brandId_statut_idx" ON "recommandations"("brandId", "statut");

-- CreateIndex
CREATE INDEX "recommandations_organizationId_idx" ON "recommandations"("organizationId");

-- AddForeignKey
ALTER TABLE "recommandations" ADD CONSTRAINT "recommandations_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recommandations" ADD CONSTRAINT "recommandations_briefId_fkey" FOREIGN KEY ("briefId") REFERENCES "briefs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
