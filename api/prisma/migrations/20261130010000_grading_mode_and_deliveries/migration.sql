-- Modo de calificación por gestión (inmutable). Las gestiones existentes quedan en planilla directa.
CREATE TYPE "GradingMode" AS ENUM ('DIRECT_SHEET', 'PEDAGOGICAL_NOTEBOOK');
ALTER TABLE "academic_years" ADD COLUMN "grading_mode" "GradingMode" NOT NULL DEFAULT 'DIRECT_SHEET';

-- Cuaderno pedagógico: tipo de actividad y fecha de entrega.
CREATE TYPE "ContinuousItemKind" AS ENUM ('ACTIVITY', 'ASSESSMENT');
ALTER TABLE "continuous_assessment_items"
  ADD COLUMN "kind" "ContinuousItemKind" NOT NULL DEFAULT 'ACTIVITY',
  ADD COLUMN "due_date" DATE;

-- Estado de entrega por estudiante (reemplaza is_exempt).
CREATE TYPE "ContinuousScoreStatus" AS ENUM ('DELIVERED', 'NOT_DELIVERED', 'EXEMPT');
ALTER TABLE "continuous_assessment_scores"
  ADD COLUMN "status" "ContinuousScoreStatus" NOT NULL DEFAULT 'DELIVERED',
  ADD COLUMN "guardian_notified_at" TIMESTAMP(3);
UPDATE "continuous_assessment_scores" SET "status" = 'EXEMPT' WHERE "is_exempt" = true;
ALTER TABLE "continuous_assessment_scores" DROP COLUMN "is_exempt";
