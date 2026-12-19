import { useLiveCheck } from '@/shared/hooks/use-live-check'
import type { FieldStatusValue } from '@/shared/ui'
import { CI_PATTERN } from '@/shared/lib/field-formats'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { EnrollmentsService } from '../api/enrollments.service'

/** Largo desde el que vale la pena consultar un código RUDE. */
const MIN_RUDE = 5

/**
 * Verifica en vivo la CI y el código RUDE de una ficha (solo personal con permiso de inscribir).
 * `blocked`: con esos datos la API rechazaría la ficha.
 */
export function useStudentCheck(params: { ci?: string; rudeCode?: string; academicYearId?: string; enrollmentId?: string }) {
  const ci = params.ci?.trim() ?? ''
  const rude = params.rudeCode?.trim() ?? ''
  const { academicYearId, enrollmentId } = params

  const ciCheck = useLiveCheck(
    `student-ci:${academicYearId ?? ''}`,
    CI_PATTERN.test(ci) ? ci : null,
    (value) => EnrollmentsService.liveCheck({ ci: value, academicYearId }),
  )
  const rudeCheck = useLiveCheck(
    `student-rude:${enrollmentId ?? ''}:${ci}`,
    rude.length >= MIN_RUDE ? rude : null,
    (value) => EnrollmentsService.liveCheck({ rudeCode: value, ci: ci || undefined, enrollmentId }),
  )

  const owner = ciCheck.result?.ci
  const ciStatus: FieldStatusValue | null = ciCheck.checking
    ? { tone: 'checking', message: 'Buscando esa CI…' }
    : !ciCheck.result
      ? null
      : !owner
        ? { tone: 'ok', message: 'CI sin registrar' }
        : owner.enrolledIn
          ? { tone: 'error', message: `Ya está inscrito en esta gestión: ${owner.studentName}, ${classroomLabel(owner.enrolledIn)}` }
          : {
              tone: 'warning',
              message: `Ya tiene ficha: ${owner.studentName}${owner.lastYear ? ` (última gestión ${owner.lastYear})` : ''}. Se inscribirá a ese estudiante, con sus nombres ya registrados`,
            }

  const rudeOwner = rudeCheck.result?.rudeCode
  const rudeStatus: FieldStatusValue | null = rudeCheck.checking
    ? { tone: 'checking', message: 'Buscando ese código…' }
    : !rudeCheck.result
      ? null
      : rudeOwner
        ? { tone: 'error', message: `Ese código ya es de ${rudeOwner.studentName}` }
        : { tone: 'ok', message: 'Código disponible' }

  return { ciStatus, rudeStatus, ciBlocked: ciStatus?.tone === 'error', rudeBlocked: rudeStatus?.tone === 'error' }
}
