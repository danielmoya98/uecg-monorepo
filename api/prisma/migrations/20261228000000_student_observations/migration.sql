-- Observaciones de seguimiento: privadas entre su autor, el asesor del curso y Dirección.
CREATE TABLE "student_observations" (
    "id" TEXT NOT NULL,
    "enrollment_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "subject_id" TEXT,
    "kind" VARCHAR(20) NOT NULL,
    "text" VARCHAR(500) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "edited_at" TIMESTAMP(3),

    CONSTRAINT "student_observations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "student_observations_enrollment_id_created_at_idx" ON "student_observations"("enrollment_id", "created_at");
CREATE INDEX "student_observations_author_id_idx" ON "student_observations"("author_id");

ALTER TABLE "student_observations" ADD CONSTRAINT "student_observations_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "Enrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "student_observations" ADD CONSTRAINT "student_observations_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "student_observations" ADD CONSTRAINT "student_observations_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
