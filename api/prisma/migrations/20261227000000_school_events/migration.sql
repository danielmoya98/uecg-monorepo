-- Eventos del colegio en el calendario (entrega de boletines, hora cívica...).
CREATE TYPE "SchoolEventAudience" AS ENUM ('ALL', 'FAMILIES', 'TEACHERS');

CREATE TABLE "school_events" (
    "id" TEXT NOT NULL,
    "academic_year_id" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "date" DATE NOT NULL,
    "time" VARCHAR(5),
    "audience" "SchoolEventAudience" NOT NULL DEFAULT 'ALL',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "school_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "school_events_academic_year_id_date_idx" ON "school_events"("academic_year_id", "date");

ALTER TABLE "school_events" ADD CONSTRAINT "school_events_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Recordatorio del día anterior: una sola fila de ajustes.
CREATE TABLE "event_reminder_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "time" VARCHAR(5) NOT NULL DEFAULT '18:00',
    "last_sent_on" DATE,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_reminder_settings_pkey" PRIMARY KEY ("id")
);
