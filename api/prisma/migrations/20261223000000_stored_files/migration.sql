-- Archivos privados (los bytes van en una carpeta local o en Neon; aquí, solo sus datos).
CREATE TABLE "stored_files" (
    "id" TEXT NOT NULL,
    "kind" VARCHAR(30) NOT NULL,
    "storage_key" TEXT NOT NULL,
    "content_type" VARCHAR(60) NOT NULL,
    "size" INTEGER NOT NULL,
    "uploaded_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stored_files_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "stored_files_storage_key_key" ON "stored_files"("storage_key");
CREATE INDEX "stored_files_kind_created_at_idx" ON "stored_files"("kind", "created_at");
ALTER TABLE "stored_files" ADD CONSTRAINT "stored_files_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Certificado de una justificación.
ALTER TABLE "attendance_justifications" ADD COLUMN "document_file_id" TEXT;
CREATE UNIQUE INDEX "attendance_justifications_document_file_id_key" ON "attendance_justifications"("document_file_id");
ALTER TABLE "attendance_justifications" ADD CONSTRAINT "attendance_justifications_document_file_id_fkey" FOREIGN KEY ("document_file_id") REFERENCES "stored_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;
