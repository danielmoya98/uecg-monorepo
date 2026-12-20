-- Modo auditor: el antes y el después de cada dato importante.
CREATE TABLE "audit_changes" (
    "id" TEXT NOT NULL,
    "audit_log_id" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "student_id" TEXT,
    "operation" TEXT NOT NULL,
    "label" TEXT,
    "diff" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_changes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "audit_changes_audit_log_id_idx" ON "audit_changes"("audit_log_id");
CREATE INDEX "audit_changes_student_id_created_at_idx" ON "audit_changes"("student_id", "created_at");
CREATE INDEX "audit_changes_entity_entity_id_created_at_idx" ON "audit_changes"("entity", "entity_id", "created_at");

ALTER TABLE "audit_changes" ADD CONSTRAINT "audit_changes_audit_log_id_fkey" FOREIGN KEY ("audit_log_id") REFERENCES "audit_logs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
