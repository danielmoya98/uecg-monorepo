-- Alertas tempranas: reglas ajustables y seguimiento de cada alerta.
CREATE TABLE "alert_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "rules" JSONB NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "alert_settings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "alert_follow_ups" (
    "id" TEXT NOT NULL,
    "enrollment_id" TEXT NOT NULL,
    "note" VARCHAR(500) NOT NULL,
    "covered" JSONB NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alert_follow_ups_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "alert_follow_ups_enrollment_id_created_at_idx" ON "alert_follow_ups"("enrollment_id", "created_at");

ALTER TABLE "alert_follow_ups" ADD CONSTRAINT "alert_follow_ups_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "Enrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "alert_follow_ups" ADD CONSTRAINT "alert_follow_ups_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
