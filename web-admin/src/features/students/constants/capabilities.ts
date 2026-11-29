/** Qué acciones ve cada rol en Población escolar. */
export interface StudentCapabilities {
  identity: boolean;
  manage: boolean;
  bulletin: boolean;
}

export const FULL_CAPABILITIES: StudentCapabilities = { identity: true, manage: true, bulletin: true };
