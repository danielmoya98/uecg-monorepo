-- Textos de WhatsApp que Dirección cambió. Sin fila, vale el texto original del sistema.
CREATE TABLE "whatsapp_templates" (
    "kind" VARCHAR(20) NOT NULL,
    "body" VARCHAR(700) NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "whatsapp_templates_pkey" PRIMARY KEY ("kind")
);
