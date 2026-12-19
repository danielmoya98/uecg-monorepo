/** Papeles que se piden según el tipo de inscripción. */
export const DOCUMENT_REQUIREMENTS: Record<string, { id: string; label: string; optional?: boolean }[]> = {
  NUEVO: [
    { id: "certNacimiento", label: "Certificado Nacimiento (Orig/Fotocopia)" },
    { id: "ciEstudiante", label: "C.I. Estudiante (Orig/Fotocopia)" },
    { id: "ciTutor", label: "C.I. Padre/Madre/Tutor (Fotocopia)" },
    { id: "vacunas", label: "Carnet de Vacunas (Fotocopia)" },
    { id: "certCentroInfantil", label: "Certificado de Centro Infantil", optional: true },
  ],
  TRASPASO: [
    { id: "ciEstudiante", label: "C.I. Estudiante" },
    { id: "ciTutor", label: "C.I. Padre/Madre/Tutor" },
    { id: "libretaEscolar", label: "Libreta Escolar (Gestión anterior)" },
    { id: "rudeFisico", label: "Formulario RUDE Físico" },
    { id: "noAdeudo", label: "Certificado No Adeudo (Col. Privados)", optional: true },
  ],
  EXTRANJERO: [
    { id: "docIdentidadExt", label: "C.I. Extranjero o Pasaporte" },
    { id: "certNacimientoLegalizado", label: "Cert. Nacimiento Legalizado/Apostillado" },
    { id: "docsAcademicos", label: "Documentos Académicos Legalizados" },
    { id: "examenNivelacion", label: "Examen Nivelación (Comisión)", optional: true },
  ],
  ANTIGUO: [
    { id: "rudeActualizado", label: "Formulario RUDE actualizado", optional: true },
    { id: "ciVigente", label: "C.I. Estudiante (Fotocopia simple)", optional: true },
  ],
};
