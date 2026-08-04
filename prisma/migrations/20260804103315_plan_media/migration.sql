-- CreateEnum
CREATE TYPE "ObjectifPublicitaire" AS ENUM ('NOTORIETE_MARQUE', 'COUVERTURE', 'TRAFIC_SITE', 'INTERACTIONS', 'RECRUTEMENT_FOLLOWERS', 'INSTALLATIONS_APPS', 'VUES_VIDEOS', 'GENERATION_PROSPECTS', 'MESSAGES', 'CONVERSIONS', 'VENTES_CATALOGUE', 'TRAFIC_POINT_VENTE', 'APPELS');

-- AlterTable
ALTER TABLE "posts" ADD COLUMN     "sponsorise" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "post_media" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "plateforme" "Plateforme" NOT NULL,
    "budgetPrevu" INTEGER NOT NULL DEFAULT 0,
    "budgetDepense" INTEGER,
    "dureeJours" INTEGER,
    "audience" TEXT,
    "objectif" "ObjectifPublicitaire",
    "boutonRedirection" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "post_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "calendar_budgets" (
    "id" TEXT NOT NULL,
    "calendarId" TEXT NOT NULL,
    "plateforme" "Plateforme" NOT NULL,
    "objectif" "ObjectifPublicitaire" NOT NULL,
    "budgetPrevu" INTEGER NOT NULL DEFAULT 0,
    "budgetDepense" INTEGER,
    "deltaReporte" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "calendar_budgets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "post_media_postId_idx" ON "post_media"("postId");

-- CreateIndex
CREATE UNIQUE INDEX "post_media_postId_plateforme_key" ON "post_media"("postId", "plateforme");

-- CreateIndex
CREATE INDEX "calendar_budgets_calendarId_idx" ON "calendar_budgets"("calendarId");

-- CreateIndex
CREATE UNIQUE INDEX "calendar_budgets_calendarId_plateforme_objectif_key" ON "calendar_budgets"("calendarId", "plateforme", "objectif");

-- AddForeignKey
ALTER TABLE "post_media" ADD CONSTRAINT "post_media_postId_fkey" FOREIGN KEY ("postId") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_budgets" ADD CONSTRAINT "calendar_budgets_calendarId_fkey" FOREIGN KEY ("calendarId") REFERENCES "editorial_calendars"("id") ON DELETE CASCADE ON UPDATE CASCADE;
