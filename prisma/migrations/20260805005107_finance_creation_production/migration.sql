-- CreateEnum
CREATE TYPE "RubriqueIntention" AS ENUM ('VISION', 'INTENTION_STRATEGIQUE', 'INTENTION_CREATIVE', 'INTENTION_REALISATION', 'DIRECTION_PHOTO', 'DIRECTION_VIDEO', 'DIRECTION_CASTING', 'DIRECTION_LUMIERE', 'DIRECTION_DECOR', 'DIRECTION_SON', 'DIRECTION_MONTAGE', 'DIRECTION_COLORIMETRIE', 'JUSTIFICATION');

-- CreateEnum
CREATE TYPE "StatutCreation" AS ENUM ('BROUILLON', 'EN_RELECTURE', 'VALIDEE', 'ARCHIVEE');

-- CreateEnum
CREATE TYPE "NiveauScenario" AS ENUM ('ESSENTIEL', 'RECOMMANDE', 'PREMIUM');

-- CreateEnum
CREATE TYPE "CategorieBudget" AS ENUM ('HONORAIRES', 'PRODUCTION', 'ACHAT_MEDIA', 'PRESTATAIRE', 'DEPLACEMENT', 'MATERIEL', 'IMPRESSION', 'IMPREVUS', 'AUTRE');

