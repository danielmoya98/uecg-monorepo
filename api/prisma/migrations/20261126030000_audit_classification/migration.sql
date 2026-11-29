-- Clasificación de negocio e instantánea del actor en la auditoría (aditivo)
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "category" TEXT;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "action" TEXT;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "actor_role" TEXT;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "actor_label" TEXT;

CREATE INDEX IF NOT EXISTS "audit_logs_category_created_at_idx" ON "audit_logs"("category", "created_at");
CREATE INDEX IF NOT EXISTS "audit_logs_user_id_created_at_idx" ON "audit_logs"("user_id", "created_at");
