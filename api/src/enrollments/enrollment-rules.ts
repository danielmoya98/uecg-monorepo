import type { EnrollmentStatus } from '../../prisma/generated/client';

/** Estados que ocupan un cupo del curso (en trámite, inscrito u observado). */
export const SEAT_STATUSES: EnrollmentStatus[] = ['REVISION_SIE', 'INSCRITO', 'OBSERVADO'];

/** Estados de salida del colegio: desactivan la cuenta, el carnet y los pases de retiro. */
export const WITHDRAWN_STATUSES: EnrollmentStatus[] = ['RETIRADO', 'TRASLADO'];

/** Estados que todavía se pueden borrar (inscripción creada por error, sin historial). */
export const DELETABLE_STATUSES: EnrollmentStatus[] = ['REVISION_SIE', 'RECHAZADO'];
