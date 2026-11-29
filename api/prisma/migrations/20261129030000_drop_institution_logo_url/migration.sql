-- El logo es fijo en el sistema (web-admin/src/assets/logo.svg); ya no se configura.
ALTER TABLE "institutions" DROP COLUMN IF EXISTS "logo_url";
