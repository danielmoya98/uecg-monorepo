import { NotificationCategory as C, SystemNotificationType } from '../../prisma/generated/client';

/** Prioridad alta: pide hacer algo o es urgente. El resto solo informa. */
export const HIGH_PRIORITY: SystemNotificationType[] = [
  SystemNotificationType.CRITICAL,
  SystemNotificationType.ACTION_REQUIRED,
];

const BY_KIND: Record<string, C> = {
  QR_FOREIGN_STUDENT: C.ATTENDANCE,
  JUSTIFICATION_REVIEWED: C.ATTENDANCE,
  STUDENT_DEPARTURE: C.ATTENDANCE,
  TEMPORARY_PASS_CANCELLED: C.ATTENDANCE,
  PARENT_CITATION: C.DISCIPLINE,
  CONTINUOUS_ACTIVITY_CREATED: C.ACADEMIC,
  CONTINUOUS_NOT_DELIVERED: C.ACADEMIC,
  ANNUAL_DICTAMEN: C.ACADEMIC,
  TEACHER_SUBSTITUTION: C.ACADEMIC,
};

const BY_LINK: [string, C][] = [
  ['/attendance', C.ATTENDANCE],
  ['/grades', C.ACADEMIC],
  ['/discipline', C.DISCIPLINE],
  ['/data-updates', C.ENROLLMENT],
  ['/enrollments', C.ENROLLMENT],
];

/** Categoría de una notificación que no la indica: por su clase (`metadata.type`) o por la pantalla que abre. */
export function categoryOf(n: { link?: string | null; metadata?: unknown }): C {
  const meta = (n.metadata ?? {}) as Record<string, unknown>;
  if (meta.source === 'NOTICE_BROADCAST') return C.NOTICE;
  const kind = typeof meta.type === 'string' && Object.hasOwn(BY_KIND, meta.type) ? BY_KIND[meta.type] : undefined;
  return kind ?? BY_LINK.find(([prefix]) => n.link?.startsWith(prefix))?.[1] ?? C.SYSTEM;
}
