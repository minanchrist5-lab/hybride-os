-- CreateEnum
CREATE TYPE "TypeActivite" AS ENUM ('COCHE', 'MINUTEUR');

-- CreateEnum
CREATE TYPE "FrequenceActivite" AS ENUM ('QUOTIDIEN', 'JOURS_CHOISIS');

-- CreateTable
CREATE TABLE "routine_categories" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "couleur" TEXT NOT NULL,
    "icone" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "routine_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "routine_activites" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "categorieId" TEXT,
    "titre" TEXT NOT NULL,
    "description" TEXT,
    "type" "TypeActivite" NOT NULL DEFAULT 'COCHE',
    "cibleSecondes" INTEGER NOT NULL DEFAULT 0,
    "frequence" "FrequenceActivite" NOT NULL DEFAULT 'QUOTIDIEN',
    "jours" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "archivee" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "routine_activites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "routine_journaux" (
    "id" TEXT NOT NULL,
    "activiteId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "realise" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "routine_journaux_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "routine_categories_userId_position_idx" ON "routine_categories"("userId", "position");

-- CreateIndex
CREATE INDEX "routine_activites_userId_archivee_idx" ON "routine_activites"("userId", "archivee");

-- CreateIndex
CREATE INDEX "routine_journaux_activiteId_date_idx" ON "routine_journaux"("activiteId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "routine_journaux_activiteId_date_key" ON "routine_journaux"("activiteId", "date");

-- AddForeignKey
ALTER TABLE "routine_categories" ADD CONSTRAINT "routine_categories_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "routine_activites" ADD CONSTRAINT "routine_activites_categorieId_fkey" FOREIGN KEY ("categorieId") REFERENCES "routine_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "routine_activites" ADD CONSTRAINT "routine_activites_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "routine_journaux" ADD CONSTRAINT "routine_journaux_activiteId_fkey" FOREIGN KEY ("activiteId") REFERENCES "routine_activites"("id") ON DELETE CASCADE ON UPDATE CASCADE;
