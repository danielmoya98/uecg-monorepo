-- Categoría de cada notificación, para filtrar el centro de notificaciones.
CREATE TYPE "NotificationCategory" AS ENUM ('ACADEMIC', 'ATTENDANCE', 'ENROLLMENT', 'DISCIPLINE', 'NOTICE', 'SYSTEM');

ALTER TABLE "notifications" ADD COLUMN "category" "NotificationCategory" NOT NULL DEFAULT 'SYSTEM';

-- Las ya guardadas se clasifican igual que las nuevas (notification-category.ts).
UPDATE "notifications" SET "category" = (CASE
  WHEN "metadata"->>'source' = 'NOTICE_BROADCAST' THEN 'NOTICE'
  WHEN "metadata"->>'type' IN ('QR_FOREIGN_STUDENT', 'JUSTIFICATION_REVIEWED', 'STUDENT_DEPARTURE', 'TEMPORARY_PASS_CANCELLED') THEN 'ATTENDANCE'
  WHEN "metadata"->>'type' = 'PARENT_CITATION' THEN 'DISCIPLINE'
  WHEN "metadata"->>'type' IN ('CONTINUOUS_ACTIVITY_CREATED', 'CONTINUOUS_NOT_DELIVERED', 'ANNUAL_DICTAMEN', 'TEACHER_SUBSTITUTION') THEN 'ACADEMIC'
  WHEN "link" LIKE '/attendance%' THEN 'ATTENDANCE'
  WHEN "link" LIKE '/grades%' THEN 'ACADEMIC'
  WHEN "link" LIKE '/discipline%' THEN 'DISCIPLINE'
  WHEN "link" LIKE '/data-updates%' OR "link" LIKE '/enrollments%' THEN 'ENROLLMENT'
  ELSE 'SYSTEM'
END)::"NotificationCategory";
