-- Permite marcar a un estudiante como exento en una actividad de evaluación continua.
ALTER TABLE "continuous_assessment_scores" ADD COLUMN IF NOT EXISTS "is_exempt" BOOLEAN NOT NULL DEFAULT false;
