-- CreateEnum
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'SchoolGrade') THEN
    CREATE TYPE "SchoolGrade" AS ENUM ('PRIMERO', 'SEGUNDO', 'TERCERO', 'CUARTO', 'QUINTO', 'SEXTO');
  END IF;
END $$;

-- 1. Normalización de datos existentes en classrooms.grade
UPDATE "classrooms"
SET "grade" = CASE
  WHEN UPPER(TRIM("grade")) IN ('PRIMERO', '1', '1RO', '1°', '1º', 'PRIMERA SECCIÓN', 'PRIMERA SECCION') THEN 'PRIMERO'
  WHEN UPPER(TRIM("grade")) IN ('SEGUNDO', '2', '2DO', '2°', '2º', 'SEGUNDA SECCIÓN', 'SEGUNDA SECCION') THEN 'SEGUNDO'
  WHEN UPPER(TRIM("grade")) IN ('TERCERO', '3', '3RO', '3°', '3º') THEN 'TERCERO'
  WHEN UPPER(TRIM("grade")) IN ('CUARTO', '4', '4TO', '4°', '4º') THEN 'CUARTO'
  WHEN UPPER(TRIM("grade")) IN ('QUINTO', '5', '5TO', '5°', '5º') THEN 'QUINTO'
  WHEN UPPER(TRIM("grade")) IN ('SEXTO', '6', '6TO', '6°', '6º') THEN 'SEXTO'
  ELSE 'PRIMERO'
END;

-- 2. Alterar columna grade a tipo SchoolGrade
ALTER TABLE "classrooms" ALTER COLUMN "grade" TYPE "SchoolGrade" USING "grade"::"SchoolGrade";

-- 3. Saneamiento en Student: eliminar columnas duplicadas
ALTER TABLE "Student" DROP COLUMN IF EXISTS "learningDisability";
ALTER TABLE "Student" DROP COLUMN IF EXISTS "extraordinaryTalent";

-- 4. Desacoplamiento de tokens FCM hacia user_sessions
ALTER TABLE "user_sessions" ADD COLUMN IF NOT EXISTS "fcm_token" TEXT;
CREATE INDEX IF NOT EXISTS "user_sessions_fcm_token_idx" ON "user_sessions"("fcm_token");

-- Migrar tokens existentes de users a la sesión más reciente antes de purgar
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'users' AND column_name = 'fcm_tokens'
  ) THEN
    UPDATE "user_sessions" s
    SET "fcm_token" = u."fcm_tokens"[1]
    FROM "users" u
    WHERE s."user_id" = u."id"
      AND u."fcm_tokens" IS NOT NULL
      AND array_length(u."fcm_tokens", 1) > 0
      AND s."fcm_token" IS NULL;

    ALTER TABLE "users" DROP COLUMN "fcm_tokens";
  END IF;
END $$;

-- 5. Parámetros institucionales en institutions
ALTER TABLE "institutions" ADD COLUMN IF NOT EXISTS "motto" TEXT;
ALTER TABLE "institutions" ADD COLUMN IF NOT EXISTS "logo_url" TEXT;
ALTER TABLE "institutions" ADD COLUMN IF NOT EXISTS "seal_url" TEXT;
