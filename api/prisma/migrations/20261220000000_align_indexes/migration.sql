-- PostgreSQL recortó estos nombres a 63 letras de otra forma que Prisma. Solo cambia el nombre;
-- en las bases que ya lo tienen bien no hace nada.
ALTER INDEX IF EXISTS "schedule_slots_academic_year_id_physical_space_id_dayOfWeek_cla" RENAME TO "schedule_slots_academic_year_id_physical_space_id_dayOfWeek_key";
ALTER INDEX IF EXISTS "schedule_slots_academic_year_id_teacher_id_dayOfWeek_class_peri" RENAME TO "schedule_slots_academic_year_id_teacher_id_dayOfWeek_class__key";

-- Solo una gestión activa a la vez. La migración 20260823041900 lo creaba, pero en las bases donde se
-- marcó como aplicada sin ejecutarse, el índice falta.
CREATE UNIQUE INDEX IF NOT EXISTS "unique_active_academic_year" ON "academic_years"("status") WHERE "status" = 'ACTIVE';
