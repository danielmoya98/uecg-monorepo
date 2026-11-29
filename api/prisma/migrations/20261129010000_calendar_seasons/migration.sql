-- Temporadas del calendario: descanso pedagógico, horario de invierno y suspensiones.
CREATE TYPE "CalendarSeasonType" AS ENUM ('PEDAGOGICAL_BREAK', 'WINTER_SCHEDULE', 'CLASS_SUSPENSION');
CREATE TYPE "CalendarSeasonAction" AS ENUM ('CREATED', 'UPDATED', 'DELETED', 'NOTIFIED');

CREATE TABLE "calendar_seasons" (
    "id" TEXT NOT NULL,
    "academic_year_id" TEXT NOT NULL,
    "type" "CalendarSeasonType" NOT NULL,
    "name" TEXT NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "shift" "Shift",
    "notes" TEXT,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "last_notified_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "calendar_seasons_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "calendar_seasons_academic_year_id_type_idx" ON "calendar_seasons"("academic_year_id", "type");
CREATE INDEX "calendar_seasons_start_date_end_date_idx" ON "calendar_seasons"("start_date", "end_date");
ALTER TABLE "calendar_seasons" ADD CONSTRAINT "calendar_seasons_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "calendar_seasons" ADD CONSTRAINT "calendar_seasons_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "calendar_seasons" ADD CONSTRAINT "calendar_seasons_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "calendar_season_periods" (
    "id" TEXT NOT NULL,
    "season_id" TEXT NOT NULL,
    "class_period_id" TEXT NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    CONSTRAINT "calendar_season_periods_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "calendar_season_periods_season_id_class_period_id_key" ON "calendar_season_periods"("season_id", "class_period_id");
ALTER TABLE "calendar_season_periods" ADD CONSTRAINT "calendar_season_periods_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "calendar_seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "calendar_season_periods" ADD CONSTRAINT "calendar_season_periods_class_period_id_fkey" FOREIGN KEY ("class_period_id") REFERENCES "class_periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "calendar_season_changes" (
    "id" TEXT NOT NULL,
    "season_id" TEXT,
    "academic_year_id" TEXT NOT NULL,
    "action" "CalendarSeasonAction" NOT NULL,
    "user_id" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "calendar_season_changes_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "calendar_season_changes_academic_year_id_created_at_idx" ON "calendar_season_changes"("academic_year_id", "created_at" DESC);
CREATE INDEX "calendar_season_changes_season_id_idx" ON "calendar_season_changes"("season_id");
ALTER TABLE "calendar_season_changes" ADD CONSTRAINT "calendar_season_changes_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "calendar_seasons"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "calendar_season_changes" ADD CONSTRAINT "calendar_season_changes_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "calendar_season_changes" ADD CONSTRAINT "calendar_season_changes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
