import type { DataUpdateRequest } from "../types/data-updates.types";

export const REQUEST_TABS = ["review", "approved", "folder"] as const;
export type RequestTab = (typeof REQUEST_TABS)[number];

/**
 * Fichas enviadas cuyo folder físico todavía no llegó a secretaría: una por estudiante, la
 * primera de la lista (las que están en revisión van antes que las aprobadas).
 */
export function missingFolder(requests: DataUpdateRequest[]): DataUpdateRequest[] {
  const seen = new Set<string>();
  return requests.filter((r) => {
    if (r.hasPhysicalFolder || seen.has(r.enrollmentId)) return false;
    seen.add(r.enrollmentId);
    return true;
  });
}
