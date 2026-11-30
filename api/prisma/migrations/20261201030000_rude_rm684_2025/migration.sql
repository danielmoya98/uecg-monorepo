-- RUDE RM 0684/2025: campos "especifique" y datos de tutores que faltaban.
ALTER TABLE "Student" ADD COLUMN "learning_support_other" TEXT;
ALTER TABLE "student_guardians" ADD COLUMN "kinship" TEXT, ADD COLUMN "registered_at" TIMESTAMP(3);
ALTER TABLE "RudeRecord" ADD COLUMN "work_type_other" TEXT, ADD COLUMN "transport_other" TEXT, ADD COLUMN "abandon_other" TEXT, ADD COLUMN "foster_center_name" TEXT;
