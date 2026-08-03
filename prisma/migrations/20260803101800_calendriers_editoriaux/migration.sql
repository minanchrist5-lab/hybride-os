-- CreateEnum
CREATE TYPE "Plateforme" AS ENUM ('FACEBOOK', 'INSTAGRAM', 'TIKTOK', 'LINKEDIN', 'X', 'YOUTUBE', 'WHATSAPP', 'SITE_WEB', 'AUTRE');

-- CreateEnum
CREATE TYPE "FormatPublication" AS ENUM ('IMAGE', 'CARROUSEL', 'VIDEO', 'REEL', 'STORY', 'TEXTE', 'ARTICLE', 'LIVE');

-- CreateEnum
CREATE TYPE "StatutPublication" AS ENUM ('IDEE', 'A_REDIGER', 'A_CREER', 'VALIDATION_INTERNE', 'VALIDATION_CLIENT', 'CORRECTIONS', 'PROGRAMME', 'PUBLIE', 'ANNULE');

-- CreateTable
CREATE TABLE "content_pillars" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "couleur" TEXT NOT NULL DEFAULT '#3b6fd4',
    "partCible" INTEGER NOT NULL DEFAULT 25,
    "position" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_pillars_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaigns" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "objectif" TEXT,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "projectId" TEXT,
    "couleur" TEXT NOT NULL DEFAULT '#f26522',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "key_dates" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "brandId" TEXT,
    "label" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "recurrentAnnuel" BOOLEAN NOT NULL DEFAULT true,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "key_dates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "editorial_calendars" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "mois" TIMESTAMP(3) NOT NULL,
    "name" TEXT NOT NULL,
    "objectifMensuel" TEXT,
    "ownerId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "editorial_calendars_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "posts" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "calendarId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "campaignId" TEXT,
    "pillarId" TEXT,
    "publishAt" TIMESTAMP(3) NOT NULL,
    "plateforme" "Plateforme" NOT NULL,
    "format" "FormatPublication" NOT NULL DEFAULT 'IMAGE',
    "objectif" TEXT,
    "angle" TEXT,
    "accroche" TEXT,
    "texteVisuel" TEXT,
    "caption" TEXT,
    "appelAction" TEXT,
    "hashtags" TEXT[],
    "responsableTexteId" TEXT,
    "responsableVisuelId" TEXT,
    "statut" "StatutPublication" NOT NULL DEFAULT 'IDEE',
    "validatedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "assetId" TEXT,
    "urlPublication" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "post_variants" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "plateforme" "Plateforme" NOT NULL,
    "caption" TEXT,
    "hashtags" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "post_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "post_performances" (
    "postId" TEXT NOT NULL,
    "impressions" INTEGER,
    "portee" INTEGER,
    "engagements" INTEGER,
    "clics" INTEGER,
    "note" TEXT,
    "saisiLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "saisiParId" TEXT,

    CONSTRAINT "post_performances_pkey" PRIMARY KEY ("postId")
);

-- CreateIndex
CREATE INDEX "content_pillars_brandId_isActive_idx" ON "content_pillars"("brandId", "isActive");

-- CreateIndex
CREATE INDEX "campaigns_brandId_idx" ON "campaigns"("brandId");

-- CreateIndex
CREATE INDEX "key_dates_organizationId_date_idx" ON "key_dates"("organizationId", "date");

-- CreateIndex
CREATE INDEX "editorial_calendars_organizationId_idx" ON "editorial_calendars"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "editorial_calendars_brandId_mois_key" ON "editorial_calendars"("brandId", "mois");

-- CreateIndex
CREATE INDEX "posts_calendarId_publishAt_idx" ON "posts"("calendarId", "publishAt");

-- CreateIndex
CREATE INDEX "posts_brandId_statut_idx" ON "posts"("brandId", "statut");

-- CreateIndex
CREATE INDEX "posts_responsableTexteId_idx" ON "posts"("responsableTexteId");

-- CreateIndex
CREATE INDEX "posts_responsableVisuelId_idx" ON "posts"("responsableVisuelId");

-- CreateIndex
CREATE UNIQUE INDEX "post_variants_postId_plateforme_key" ON "post_variants"("postId", "plateforme");

-- AddForeignKey
ALTER TABLE "content_pillars" ADD CONSTRAINT "content_pillars_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "editorial_calendars" ADD CONSTRAINT "editorial_calendars_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_calendarId_fkey" FOREIGN KEY ("calendarId") REFERENCES "editorial_calendars"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brands"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_pillarId_fkey" FOREIGN KEY ("pillarId") REFERENCES "content_pillars"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_variants" ADD CONSTRAINT "post_variants_postId_fkey" FOREIGN KEY ("postId") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_performances" ADD CONSTRAINT "post_performances_postId_fkey" FOREIGN KEY ("postId") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
