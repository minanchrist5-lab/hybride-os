-- CreateTable
CREATE TABLE "brainstormings" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "briefId" TEXT,
    "titre" TEXT NOT NULL,
    "sujet" TEXT NOT NULL,
    "consignes" TEXT,
    "cadrage" TEXT,
    "contenu" JSONB,
    "modele" TEXT,
    "genereLe" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "brainstormings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "brainstormings_brandId_idx" ON "brainstormings"("brandId");

-- CreateIndex
CREATE INDEX "brainstormings_organizationId_idx" ON "brainstormings"("organizationId");

-- AddForeignKey
ALTER TABLE "brainstormings" ADD CONSTRAINT "brainstormings_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brainstormings" ADD CONSTRAINT "brainstormings_briefId_fkey" FOREIGN KEY ("briefId") REFERENCES "briefs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
