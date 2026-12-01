-- Horarios por gestión: un docente o un ambiente no chocan con su horario de
-- otra gestión (el horario 2027 puede repetir las horas de 2026).
ALTER TABLE "schedule_slots" ADD COLUMN "academic_year_id" TEXT;

UPDATE "schedule_slots" s
SET "academic_year_id" = c."academic_year_id"
FROM "classrooms" c
WHERE c."id" = s."classroom_id";

ALTER TABLE "schedule_slots" ALTER COLUMN "academic_year_id" SET NOT NULL;

ALTER TABLE "schedule_slots" ADD CONSTRAINT "schedule_slots_academic_year_id_fkey"
  FOREIGN KEY ("academic_year_id") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

DROP INDEX "schedule_slots_teacher_id_dayOfWeek_class_period_id_key";
DROP INDEX "schedule_slots_physical_space_id_dayOfWeek_class_period_id_key";

CREATE UNIQUE INDEX "schedule_slots_academic_year_id_teacher_id_dayOfWeek_class_period_id_key"
  ON "schedule_slots"("academic_year_id", "teacher_id", "dayOfWeek", "class_period_id");
CREATE UNIQUE INDEX "schedule_slots_academic_year_id_physical_space_id_dayOfWeek_class_period_id_key"
  ON "schedule_slots"("academic_year_id", "physical_space_id", "dayOfWeek", "class_period_id");
CREATE INDEX "schedule_slots_academic_year_id_idx" ON "schedule_slots"("academic_year_id");
