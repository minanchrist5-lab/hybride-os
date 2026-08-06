-- AlterTable
ALTER TABLE "production_dossiers" ADD COLUMN     "contenu" JSONB,
ADD COLUMN     "genereLe" TIMESTAMP(3),
ADD COLUMN     "modele" TEXT;