-- CreateEnum
CREATE TYPE "StatutLigne" AS ENUM ('PREVUE', 'ENGAGEE', 'FACTUREE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "StatutDevis" AS ENUM ('BROUILLON', 'VALIDATION_INTERNE', 'ENVOYE', 'ACCEPTE', 'REFUSE', 'EXPIRE');

-- CreateEnum
CREATE TYPE "TypeProduction" AS ENUM ('SHOOTING_PHOTO', 'FILM_PUBLICITAIRE', 'SNACK_CONTENT', 'INTERVIEW', 'EVENEMENT', 'MOTION_DESIGN', 'VIDEO_VERTICALE', 'PRODUCTION_IA');

-- CreateEnum
CREATE TYPE "StatutProduction" AS ENUM ('PREPARATION', 'PRET_A_TOURNER', 'EN_TOURNAGE', 'POSTPRODUCTION', 'LIVRE', 'ARCHIVE');

-- CreateEnum
CREATE TYPE "StatutCasting" AS ENUM ('PRESSENTI', 'CONTACTE', 'RETENU', 'ECARTE');

-- CreateTable
CREATE TABLE "intent_notes" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "statut" "StatutCreation" NOT NULL DEFAULT 'BROUILLON',
    "version" INTEGER NOT NULL DEFAULT 1,
    "auteurId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "intent_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "intent_note_sections" (
    "id" TEXT NOT NULL,
    "noteId" TEXT NOT NULL,
    "rubrique" "RubriqueIntention" NOT NULL,
    "contenu" TEXT NOT NULL,
    "origine" "FieldOrigin" NOT NULL DEFAULT 'HUMAIN',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "intent_note_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "art_directions" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "statut" "StatutCreation" NOT NULL DEFAULT 'BROUILLON',
    "territoireRetenuId" TEXT,
    "auteurId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "art_directions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visual_territories" (
    "id" TEXT NOT NULL,
    "artDirectionId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "intention" TEXT,
    "motsCles" TEXT[],
    "palette" TEXT[],
    "typographies" TEXT[],
    "principesComposition" TEXT,
    "reglesDeclinaison" TEXT,
    "checklistCoherence" TEXT[],
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "visual_territories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visual_references" (
    "id" TEXT NOT NULL,
    "territoryId" TEXT NOT NULL,
    "legende" TEXT,
    "assetId" TEXT,
    "url" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visual_references_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "image_prompts" (
    "id" TEXT NOT NULL,
    "territoryId" TEXT NOT NULL,
    "outil" TEXT NOT NULL DEFAULT 'Générique',
    "prompt" TEXT NOT NULL,
    "promptNegatif" TEXT,
    "ratio" TEXT,
    "note" TEXT,
    "assetId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "image_prompts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "categorie" "CategorieBudget",
    "contactNom" TEXT,
    "contactEmail" TEXT,
    "contactTel" TEXT,
    "note" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tax_rates" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "tauxCentiemes" INTEGER NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "tax_rates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "budgets" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "devise" TEXT NOT NULL DEFAULT 'XOF',
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "budgets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "budget_scenarios" (
    "id" TEXT NOT NULL,
    "budgetId" TEXT NOT NULL,
    "niveau" "NiveauScenario" NOT NULL,
    "name" TEXT NOT NULL,
    "resume" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "budget_scenarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "budget_lines" (
    "id" TEXT NOT NULL,
    "scenarioId" TEXT NOT NULL,
    "categorie" "CategorieBudget" NOT NULL,
    "description" TEXT NOT NULL,
    "quantite" INTEGER NOT NULL DEFAULT 1,
    "unite" TEXT NOT NULL DEFAULT 'forfait',
    "coutUnitaire" INTEGER NOT NULL DEFAULT 0,
    "prixVente" INTEGER NOT NULL DEFAULT 0,
    "remiseCentiemes" INTEGER NOT NULL DEFAULT 0,
    "taxRateId" TEXT,
    "supplierId" TEXT,
    "responsableId" TEXT,
    "statut" "StatutLigne" NOT NULL DEFAULT 'PREVUE',
    "justificatifAssetId" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "budget_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "actual_costs" (
    "id" TEXT NOT NULL,
    "budgetLineId" TEXT NOT NULL,
    "montant" INTEGER NOT NULL,
    "dateDepense" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "justificatifAssetId" TEXT,
    "saisiParId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "actual_costs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotes" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "budgetId" TEXT NOT NULL,
    "scenarioId" TEXT,
    "numero" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "statut" "StatutDevis" NOT NULL DEFAULT 'BROUILLON',
    "objet" TEXT,
    "conditions" TEXT,
    "validJusquau" TIMESTAMP(3),
    "lignesFigees" JSONB,
    "totalHT" INTEGER NOT NULL DEFAULT 0,
    "totalTaxes" INTEGER NOT NULL DEFAULT 0,
    "totalTTC" INTEGER NOT NULL DEFAULT 0,
    "clientContactId" TEXT,
    "emisLe" TIMESTAMP(3),
    "decideLe" TIMESTAMP(3),
    "decisionNote" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_dossiers" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "type" "TypeProduction" NOT NULL,
    "statut" "StatutProduction" NOT NULL DEFAULT 'PREPARATION',
    "resume" TEXT,
    "objectifs" TEXT,
    "concept" TEXT,
    "intentNoteId" TEXT,
    "artDirectionId" TEXT,
    "reglesNommage" TEXT,
    "responsableId" TEXT,
    "dateTournage" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "production_dossiers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_scenes" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "titre" TEXT NOT NULL,
    "description" TEXT,
    "lieu" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "production_scenes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_shots" (
    "id" TEXT NOT NULL,
    "sceneId" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "valeurPlan" TEXT,
    "mouvement" TEXT,
    "duree" TEXT,
    "description" TEXT,
    "assetId" TEXT,
    "tourne" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "production_shots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "casting_candidates" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "role" TEXT,
    "statut" "StatutCasting" NOT NULL DEFAULT 'PRESSENTI',
    "contact" TEXT,
    "cachet" INTEGER,
    "note" TEXT,
    "photoAssetId" TEXT,
    "releaseId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "casting_candidates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_locations" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "adresse" TEXT,
    "contact" TEXT,
    "cout" INTEGER,
    "autorisationRequise" BOOLEAN NOT NULL DEFAULT false,
    "autorisationObtenue" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "production_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crew_assignments" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "poste" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "userId" TEXT,
    "contact" TEXT,
    "cachet" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crew_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "equipment_items" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "quantite" INTEGER NOT NULL DEFAULT 1,
    "fournisseur" TEXT,
    "cout" INTEGER,
    "confirme" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "equipment_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "call_sheets" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "jour" TIMESTAMP(3) NOT NULL,
    "lieuPrincipal" TEXT,
    "heureAppel" TEXT,
    "heureFin" TEXT,
    "meteo" TEXT,
    "transport" TEXT,
    "restauration" TEXT,
    "hebergement" TEXT,
    "contactUrgence" TEXT,
    "consignes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "call_sheets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "image_releases" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "sujet" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'PERSONNE',
    "signe" BOOLEAN NOT NULL DEFAULT false,
    "signeLe" TIMESTAMP(3),
    "assetId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "image_releases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_checklist_items" (
    "id" TEXT NOT NULL,
    "dossierId" TEXT NOT NULL,
    "rubrique" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "fait" BOOLEAN NOT NULL DEFAULT false,
    "faitLe" TIMESTAMP(3),
    "faitParId" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "production_checklist_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "intent_notes_projectId_idx" ON "intent_notes"("projectId");

-- CreateIndex
CREATE INDEX "intent_notes_brandId_statut_idx" ON "intent_notes"("brandId", "statut");

-- CreateIndex
CREATE UNIQUE INDEX "intent_note_sections_noteId_rubrique_key" ON "intent_note_sections"("noteId", "rubrique");

-- CreateIndex
CREATE INDEX "art_directions_projectId_idx" ON "art_directions"("projectId");

-- CreateIndex
CREATE INDEX "visual_territories_artDirectionId_position_idx" ON "visual_territories"("artDirectionId", "position");

-- CreateIndex
CREATE INDEX "visual_references_territoryId_idx" ON "visual_references"("territoryId");

-- CreateIndex
CREATE INDEX "image_prompts_territoryId_idx" ON "image_prompts"("territoryId");

-- CreateIndex
CREATE INDEX "suppliers_organizationId_isActive_idx" ON "suppliers"("organizationId", "isActive");

-- CreateIndex
CREATE INDEX "tax_rates_organizationId_isActive_idx" ON "tax_rates"("organizationId", "isActive");

-- CreateIndex
CREATE INDEX "budgets_brandId_idx" ON "budgets"("brandId");

-- CreateIndex
CREATE UNIQUE INDEX "budgets_projectId_key" ON "budgets"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "budget_scenarios_budgetId_niveau_key" ON "budget_scenarios"("budgetId", "niveau");

-- CreateIndex
CREATE INDEX "budget_lines_scenarioId_position_idx" ON "budget_lines"("scenarioId", "position");

-- CreateIndex
CREATE INDEX "actual_costs_budgetLineId_idx" ON "actual_costs"("budgetLineId");

-- CreateIndex
CREATE INDEX "quotes_budgetId_idx" ON "quotes"("budgetId");

-- CreateIndex
CREATE UNIQUE INDEX "quotes_organizationId_numero_version_key" ON "quotes"("organizationId", "numero", "version");

-- CreateIndex
CREATE INDEX "production_dossiers_projectId_idx" ON "production_dossiers"("projectId");

-- CreateIndex
CREATE INDEX "production_dossiers_brandId_statut_idx" ON "production_dossiers"("brandId", "statut");

-- CreateIndex
CREATE UNIQUE INDEX "production_scenes_dossierId_numero_key" ON "production_scenes"("dossierId", "numero");

-- CreateIndex
CREATE INDEX "production_shots_sceneId_position_idx" ON "production_shots"("sceneId", "position");

-- CreateIndex
CREATE INDEX "casting_candidates_dossierId_statut_idx" ON "casting_candidates"("dossierId", "statut");

-- CreateIndex
CREATE INDEX "production_locations_dossierId_idx" ON "production_locations"("dossierId");

-- CreateIndex
CREATE INDEX "crew_assignments_dossierId_idx" ON "crew_assignments"("dossierId");

-- CreateIndex
CREATE INDEX "equipment_items_dossierId_idx" ON "equipment_items"("dossierId");

-- CreateIndex
CREATE UNIQUE INDEX "call_sheets_dossierId_jour_key" ON "call_sheets"("dossierId", "jour");

-- CreateIndex
CREATE INDEX "image_releases_dossierId_signe_idx" ON "image_releases"("dossierId", "signe");

-- CreateIndex
CREATE INDEX "production_checklist_items_dossierId_fait_idx" ON "production_checklist_items"("dossierId", "fait");

-- AddForeignKey
ALTER TABLE "intent_notes" ADD CONSTRAINT "intent_notes_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "intent_note_sections" ADD CONSTRAINT "intent_note_sections_noteId_fkey" FOREIGN KEY ("noteId") REFERENCES "intent_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "art_directions" ADD CONSTRAINT "art_directions_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visual_territories" ADD CONSTRAINT "visual_territories_artDirectionId_fkey" FOREIGN KEY ("artDirectionId") REFERENCES "art_directions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visual_references" ADD CONSTRAINT "visual_references_territoryId_fkey" FOREIGN KEY ("territoryId") REFERENCES "visual_territories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "image_prompts" ADD CONSTRAINT "image_prompts_territoryId_fkey" FOREIGN KEY ("territoryId") REFERENCES "visual_territories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_scenarios" ADD CONSTRAINT "budget_scenarios_budgetId_fkey" FOREIGN KEY ("budgetId") REFERENCES "budgets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "budget_scenarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_taxRateId_fkey" FOREIGN KEY ("taxRateId") REFERENCES "tax_rates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "actual_costs" ADD CONSTRAINT "actual_costs_budgetLineId_fkey" FOREIGN KEY ("budgetLineId") REFERENCES "budget_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_budgetId_fkey" FOREIGN KEY ("budgetId") REFERENCES "budgets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "budget_scenarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_dossiers" ADD CONSTRAINT "production_dossiers_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_scenes" ADD CONSTRAINT "production_scenes_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "production_dossiers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_shots" ADD CONSTRAINT "production_shots_sceneId_fkey" FOREIGN KEY ("sceneId") REFERENCES "production_scenes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "casting_candidates" ADD CONSTRAINT "casting_candidates_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "production_dossiers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_locations" ADD CONSTRAINT "production_locations_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "production_dossiers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crew_assignments" ADD CONSTRAINT "crew_assignments_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "production_dossiers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipment_items" ADD CONSTRAINT "equipment_items_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "production_dossiers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "call_sheets" ADD CONSTRAINT "call_sheets_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "production_dossiers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "image_releases" ADD CONSTRAINT "image_releases_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "production_dossiers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_checklist_items" ADD CONSTRAINT "production_checklist_items_dossierId_fkey" FOREIGN KEY ("dossierId") REFERENCES "production_dossiers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
