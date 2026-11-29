-- Contador de intentos fallidos del código de recuperación (por usuario).
ALTER TABLE "users" ADD COLUMN "reset_code_attempts" INTEGER NOT NULL DEFAULT 0;
