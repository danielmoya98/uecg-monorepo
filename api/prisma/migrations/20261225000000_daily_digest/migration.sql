-- Resumen diario para Dirección: una sola fila de ajustes.
CREATE TABLE "daily_digest_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "time" VARCHAR(5) NOT NULL DEFAULT '14:30',
    "last_sent_on" DATE,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_digest_settings_pkey" PRIMARY KEY ("id")
);
