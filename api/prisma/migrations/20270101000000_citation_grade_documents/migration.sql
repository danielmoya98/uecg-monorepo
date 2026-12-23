-- Documento adjunto (opcional) de una citación y de una solicitud de cambio de nota.
ALTER TABLE "parent_citations" ADD COLUMN "document_file_id" TEXT;
CREATE UNIQUE INDEX "parent_citations_document_file_id_key" ON "parent_citations"("document_file_id");
ALTER TABLE "parent_citations" ADD CONSTRAINT "parent_citations_document_file_id_fkey" FOREIGN KEY ("document_file_id") REFERENCES "stored_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "grade_change_requests" ADD COLUMN "document_file_id" TEXT;
CREATE UNIQUE INDEX "grade_change_requests_document_file_id_key" ON "grade_change_requests"("document_file_id");
ALTER TABLE "grade_change_requests" ADD CONSTRAINT "grade_change_requests_document_file_id_fkey" FOREIGN KEY ("document_file_id") REFERENCES "stored_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;
