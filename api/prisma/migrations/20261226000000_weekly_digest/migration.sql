-- Resumen semanal para tutores: una sola fila de ajustes del colegio.
CREATE TABLE "weekly_digest_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "weekday" INTEGER NOT NULL DEFAULT 5,
    "time" VARCHAR(5) NOT NULL DEFAULT '18:00',
    "last_sent_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "weekly_digest_settings_pkey" PRIMARY KEY ("id")
);

-- Tutores que lo apagaron desde la app.
CREATE TABLE "weekly_digest_opt_outs" (
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "weekly_digest_opt_outs_pkey" PRIMARY KEY ("user_id")
);

ALTER TABLE "weekly_digest_opt_outs" ADD CONSTRAINT "weekly_digest_opt_outs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
