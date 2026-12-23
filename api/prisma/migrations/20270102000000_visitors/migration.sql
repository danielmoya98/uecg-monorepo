-- Registro de visitantes en portería. El C.I. se guarda cifrado por la API.
CREATE TABLE "visitors" (
    "id" TEXT NOT NULL,
    "full_name" VARCHAR(100) NOT NULL,
    "ci" TEXT,
    "visiting" VARCHAR(100) NOT NULL,
    "reason" VARCHAR(200),
    "entered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "exited_at" TIMESTAMP(3),
    "registered_by_id" TEXT,
    "exit_by_id" TEXT,

    CONSTRAINT "visitors_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "visitors_entered_at_idx" ON "visitors"("entered_at");
ALTER TABLE "visitors" ADD CONSTRAINT "visitors_registered_by_id_fkey" FOREIGN KEY ("registered_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "visitors" ADD CONSTRAINT "visitors_exit_by_id_fkey" FOREIGN KEY ("exit_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
