-- Encuestas a las familias. La respuesta es anónima: consta qué tutor respondió, no qué eligió.
CREATE TABLE "surveys" (
    "id" TEXT NOT NULL,
    "academic_year_id" TEXT NOT NULL,
    "question" VARCHAR(200) NOT NULL,
    "closes_on" DATE NOT NULL,
    "by_classroom" BOOLEAN NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closed_at" TIMESTAMP(3),

    CONSTRAINT "surveys_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "survey_classrooms" (
    "survey_id" TEXT NOT NULL,
    "classroom_id" TEXT NOT NULL,

    CONSTRAINT "survey_classrooms_pkey" PRIMARY KEY ("survey_id", "classroom_id")
);

CREATE TABLE "survey_options" (
    "id" TEXT NOT NULL,
    "survey_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "text" VARCHAR(80) NOT NULL,
    "votes" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "survey_options_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "survey_replies" (
    "survey_id" TEXT NOT NULL,
    "guardian_id" TEXT NOT NULL,

    CONSTRAINT "survey_replies_pkey" PRIMARY KEY ("survey_id", "guardian_id")
);

CREATE INDEX "surveys_academic_year_id_created_at_idx" ON "surveys"("academic_year_id", "created_at");
CREATE UNIQUE INDEX "survey_options_survey_id_position_key" ON "survey_options"("survey_id", "position");

ALTER TABLE "surveys" ADD CONSTRAINT "surveys_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "surveys" ADD CONSTRAINT "surveys_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "survey_classrooms" ADD CONSTRAINT "survey_classrooms_survey_id_fkey" FOREIGN KEY ("survey_id") REFERENCES "surveys"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "survey_classrooms" ADD CONSTRAINT "survey_classrooms_classroom_id_fkey" FOREIGN KEY ("classroom_id") REFERENCES "classrooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "survey_options" ADD CONSTRAINT "survey_options_survey_id_fkey" FOREIGN KEY ("survey_id") REFERENCES "surveys"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "survey_replies" ADD CONSTRAINT "survey_replies_survey_id_fkey" FOREIGN KEY ("survey_id") REFERENCES "surveys"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "survey_replies" ADD CONSTRAINT "survey_replies_guardian_id_fkey" FOREIGN KEY ("guardian_id") REFERENCES "Guardian"("id") ON DELETE CASCADE ON UPDATE CASCADE;
