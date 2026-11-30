-- Cierre de gestión: continuidad de cada estudiante y vínculo del paso de curso.
CREATE TYPE "ContinuityStatus" AS ENUM ('CONTINUES', 'LEAVES');
ALTER TABLE "Enrollment" ADD COLUMN "continuity" "ContinuityStatus" NOT NULL DEFAULT 'CONTINUES',
  ADD COLUMN "continuity_reason" TEXT,
  ADD COLUMN "source_enrollment_id" TEXT;
CREATE UNIQUE INDEX "Enrollment_source_enrollment_id_key" ON "Enrollment"("source_enrollment_id");
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_source_enrollment_id_fkey" FOREIGN KEY ("source_enrollment_id") REFERENCES "Enrollment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
