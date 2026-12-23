-- Tareas que se entregan por la app. Las ya anotadas siguen entregándose en clase.
ALTER TABLE "agenda_items"
    ADD COLUMN "submit_by" TIMESTAMP(3),
    ADD COLUMN "accepts_late" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "homework_submissions" (
    "id" TEXT NOT NULL,
    "agenda_item_id" TEXT NOT NULL,
    "enrollment_id" TEXT NOT NULL,
    "text" VARCHAR(4000),
    "file_id" TEXT,
    "submitted_at" TIMESTAMP(3) NOT NULL,
    "feedback" VARCHAR(500),
    "feedback_at" TIMESTAMP(3),

    CONSTRAINT "homework_submissions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "homework_submissions_file_id_key" ON "homework_submissions"("file_id");
CREATE UNIQUE INDEX "homework_submissions_agenda_item_id_enrollment_id_key" ON "homework_submissions"("agenda_item_id", "enrollment_id");
CREATE INDEX "homework_submissions_enrollment_id_idx" ON "homework_submissions"("enrollment_id");

ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_agenda_item_id_fkey" FOREIGN KEY ("agenda_item_id") REFERENCES "agenda_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "Enrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "stored_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;
