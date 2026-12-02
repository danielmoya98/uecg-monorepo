import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { SubstitutionStatus } from '../../prisma/generated/client';
import { todayInBolivia } from '../calendar-seasons/calendar-seasons.service';
import { shortDay, utcDate } from '../teacher-assignments/substitution-coverage';

export type GradeAccessMode = 'read' | 'write';

/** Dirección y Secretaría ven y corrigen cualquier materia. */
export function isGradePowerUser(user: AuthenticatedUser): boolean {
  const permissions = user.permissions || [];
  return (
    permissions.includes(SystemPermissions.MANAGE_ALL) ||
    permissions.includes(SystemPermissions.READ_ALL_GRADE) ||
    permissions.includes(SystemPermissions.UPDATE_ALL_STUDENT)
  );
}

/** Suplencia activa hoy de esa materia, si la hay. */
export function activeSubstitutionToday(prisma: PrismaService, teacherAssignmentId: string) {
  const today = utcDate(todayInBolivia());
  return prisma.teacherSubstitution.findFirst({
    where: {
      teacherAssignmentId,
      status: SubstitutionStatus.ACTIVE,
      startDate: { lte: today },
      endDate: { gte: today },
    },
    select: {
      substituteTeacherId: true,
      endDate: true,
      substituteTeacher: { select: { fullName: true } },
    },
  });
}

/**
 * Quién puede ver o cargar las notas de una materia:
 * - sin suplencia, solo su titular;
 * - con una suplencia vigente hoy, el suplente las carga y el titular solo las ve.
 */
export async function assertGradeAccess(
  prisma: PrismaService,
  assignment: { id: string; teacherId: string },
  user: AuthenticatedUser,
  mode: GradeAccessMode,
): Promise<void> {
  if (isGradePowerUser(user)) return;

  const isOwner = assignment.teacherId === user.userId;
  const substitution = await activeSubstitutionToday(prisma, assignment.id);

  if (substitution) {
    if (substitution.substituteTeacherId === user.userId) return;
    if (isOwner) {
      if (mode === 'read') return;
      throw new ForbiddenException(
        `${substitution.substituteTeacher.fullName} te suple en esta materia hasta el ${shortDay(substitution.endDate)}: mientras dure la suplencia, las notas las registra el suplente.`,
      );
    }
  } else if (isOwner) {
    return;
  }

  throw new ForbiddenException(
    'Privacidad: No tienes permiso para ver o alterar las calificaciones de una materia que no dictas.',
  );
}
