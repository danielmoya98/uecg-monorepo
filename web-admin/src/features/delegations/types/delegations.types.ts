export type DelegationStatus = 'ACTIVE' | 'SCHEDULED' | 'INEFFECTIVE' | 'EXPIRED' | 'REVOKED'

export interface DelegationTask {
  id: string
  label: string
  description: string
  /** Se puede dar a un padre o madre. */
  guardians: boolean
}

export interface Delegation {
  id: string
  task: string
  taskLabel: string
  reason: string
  status: DelegationStatus
  startsAt: string
  /** Medianoche en que termina: el último día es el anterior. */
  expiresAt: string
  revokedAt: string | null
  user: { id: string; fullName: string; role?: string }
  grantedBy: { id: string; fullName: string }
  revokedBy: string | null
}

export interface CreateDelegationPayload {
  userId: string
  task: string
  startDate: string
  endDate: string
  reason: string
}
