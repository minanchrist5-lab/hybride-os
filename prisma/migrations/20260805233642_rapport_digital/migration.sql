-- CreateEnum
CREATE TYPE "StatutRapport" AS ENUM ('BROUILLON', 'VALIDE', 'ENVOYE');

-- CreateTable
CREATE TABLE "rapports_digitaux" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "mois" TIMESTAMP(3) NOT NULL,
    "chiffres" JSONB NOT NULL,
    "synthese" TEXT,
    "faitsMarquants" JSONB NOT NULL DEFAULT '[]',
    "recommandations" JSONB NOT NULL DEFAULT '[]',
    "modele" TEXT,
    "genereLe" TIMESTAMP(3),
    "statut" "StatutRapport" NOT NULL DEFAULT 'BROUILLON',
    "valideParId" TEXT,
    "valideLe" TIMESTAMP(3),
    "envoyeLe" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rapports_digitaux_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rapports_digitaux_organizationId_statut_idx" ON "rapports_digitaux"("organizationId", "statut");

-- CreateIndex
CREATE UNIQUE INDEX "rapports_digitaux_brandId_mois_key" ON "rapports_digitaux"("brandId", "mois");

-- AddForeignKey
ALTER TABLE "rapports_digitaux" ADD CONSTRAINT "rapports_digitaux_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

