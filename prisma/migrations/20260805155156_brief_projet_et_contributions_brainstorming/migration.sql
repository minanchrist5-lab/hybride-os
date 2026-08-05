-- CreateEnum
CREATE TYPE "TypeContribution" AS ENUM ('IDEE', 'QUESTION', 'REFERENCE', 'RISQUE');

-- AlterTable
ALTER TABLE "projects" ADD COLUMN     "briefId" TEXT;

-- CreateTable
CREATE TABLE "brainstorming_contributions" (
    "id" TEXT NOT NULL,
    "brainstormingId" TEXT NOT NULL,
    "authorId" TEXT,
    "type" "TypeContribution" NOT NULL DEFAULT 'IDEE',
    "contenu" TEXT NOT NULL,
    "retenue" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "brainstorming_contributions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "brainstorming_contributions_brainstormingId_retenue_idx" ON "brainstorming_contributions"("brainstormingId", "retenue");

-- CreateIndex
CREATE INDEX "brainstorming_contributions_authorId_idx" ON "brainstorming_contributions"("authorId");

-- CreateIndex
CREATE UNIQUE INDEX "projects_briefId_key" ON "projects"("briefId");

-- AddForeignKey
ALTER TABLE "brainstorming_contributions" ADD CONSTRAINT "brainstorming_contributions_brainstormingId_fkey" FOREIGN KEY ("brainstormingId") REFERENCES "brainstormings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brainstorming_contributions" ADD CONSTRAINT "brainstorming_contributions_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_briefId_fkey" FOREIGN KEY ("briefId") REFERENCES "briefs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

