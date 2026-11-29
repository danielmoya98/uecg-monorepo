import type { ContinuousAssessmentItem, ContinuousScoreStatus } from '../types/grades.types'

/** Etiquetas según el tipo: una actividad se "entrega"; una valoración se "presenta". */
export const statusLabel = (status: ContinuousScoreStatus, kind: ContinuousAssessmentItem['kind']) => {
  const activity = kind === 'ACTIVITY'
  switch (status) {
    case 'DELIVERED':
      return activity ? 'Entregó' : 'Evaluado'
    case 'NOT_DELIVERED':
      return activity ? 'No entregó' : 'No se presentó'
    case 'EXEMPT':
      return 'Exento'
    default:
      return 'Pendiente'
  }
}
