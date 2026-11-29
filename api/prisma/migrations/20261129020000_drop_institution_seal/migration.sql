-- El sello digital no se usa (la UE sella a mano los documentos impresos).
ALTER TABLE "institutions" DROP COLUMN IF EXISTS "seal_url";
