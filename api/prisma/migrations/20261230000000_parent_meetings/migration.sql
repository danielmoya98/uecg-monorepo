-- Reuniones de padres: convocatoria, respuesta del tutor y asistencia.
CREATE TABLE "parent_meetings" (
    "id" TEXT NOT NULL,
    "academic_year_id" TEXT NOT NULL,
    "title" VARCHAR(100) NOT NULL,
    "topics" VARCHAR(500),
    "date" DATE NOT NULL,
    "time" VARCHAR(5) NOT NULL,
    "place" VARCHAR(100) NOT NULL,
    "by_classroom" BOOLEAN NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelled_at" TIMESTAMP(3),

    CONSTRAINT "parent_meetings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "parent_meeting_classrooms" (
    "meeting_id" TEXT NOT NULL,
    "classroom_id" TEXT NOT NULL,

    CONSTRAINT "parent_meeting_classrooms_pkey" PRIMARY KEY ("meeting_id", "classroom_id")
);

CREATE TABLE "parent_meeting_replies" (
    "meeting_id" TEXT NOT NULL,
    "guardian_id" TEXT NOT NULL,
    "attending" BOOLEAN,
    "comment" VARCHAR(200),
    "answered_at" TIMESTAMP(3),
    "attended" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "parent_meeting_replies_pkey" PRIMARY KEY ("meeting_id", "guardian_id")
);

CREATE INDEX "parent_meetings_academic_year_id_date_idx" ON "parent_meetings"("academic_year_id", "date");

ALTER TABLE "parent_meetings" ADD CONSTRAINT "parent_meetings_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "parent_meetings" ADD CONSTRAINT "parent_meetings_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "parent_meeting_classrooms" ADD CONSTRAINT "parent_meeting_classrooms_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "parent_meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "parent_meeting_classrooms" ADD CONSTRAINT "parent_meeting_classrooms_classroom_id_fkey" FOREIGN KEY ("classroom_id") REFERENCES "classrooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "parent_meeting_replies" ADD CONSTRAINT "parent_meeting_replies_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "parent_meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "parent_meeting_replies" ADD CONSTRAINT "parent_meeting_replies_guardian_id_fkey" FOREIGN KEY ("guardian_id") REFERENCES "Guardian"("id") ON DELETE CASCADE ON UPDATE CASCADE;
