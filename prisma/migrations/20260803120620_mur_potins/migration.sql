-- CreateTable
CREATE TABLE "potins" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "contenu" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "potins_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "potins_organizationId_createdAt_idx" ON "potins"("organizationId", "createdAt");
