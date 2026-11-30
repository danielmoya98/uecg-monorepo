import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Cuentas de solo lectura: el estudiante sin inscripción en la gestión vigente
 * (egresado o que no continuó) y el tutor sin ningún hijo inscrito. Pueden
 * entrar a la app y ver notas y boletines anteriores, pero no hacer trámites
 * (justificaciones, pases, carnet QR) ni recibir avisos nuevos.
 */

/** Inscripción vigente: gestión activa y no retirada, trasladada ni rechazada. */
export const CURRENT_ENROLLMENT = {
  academicYear: { status: 'ACTIVE' as const },
  status: { in: ['INSCRITO' as const, 'OBSERVADO' as const, 'REVISION_SIE' as const] },
};

/** Filtro de usuarios que siguen recibiendo avisos según su rol. */
export function activeMemberWhere(roleName: string) {
  if (roleName === 'ESTUDIANTE') return { student: { enrollments: { some: CURRENT_ENROLLMENT } } };
  if (roleName === 'PADRE')
    return { guardian: { students: { some: { student: { enrollments: { some: CURRENT_ENROLLMENT } } } } } };
  return {};
}

export interface AccountStanding {
  readOnly: boolean;
  readOnlyReason: string | null;
}

const ACTIVE: AccountStanding = { readOnly: false, readOnlyReason: null };

export async function getAccountStanding(prisma: PrismaService, userId: string, roleName: string): Promise<AccountStanding> {
  if (roleName === 'ESTUDIANTE') {
    const student = await prisma.student.findFirst({
      where: { user: { id: userId } },
      select: {
        enrollments: { where: CURRENT_ENROLLMENT, select: { id: true }, take: 1 },
        _count: { select: { enrollments: { where: { promotionStatus: 'EGRESADO' } } } },
      },
    });
    if (!student || student.enrollments.length) return ACTIVE;
    return {
      readOnly: true,
      readOnlyReason: student._count.enrollments
        ? 'Egresaste del colegio. Puedes ver tus notas y boletines anteriores.'
        : 'No tienes inscripción en la gestión vigente. Puedes ver tus notas y boletines anteriores.',
    };
  }
  if (roleName === 'PADRE') {
    const active = await prisma.studentGuardian.count({
      where: { guardian: { user: { id: userId } }, student: { enrollments: { some: CURRENT_ENROLLMENT } } },
    });
    if (active) return ACTIVE;
    return {
      readOnly: true,
      readOnlyReason: 'Ninguno de tus hijos está inscrito en la gestión vigente. Puedes ver sus notas y boletines anteriores.',
    };
  }
  return ACTIVE;
}

/** Bloquea un trámite sobre un estudiante sin inscripción vigente. */
export async function assertStudentEnrolled(prisma: PrismaService, studentId: string) {
  const n = await prisma.enrollment.count({ where: { studentId, ...CURRENT_ENROLLMENT } });
  if (!n)
    throw new ForbiddenException(
      'El estudiante no está inscrito en la gestión vigente: solo se puede consultar su historial.',
    );
}

/**
 * Gestión cuyas notas y boletín se muestran al estudiante o a su tutor: la
 * vigente; si no está inscrito en ella (egresó o no continuó), la última que cursó.
 */
export async function reportYearId(prisma: PrismaService, studentId: string): Promise<string | null> {
  const studied = { in: ['INSCRITO' as const, 'OBSERVADO' as const] };
  const current = await prisma.enrollment.findFirst({
    where: { studentId, status: studied, academicYear: { status: 'ACTIVE' } },
    select: { academicYearId: true, academicYear: { select: { startDate: true } } },
  });
  // En vacaciones (la gestión nueva aún no empezó) se sigue mostrando la anterior.
  if (current && current.academicYear.startDate <= new Date()) return current.academicYearId;
  const last = await prisma.enrollment.findFirst({
    where: { studentId, status: studied, ...(current && { academicYearId: { not: current.academicYearId } }) },
    orderBy: { academicYear: { year: 'desc' } },
    select: { academicYearId: true },
  });
  if (last) return last.academicYearId;
  const active = await prisma.academicYear.findFirst({ where: { status: 'ACTIVE' }, select: { id: true } });
  return active?.id ?? null;
}
