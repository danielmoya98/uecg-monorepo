import { PrismaService } from '../../prisma/prisma.service';

/** ¿El usuario autenticado es el propio estudiante? */
export async function isOwnStudent(
  prisma: PrismaService,
  userId: string,
  studentId: string,
): Promise<boolean> {
  const student = await prisma.student.findFirst({
    where: { id: studentId, user: { id: userId } },
    select: { id: true },
  });
  return !!student;
}

/** ¿El usuario autenticado es tutor vinculado al estudiante? */
export async function isGuardianOfStudent(
  prisma: PrismaService,
  userId: string,
  studentId: string,
): Promise<boolean> {
  const guardian = await prisma.guardian.findFirst({
    where: { user: { id: userId } },
    select: { id: true },
  });
  if (!guardian) return false;
  const relation = await prisma.studentGuardian.findUnique({
    where: { studentId_guardianId: { studentId, guardianId: guardian.id } },
    select: { studentId: true },
  });
  return !!relation;
}
