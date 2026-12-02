-- Fecha en que el docente pidió el cambio de nota: la bandeja de Dirección la
-- mostraba como "Invalid Date". Las solicitudes previas quedan con la fecha de
-- esta migración.
ALTER TABLE "grade_change_requests" ADD COLUMN "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
