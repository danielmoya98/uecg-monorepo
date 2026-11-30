-- Historial de carnets: emisiones, reposiciones por pérdida/deterioro y anulaciones.
CREATE TYPE "CarnetIssueReason" AS ENUM ('EMISION', 'LOTE', 'REPOSICION_PERDIDA', 'REPOSICION_DETERIORO', 'REVOCACION');

CREATE TABLE "carnet_issues" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "reason" "CarnetIssueReason" NOT NULL,
    "note" TEXT,
    "issued_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "carnet_issues_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "carnet_issues_student_id_created_at_idx" ON "carnet_issues"("student_id", "created_at");

ALTER TABLE "carnet_issues" ADD CONSTRAINT "carnet_issues_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "carnet_issues" ADD CONSTRAINT "carnet_issues_issued_by_id_fkey" FOREIGN KEY ("issued_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
