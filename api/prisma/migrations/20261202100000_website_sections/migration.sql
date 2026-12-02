-- Contenido editable de la landing (módulo «Sitio web» del panel).
CREATE TABLE "website_sections" (
    "key" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "updated_by_id" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "website_sections_pkey" PRIMARY KEY ("key")
);
