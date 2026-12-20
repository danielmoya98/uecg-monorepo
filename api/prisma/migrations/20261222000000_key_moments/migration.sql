-- Momentos clave: cuáles ya vio cada persona (los momentos se calculan, no se guardan).
CREATE TABLE "key_moments_seen" (
    "user_id" TEXT NOT NULL,
    "key" VARCHAR(80) NOT NULL,
    "seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "key_moments_seen_pkey" PRIMARY KEY ("user_id", "key")
);

ALTER TABLE "key_moments_seen" ADD CONSTRAINT "key_moments_seen_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
