-- Roles: marcas de rol fundacional / plantilla y versión de permisos por defecto.
-- Cambio aditivo: no modifica ni elimina datos existentes.
ALTER TABLE "roles" ADD COLUMN IF NOT EXISTS "is_system" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "roles" ADD COLUMN IF NOT EXISTS "is_template" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "roles" ADD COLUMN IF NOT EXISTS "seed_version" INTEGER NOT NULL DEFAULT 0;

-- Los roles fundacionales activos hoy quedan marcados como de sistema.
UPDATE "roles" SET "is_system" = true
WHERE "name" IN ('SUPER_ADMIN', 'DIRECTOR', 'DOCENTE', 'ESTUDIANTE', 'PADRE');
