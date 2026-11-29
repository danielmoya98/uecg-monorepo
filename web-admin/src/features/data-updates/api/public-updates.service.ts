import { api } from "@/shared/api/client";
import type { PublicRudeForm, PublicRudeSubmitResponse, PublicRudeVerifyResponse } from "../types/data-updates.types";

export const PublicUpdatesService = {
  // 1. Verifica el token y trae los datos actuales del alumno
  verifyToken: async (token: string): Promise<PublicRudeVerifyResponse> => {
    const response = await api.get(`/data-updates/public/verify/${token}`);
    const data = response.data;
    return data?.data !== undefined ? data.data : data;
  },

  // 2. Envía el formulario lleno a la "cuarentena"
  submitUpdate: async (token: string, proposedData: PublicRudeForm): Promise<PublicRudeSubmitResponse> => {
    const response = await api.post(`/data-updates/public/submit/${token}`, proposedData);
    const data = response.data;
    return data?.data !== undefined ? data.data : data;
  },
};
