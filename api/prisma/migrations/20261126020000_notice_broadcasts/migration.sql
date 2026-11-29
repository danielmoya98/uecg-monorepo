-- Historial de avisos masivos enviados desde el panel web.
CREATE TABLE IF NOT EXISTS "notice_broadcasts" (
    "id" TEXT NOT NULL,
    "sender_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" "SystemNotificationType" NOT NULL DEFAULT 'INFO',
    "link" TEXT,
    "audience" JSONB NOT NULL,
    "recipients_count" INTEGER NOT NULL DEFAULT 0,
    "push_sent" INTEGER NOT NULL DEFAULT 0,
    "push_failed" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "notice_broadcasts_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "notice_broadcasts_created_at_idx" ON "notice_broadcasts"("created_at" DESC);
ALTER TABLE "notice_broadcasts" ADD CONSTRAINT "notice_broadcasts_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
