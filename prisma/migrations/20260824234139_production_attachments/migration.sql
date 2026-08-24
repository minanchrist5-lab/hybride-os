-- CreateTable
CREATE TABLE "production_attachments" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "legende" TEXT,
    "url" TEXT,
    "assetId" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "production_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "production_attachments_dossierId_idx" ON "production_attachments"("dossierId");

-- AddForeignKey
ALTER TABLE "production_attachments" ADD CONSTRAINT "production_attachments_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "production_dossiers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
