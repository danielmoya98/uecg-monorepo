-- Estado de la guía de preparación del panel, por cuenta.
ALTER TABLE "users" ADD COLUMN "setup_guide" JSONB NOT NULL DEFAULT '{}';
