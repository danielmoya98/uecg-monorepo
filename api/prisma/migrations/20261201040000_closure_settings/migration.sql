-- Cierre de gestión: examen de diciembre opcional (apagado por norma).
ALTER TABLE "institutions" ADD COLUMN "enable_december_exam" BOOLEAN NOT NULL DEFAULT false;
