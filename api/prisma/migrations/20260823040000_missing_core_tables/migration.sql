-- Repone lo que se creó con «prisma db push» y nunca tuvo migración: roles, trimestres, notas y auditoría.
-- Solo actúa en una base nueva. Si «trimesters» ya existe (toda base instalada), no hace nada.
DO $migration$
BEGIN
  IF to_regclass('trimesters') IS NULL THEN
    -- CreateEnum
    CREATE TYPE "TrimesterName" AS ENUM ('PRIMER_TRIMESTRE', 'SEGUNDO_TRIMESTRE', 'TERCER_TRIMESTRE');

    -- CreateEnum
    CREATE TYPE "GradeStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'LOCKED');

    -- DropIndex
    DROP INDEX "Guardian_ci_key";

    -- DropIndex
    DROP INDEX "Student_ci_key";

    -- AlterTable
    ALTER TABLE "Guardian" ADD COLUMN     "ci_hash" TEXT;

    -- AlterTable
    ALTER TABLE "Student" ADD COLUMN     "ci_hash" TEXT;

    -- AlterTable
    ALTER TABLE "users" DROP COLUMN "role",
    ADD COLUMN     "ci_hash" TEXT,
    ADD COLUMN     "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN     "lockout_until" TIMESTAMP(3),
    ADD COLUMN     "role_id" TEXT NOT NULL;

    -- DropEnum
    DROP TYPE "Role";

    -- CreateTable
    CREATE TABLE "roles" (
        "id" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "description" TEXT,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "permissions" (
        "id" TEXT NOT NULL,
        "action" TEXT NOT NULL,
        "subject" TEXT NOT NULL,
        "description" TEXT,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "role_permissions" (
        "role_id" TEXT NOT NULL,
        "permission_id" TEXT NOT NULL,

        CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
    );

    -- CreateTable
    CREATE TABLE "trimesters" (
        "id" TEXT NOT NULL,
        "academic_year_id" TEXT NOT NULL,
        "name" "TrimesterName" NOT NULL,
        "start_date" TIMESTAMP(3) NOT NULL,
        "end_date" TIMESTAMP(3) NOT NULL,
        "is_open" BOOLEAN NOT NULL DEFAULT false,

        CONSTRAINT "trimesters_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "grades" (
        "id" TEXT NOT NULL,
        "enrollment_id" TEXT NOT NULL,
        "teacher_assignment_id" TEXT NOT NULL,
        "trimester_id" TEXT NOT NULL,
        "score_ser" INTEGER,
        "score_saber" INTEGER,
        "score_hacer" INTEGER,
        "score_auto" INTEGER,
        "total_score" INTEGER,
        "recovery_score" INTEGER,
        "final_score" INTEGER,
        "status" "GradeStatus" NOT NULL DEFAULT 'DRAFT',
        "last_modified_by_id" TEXT,
        "last_modified_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "grades_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "grade_change_requests" (
        "id" TEXT NOT NULL,
        "grade_id" TEXT NOT NULL,
        "requested_by_id" TEXT NOT NULL,
        "approved_by_id" TEXT,
        "reason" TEXT NOT NULL,
        "proposedSer" INTEGER,
        "proposedSaber" INTEGER,
        "proposedHacer" INTEGER,
        "proposedAuto" INTEGER,
        "status" "UpdateRequestStatus" NOT NULL DEFAULT 'PENDING',
        "resolvedAt" TIMESTAMP(3),

        CONSTRAINT "grade_change_requests_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "audit_logs" (
        "id" TEXT NOT NULL,
        "user_id" TEXT,
        "method" TEXT NOT NULL,
        "route" TEXT NOT NULL,
        "status_code" INTEGER NOT NULL,
        "ip_address" TEXT,
        "user_agent" TEXT,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
    );

    -- CreateIndex
    CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

    -- CreateIndex
    CREATE UNIQUE INDEX "permissions_action_subject_key" ON "permissions"("action", "subject");

    -- CreateIndex
    CREATE UNIQUE INDEX "trimesters_academic_year_id_name_key" ON "trimesters"("academic_year_id", "name");

    -- CreateIndex
    CREATE INDEX "grades_teacher_assignment_id_trimester_id_idx" ON "grades"("teacher_assignment_id", "trimester_id");

    -- CreateIndex
    CREATE INDEX "grades_status_trimester_id_idx" ON "grades"("status", "trimester_id");

    -- CreateIndex
    CREATE UNIQUE INDEX "grades_enrollment_id_teacher_assignment_id_trimester_id_key" ON "grades"("enrollment_id", "teacher_assignment_id", "trimester_id");

    -- CreateIndex
    CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

    -- CreateIndex
    CREATE UNIQUE INDEX "Guardian_ci_hash_key" ON "Guardian"("ci_hash");

    -- CreateIndex
    CREATE UNIQUE INDEX "Student_ci_hash_key" ON "Student"("ci_hash");

    -- CreateIndex
    CREATE INDEX "attendance_records_date_class_period_id_idx" ON "attendance_records"("date", "class_period_id");

    -- CreateIndex
    CREATE INDEX "attendance_records_enrollment_id_date_idx" ON "attendance_records"("enrollment_id", "date");

    -- CreateIndex
    CREATE UNIQUE INDEX "users_ci_hash_key" ON "users"("ci_hash");

    -- AddForeignKey
    ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "users" ADD CONSTRAINT "users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "trimesters" ADD CONSTRAINT "trimesters_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "academic_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "grades" ADD CONSTRAINT "grades_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "Enrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "grades" ADD CONSTRAINT "grades_teacher_assignment_id_fkey" FOREIGN KEY ("teacher_assignment_id") REFERENCES "teacher_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "grades" ADD CONSTRAINT "grades_trimester_id_fkey" FOREIGN KEY ("trimester_id") REFERENCES "trimesters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "grades" ADD CONSTRAINT "grades_last_modified_by_id_fkey" FOREIGN KEY ("last_modified_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "grade_change_requests" ADD CONSTRAINT "grade_change_requests_grade_id_fkey" FOREIGN KEY ("grade_id") REFERENCES "grades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$migration$;
