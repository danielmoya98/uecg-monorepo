-- Solicitudes de prórroga de calificaciones enviadas por docentes a Dirección.
CREATE TYPE "ExtensionRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

CREATE TABLE "grade_extension_requests" (
    "id" TEXT NOT NULL,
    "teacher_id" TEXT NOT NULL,
    "teacher_assignment_id" TEXT,
    "trimester_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "requested_until" TIMESTAMP(3),
    "status" "ExtensionRequestStatus" NOT NULL DEFAULT 'PENDING',
    "resolved_by_id" TEXT,
    "resolved_at" TIMESTAMP(3),
    "resolution_note" TEXT,
    "extension_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "grade_extension_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "grade_extension_requests_status_created_at_idx" ON "grade_extension_requests"("status", "created_at" DESC);
CREATE INDEX "grade_extension_requests_teacher_id_trimester_id_status_idx" ON "grade_extension_requests"("teacher_id", "trimester_id", "status");

ALTER TABLE "grade_extension_requests" ADD CONSTRAINT "grade_extension_requests_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "grade_extension_requests" ADD CONSTRAINT "grade_extension_requests_resolved_by_id_fkey" FOREIGN KEY ("resolved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "grade_extension_requests" ADD CONSTRAINT "grade_extension_requests_teacher_assignment_id_fkey" FOREIGN KEY ("teacher_assignment_id") REFERENCES "teacher_assignments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "grade_extension_requests" ADD CONSTRAINT "grade_extension_requests_trimester_id_fkey" FOREIGN KEY ("trimester_id") REFERENCES "trimesters"("id") ON DELETE CASCADE ON UPDATE CASCADE;
