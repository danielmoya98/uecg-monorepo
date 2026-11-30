import { api } from "@/shared/api/client";

export const ReportsService = {
  /**
   * Obtiene los datos académicos y de calificaciones estructurados en JSON para un boletín individual
   * de un estudiante (Libreta Oficial Ley 070). El frontend procesará este JSON y renderizará
   * la Libreta en el cliente con @react-pdf/renderer.
   * 
   * @param enrollmentId ID de la inscripción del estudiante.
   * @returns Datos estructurados de la libreta Ley 070.
   */
  getIndividualBulletinData: async (enrollmentId: string) => {
    const response = await api.get(`/reports/bulletin/${enrollmentId}`);
    return response.data.data !== undefined ? response.data.data : response.data;
  },
};
