-- Repone lo que se creó con «prisma db push» en octubre de 2026 y nunca tuvo migración: cuaderno
-- pedagógico, salidas, Regencia, suplencias, promedios anuales y notificaciones.
-- Solo actúa en una base nueva. Si «continuous_assessment_scores» ya existe (toda base instalada), no hace nada.
DO $migration$
BEGIN
  IF to_regclass('continuous_assessment_scores') IS NULL THEN
    -- Más abajo se reemplaza «StudentGuardian»: con datos dentro, es mejor detenerse que perderlos.
    IF EXISTS (SELECT 1 FROM "StudentGuardian") THEN
      RAISE EXCEPTION 'StudentGuardian tiene datos: pásalos a student_guardians antes de migrar';
    END IF;

    -- CreateEnum
    CREATE TYPE "PromotionStatus" AS ENUM ('PENDING', 'PROMOVIDO', 'RETENIDO', 'EGRESADO', 'RETIRADO', 'ABANDONO');

    -- CreateEnum
    CREATE TYPE "SubstitutionStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'CANCELLED');

    -- CreateEnum
    CREATE TYPE "AssessmentDimension" AS ENUM ('SER', 'SABER', 'HACER', 'AUTOEVALUACION');

    -- CreateEnum
    CREATE TYPE "ExtensionStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'REVOKED');

    -- CreateEnum
    CREATE TYPE "TemporaryPassStatus" AS ENUM ('ACTIVE', 'USED', 'EXPIRED', 'CANCELLED');

    -- CreateEnum
    CREATE TYPE "DepartureType" AS ENUM ('TUTOR_PICKUP', 'AUTONOMOUS', 'TEMPORARY_PASS', 'AUTHORIZED_EARLY_LEAVE');

    -- CreateEnum
    CREATE TYPE "DisciplinaryFaultType" AS ENUM ('LEVE', 'GRAVE', 'MUY_GRAVE');

    -- CreateEnum
    CREATE TYPE "DisciplinarySanctionStatus" AS ENUM ('ACTIVE', 'FULFILLED', 'CANCELLED');

    -- CreateEnum
    CREATE TYPE "CitationReason" AS ENUM ('DISCIPLINARY', 'ACADEMIC_PERFORMANCE', 'REPEATED_ABSENCES', 'BEHAVIOR', 'DIRECTIVE_SUMMONS', 'OTHER');

    -- CreateEnum
    CREATE TYPE "CitationStatus" AS ENUM ('PENDING', 'NOTIFIED', 'CONFIRMED_BY_PARENT', 'ATTENDED', 'UNATTENDED', 'CANCELLED');

    -- CreateEnum
    CREATE TYPE "SystemNotificationType" AS ENUM ('INFO', 'SUCCESS', 'WARNING', 'CRITICAL', 'ACTION_REQUIRED');

    -- DropForeignKey
    ALTER TABLE "StudentGuardian" DROP CONSTRAINT "StudentGuardian_guardianId_fkey";

    -- DropForeignKey
    ALTER TABLE "StudentGuardian" DROP CONSTRAINT "StudentGuardian_studentId_fkey";

    -- AlterTable
    ALTER TABLE "Enrollment" ADD COLUMN     "promoted_classroom_id" TEXT,
    ADD COLUMN     "promotion_date" TIMESTAMP(3),
    ADD COLUMN     "promotion_notes" TEXT,
    ADD COLUMN     "promotion_status" "PromotionStatus" NOT NULL DEFAULT 'PENDING';

    -- AlterTable
    ALTER TABLE "Student" ADD COLUMN     "allows_autonomous_departure" BOOLEAN NOT NULL DEFAULT false;

    -- AlterTable
    ALTER TABLE "attendance_justifications" ALTER COLUMN "updated_at" DROP DEFAULT;

    -- AlterTable
    ALTER TABLE "attendance_records" ADD COLUMN     "justification_id" TEXT,
    ADD COLUMN     "teacher_assignment_id" TEXT;

    -- AlterTable
    ALTER TABLE "class_periods" ALTER COLUMN "updated_at" DROP DEFAULT;

    -- AlterTable
    ALTER TABLE "grade_change_requests" DROP COLUMN "proposedAuto",
    DROP COLUMN "proposedHacer",
    DROP COLUMN "proposedSaber",
    DROP COLUMN "proposedSer",
    DROP COLUMN "resolvedAt",
    ADD COLUMN     "proposed_auto" INTEGER,
    ADD COLUMN     "proposed_hacer" INTEGER,
    ADD COLUMN     "proposed_saber" INTEGER,
    ADD COLUMN     "proposed_ser" INTEGER,
    ADD COLUMN     "resolved_at" TIMESTAMP(3);

    -- AlterTable
    ALTER TABLE "holidays" ALTER COLUMN "updated_at" DROP DEFAULT;

    -- AlterTable
    ALTER TABLE "institutions" ADD COLUMN     "winter_schedule_delay_minutes" INTEGER NOT NULL DEFAULT 30,
    ADD COLUMN     "winter_schedule_enabled" BOOLEAN NOT NULL DEFAULT false;

    -- AlterTable
    ALTER TABLE "trimesters" ALTER COLUMN "updated_at" DROP DEFAULT;

    -- DropTable
    DROP TABLE "StudentGuardian";

    -- CreateTable
    CREATE TABLE "student_guardians" (
        "studentId" TEXT NOT NULL,
        "guardianId" TEXT NOT NULL,
        "relationship" TEXT NOT NULL,
        "can_pick_up" BOOLEAN NOT NULL DEFAULT true,
        "pickup_notes" TEXT,

        CONSTRAINT "student_guardians_pkey" PRIMARY KEY ("studentId","guardianId")
    );

    -- CreateTable
    CREATE TABLE "teacher_substitutions" (
        "id" TEXT NOT NULL,
        "teacher_assignment_id" TEXT NOT NULL,
        "original_teacher_id" TEXT NOT NULL,
        "substitute_teacher_id" TEXT NOT NULL,
        "start_date" DATE NOT NULL,
        "end_date" DATE NOT NULL,
        "reason" TEXT,
        "status" "SubstitutionStatus" NOT NULL DEFAULT 'ACTIVE',
        "created_by_id" TEXT,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "teacher_substitutions_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "continuous_assessment_items" (
        "id" TEXT NOT NULL,
        "teacher_assignment_id" TEXT NOT NULL,
        "trimester_id" TEXT NOT NULL,
        "dimension" "AssessmentDimension" NOT NULL,
        "title" VARCHAR(150) NOT NULL,
        "description" TEXT,
        "max_score" INTEGER NOT NULL DEFAULT 100,
        "activity_date" DATE NOT NULL,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "continuous_assessment_items_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "continuous_assessment_scores" (
        "id" TEXT NOT NULL,
        "item_id" TEXT NOT NULL,
        "enrollment_id" TEXT NOT NULL,
        "score" DOUBLE PRECISION NOT NULL,
        "notes" VARCHAR(255),
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "continuous_assessment_scores_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "grade_submission_extensions" (
        "id" TEXT NOT NULL,
        "teacher_id" TEXT NOT NULL,
        "teacher_assignment_id" TEXT,
        "trimester_id" TEXT NOT NULL,
        "granted_by_id" TEXT NOT NULL,
        "reason" TEXT NOT NULL,
        "expires_at" TIMESTAMP(3) NOT NULL,
        "status" "ExtensionStatus" NOT NULL DEFAULT 'ACTIVE',
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "grade_submission_extensions_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "temporary_pickup_passes" (
        "id" TEXT NOT NULL,
        "student_id" TEXT NOT NULL,
        "requested_by_guardian_id" TEXT NOT NULL,
        "authorized_person_name" TEXT NOT NULL,
        "authorized_person_ci" TEXT NOT NULL,
        "relationship" TEXT NOT NULL,
        "valid_date" TIMESTAMP(3) NOT NULL,
        "valid_until" TIMESTAMP(3) NOT NULL,
        "qr_token" TEXT NOT NULL,
        "status" "TemporaryPassStatus" NOT NULL DEFAULT 'ACTIVE',
        "notes" TEXT,
        "used_at" TIMESTAMP(3),
        "verified_by_id" TEXT,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "temporary_pickup_passes_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "student_departures" (
        "id" TEXT NOT NULL,
        "student_id" TEXT NOT NULL,
        "departure_type" "DepartureType" NOT NULL,
        "picked_up_by_name" TEXT NOT NULL,
        "picked_up_by_ci" TEXT,
        "relationship" TEXT NOT NULL,
        "temporary_pass_id" TEXT,
        "verified_by_id" TEXT NOT NULL,
        "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "notes" TEXT,
        "cross_notified_count" INTEGER NOT NULL DEFAULT 0,

        CONSTRAINT "student_departures_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "hallway_check_logs" (
        "id" TEXT NOT NULL,
        "student_id" TEXT NOT NULL,
        "inspector_id" TEXT NOT NULL,
        "expected_subject" TEXT,
        "expected_teacher" TEXT,
        "classroom_name" TEXT,
        "has_hallway_pass" BOOLEAN NOT NULL DEFAULT false,
        "reason" TEXT,
        "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "hallway_check_logs_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "disciplinary_records" (
        "id" TEXT NOT NULL,
        "student_id" TEXT NOT NULL,
        "reported_by_id" TEXT NOT NULL,
        "academic_year_id" TEXT NOT NULL,
        "fault_type" "DisciplinaryFaultType" NOT NULL,
        "title" TEXT NOT NULL,
        "description" TEXT NOT NULL,
        "location" TEXT,
        "incident_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "sanction" TEXT,
        "sanction_status" "DisciplinarySanctionStatus" NOT NULL DEFAULT 'ACTIVE',
        "witnesses" TEXT,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "disciplinary_records_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "parent_citations" (
        "id" TEXT NOT NULL,
        "citation_number" TEXT NOT NULL,
        "student_id" TEXT NOT NULL,
        "guardian_id" TEXT,
        "issued_by_id" TEXT NOT NULL,
        "disciplinary_record_id" TEXT,
        "reason" "CitationReason" NOT NULL DEFAULT 'DISCIPLINARY',
        "title" TEXT NOT NULL,
        "description" TEXT NOT NULL,
        "scheduled_date" TIMESTAMP(3) NOT NULL,
        "location" TEXT NOT NULL DEFAULT 'Regencia / Inspectoría General',
        "status" "CitationStatus" NOT NULL DEFAULT 'PENDING',
        "parent_confirmed_at" TIMESTAMP(3),
        "parent_response_notes" TEXT,
        "attendance_minutes" TEXT,
        "attended_at" TIMESTAMP(3),
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "parent_citations_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "annual_subject_summaries" (
        "id" TEXT NOT NULL,
        "enrollment_id" TEXT NOT NULL,
        "subject_id" TEXT NOT NULL,
        "teacher_assignment_id" TEXT,
        "t1_final_score" INTEGER,
        "t2_final_score" INTEGER,
        "t3_final_score" INTEGER,
        "annual_average" INTEGER,
        "needs_december_exam" BOOLEAN NOT NULL DEFAULT false,
        "december_exam_score" INTEGER,
        "final_annual_score" INTEGER,
        "is_approved" BOOLEAN NOT NULL DEFAULT false,
        "registered_by_id" TEXT,
        "notes" TEXT,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "annual_subject_summaries_pkey" PRIMARY KEY ("id")
    );

    -- CreateTable
    CREATE TABLE "notifications" (
        "id" TEXT NOT NULL,
        "user_id" TEXT NOT NULL,
        "type" "SystemNotificationType" NOT NULL DEFAULT 'INFO',
        "title" TEXT NOT NULL,
        "message" TEXT NOT NULL,
        "link" TEXT,
        "read" BOOLEAN NOT NULL DEFAULT false,
        "metadata" JSONB,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
    );

    -- CreateIndex
    CREATE INDEX "teacher_substitutions_substitute_teacher_id_start_date_end__idx" ON "teacher_substitutions"("substitute_teacher_id", "start_date", "end_date");

    -- CreateIndex
    CREATE INDEX "teacher_substitutions_teacher_assignment_id_status_idx" ON "teacher_substitutions"("teacher_assignment_id", "status");

    -- CreateIndex
    CREATE INDEX "continuous_assessment_items_teacher_assignment_id_trimester_idx" ON "continuous_assessment_items"("teacher_assignment_id", "trimester_id", "dimension");

    -- CreateIndex
    CREATE INDEX "continuous_assessment_scores_enrollment_id_idx" ON "continuous_assessment_scores"("enrollment_id");

    -- CreateIndex
    CREATE UNIQUE INDEX "continuous_assessment_scores_item_id_enrollment_id_key" ON "continuous_assessment_scores"("item_id", "enrollment_id");

    -- CreateIndex
    CREATE INDEX "grade_submission_extensions_teacher_id_trimester_id_status_idx" ON "grade_submission_extensions"("teacher_id", "trimester_id", "status");

    -- CreateIndex
    CREATE INDEX "grade_submission_extensions_expires_at_idx" ON "grade_submission_extensions"("expires_at");

    -- CreateIndex
    CREATE UNIQUE INDEX "temporary_pickup_passes_qr_token_key" ON "temporary_pickup_passes"("qr_token");

    -- CreateIndex
    CREATE INDEX "temporary_pickup_passes_student_id_valid_date_status_idx" ON "temporary_pickup_passes"("student_id", "valid_date", "status");

    -- CreateIndex
    CREATE INDEX "temporary_pickup_passes_qr_token_idx" ON "temporary_pickup_passes"("qr_token");

    -- CreateIndex
    CREATE INDEX "student_departures_student_id_timestamp_idx" ON "student_departures"("student_id", "timestamp");

    -- CreateIndex
    CREATE INDEX "student_departures_timestamp_idx" ON "student_departures"("timestamp");

    -- CreateIndex
    CREATE INDEX "hallway_check_logs_student_id_timestamp_idx" ON "hallway_check_logs"("student_id", "timestamp");

    -- CreateIndex
    CREATE INDEX "disciplinary_records_student_id_incident_date_idx" ON "disciplinary_records"("student_id", "incident_date");

    -- CreateIndex
    CREATE INDEX "disciplinary_records_fault_type_idx" ON "disciplinary_records"("fault_type");

    -- CreateIndex
    CREATE UNIQUE INDEX "parent_citations_citation_number_key" ON "parent_citations"("citation_number");

    -- CreateIndex
    CREATE INDEX "parent_citations_student_id_scheduled_date_idx" ON "parent_citations"("student_id", "scheduled_date");

    -- CreateIndex
    CREATE INDEX "parent_citations_status_idx" ON "parent_citations"("status");

    -- CreateIndex
    CREATE INDEX "annual_subject_summaries_enrollment_id_is_approved_idx" ON "annual_subject_summaries"("enrollment_id", "is_approved");

    -- CreateIndex
    CREATE UNIQUE INDEX "annual_subject_summaries_enrollment_id_subject_id_key" ON "annual_subject_summaries"("enrollment_id", "subject_id");

    -- CreateIndex
    CREATE INDEX "notifications_user_id_read_idx" ON "notifications"("user_id", "read");

    -- CreateIndex
    CREATE INDEX "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at" DESC);

    -- CreateIndex
    CREATE INDEX "attendance_records_teacher_assignment_id_date_idx" ON "attendance_records"("teacher_assignment_id", "date");

    -- CreateIndex
    CREATE INDEX "attendance_records_justification_id_idx" ON "attendance_records"("justification_id");

    -- AddForeignKey
    ALTER TABLE "student_guardians" ADD CONSTRAINT "student_guardians_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "student_guardians" ADD CONSTRAINT "student_guardians_guardianId_fkey" FOREIGN KEY ("guardianId") REFERENCES "Guardian"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_teacher_assignment_id_fkey" FOREIGN KEY ("teacher_assignment_id") REFERENCES "teacher_assignments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_justification_id_fkey" FOREIGN KEY ("justification_id") REFERENCES "attendance_justifications"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "teacher_substitutions" ADD CONSTRAINT "teacher_substitutions_teacher_assignment_id_fkey" FOREIGN KEY ("teacher_assignment_id") REFERENCES "teacher_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "teacher_substitutions" ADD CONSTRAINT "teacher_substitutions_original_teacher_id_fkey" FOREIGN KEY ("original_teacher_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "teacher_substitutions" ADD CONSTRAINT "teacher_substitutions_substitute_teacher_id_fkey" FOREIGN KEY ("substitute_teacher_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "teacher_substitutions" ADD CONSTRAINT "teacher_substitutions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "continuous_assessment_items" ADD CONSTRAINT "continuous_assessment_items_teacher_assignment_id_fkey" FOREIGN KEY ("teacher_assignment_id") REFERENCES "teacher_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "continuous_assessment_items" ADD CONSTRAINT "continuous_assessment_items_trimester_id_fkey" FOREIGN KEY ("trimester_id") REFERENCES "trimesters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "continuous_assessment_scores" ADD CONSTRAINT "continuous_assessment_scores_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "continuous_assessment_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "continuous_assessment_scores" ADD CONSTRAINT "continuous_assessment_scores_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "Enrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "grade_submission_extensions" ADD CONSTRAINT "grade_submission_extensions_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "grade_submission_extensions" ADD CONSTRAINT "grade_submission_extensions_teacher_assignment_id_fkey" FOREIGN KEY ("teacher_assignment_id") REFERENCES "teacher_assignments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "grade_submission_extensions" ADD CONSTRAINT "grade_submission_extensions_trimester_id_fkey" FOREIGN KEY ("trimester_id") REFERENCES "trimesters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "grade_submission_extensions" ADD CONSTRAINT "grade_submission_extensions_granted_by_id_fkey" FOREIGN KEY ("granted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "temporary_pickup_passes" ADD CONSTRAINT "temporary_pickup_passes_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "temporary_pickup_passes" ADD CONSTRAINT "temporary_pickup_passes_requested_by_guardian_id_fkey" FOREIGN KEY ("requested_by_guardian_id") REFERENCES "Guardian"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "temporary_pickup_passes" ADD CONSTRAINT "temporary_pickup_passes_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "student_departures" ADD CONSTRAINT "student_departures_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "student_departures" ADD CONSTRAINT "student_departures_temporary_pass_id_fkey" FOREIGN KEY ("temporary_pass_id") REFERENCES "temporary_pickup_passes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "student_departures" ADD CONSTRAINT "student_departures_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "hallway_check_logs" ADD CONSTRAINT "hallway_check_logs_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "hallway_check_logs" ADD CONSTRAINT "hallway_check_logs_inspector_id_fkey" FOREIGN KEY ("inspector_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "disciplinary_records" ADD CONSTRAINT "disciplinary_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "disciplinary_records" ADD CONSTRAINT "disciplinary_records_reported_by_id_fkey" FOREIGN KEY ("reported_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "disciplinary_records" ADD CONSTRAINT "disciplinary_records_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "academic_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "parent_citations" ADD CONSTRAINT "parent_citations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "parent_citations" ADD CONSTRAINT "parent_citations_guardian_id_fkey" FOREIGN KEY ("guardian_id") REFERENCES "Guardian"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "parent_citations" ADD CONSTRAINT "parent_citations_issued_by_id_fkey" FOREIGN KEY ("issued_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "parent_citations" ADD CONSTRAINT "parent_citations_disciplinary_record_id_fkey" FOREIGN KEY ("disciplinary_record_id") REFERENCES "disciplinary_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "annual_subject_summaries" ADD CONSTRAINT "annual_subject_summaries_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "Enrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "annual_subject_summaries" ADD CONSTRAINT "annual_subject_summaries_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "annual_subject_summaries" ADD CONSTRAINT "annual_subject_summaries_teacher_assignment_id_fkey" FOREIGN KEY ("teacher_assignment_id") REFERENCES "teacher_assignments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

    -- AddForeignKey
    ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$migration$;
