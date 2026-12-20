-- Fotos que sube el colegio para la landing (los bytes van en stored_files).
CREATE TABLE "website_photos" (
    "id" TEXT NOT NULL,
    "label" VARCHAR(60) NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "file_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "website_photos_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "website_photos_file_id_key" ON "website_photos"("file_id");
ALTER TABLE "website_photos" ADD CONSTRAINT "website_photos_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "stored_files"("id") ON DELETE CASCADE ON UPDATE CASCADE;
