-- Motivo y fecha del último cambio de estado de la inscripción (retiro, traslado, rechazo).
ALTER TABLE "Enrollment" ADD COLUMN "status_reason" TEXT,
  ADD COLUMN "status_changed_at" TIMESTAMP(3);
