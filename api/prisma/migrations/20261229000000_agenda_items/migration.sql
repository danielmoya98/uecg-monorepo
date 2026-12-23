-- Agenda del curso: exámenes y tareas que anota el docente, con o sin cuaderno pedagógico.
CREATE TABLE "agenda_items" (
    "id" TEXT NOT NULL,
    "teacher_assignment_id" TEXT NOT NULL,
    "kind" VARCHAR(10) NOT NULL,
    "title" VARCHAR(100) NOT NULL,
    "notes" VARCHAR(300),
    "date" DATE NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agenda_items_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "agenda_items_teacher_assignment_id_date_idx" ON "agenda_items"("teacher_assignment_id", "date");
CREATE INDEX "agenda_items_date_idx" ON "agenda_items"("date");

ALTER TABLE "agenda_items" ADD CONSTRAINT "agenda_items_teacher_assignment_id_fkey" FOREIGN KEY ("teacher_assignment_id") REFERENCES "teacher_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "agenda_items" ADD CONSTRAINT "agenda_items_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
