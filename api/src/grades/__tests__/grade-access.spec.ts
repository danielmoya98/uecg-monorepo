import { ForbiddenException } from '@nestjs/common';
import { assertGradeAccess } from '../grade-access';
import { SystemPermissions } from '../../auth/constants/permissions.constant';

describe('assertGradeAccess (notas durante una suplencia)', () => {
  const assignment = { id: 'a1', teacherId: 'titular' };
  const teacher = (userId: string) =>
    ({ userId, role: 'DOCENTE', permissions: [SystemPermissions.UPDATE_OWN_GRADE] }) as any;
  const substitution = {
    substituteTeacherId: 'suplente',
    endDate: new Date('2028-03-20T00:00:00.000Z'),
    substituteTeacher: { fullName: 'Ana Suplente' },
  };

  let prisma: any;
  beforeEach(() => {
    prisma = { teacherSubstitution: { findFirst: jest.fn().mockResolvedValue(null) } };
  });

  it('sin suplencia, el titular lee y escribe', async () => {
    await expect(assertGradeAccess(prisma, assignment, teacher('titular'), 'write')).resolves.toBeUndefined();
    await expect(assertGradeAccess(prisma, assignment, teacher('titular'), 'read')).resolves.toBeUndefined();
  });

  it('sin suplencia, otro docente no ve ni escribe', async () => {
    await expect(assertGradeAccess(prisma, assignment, teacher('otro'), 'read')).rejects.toThrow(ForbiddenException);
  });

  it('con suplencia vigente, el suplente lee y escribe', async () => {
    prisma.teacherSubstitution.findFirst.mockResolvedValue(substitution);
    await expect(assertGradeAccess(prisma, assignment, teacher('suplente'), 'write')).resolves.toBeUndefined();
    await expect(assertGradeAccess(prisma, assignment, teacher('suplente'), 'read')).resolves.toBeUndefined();
  });

  it('con suplencia vigente, el titular solo lee', async () => {
    prisma.teacherSubstitution.findFirst.mockResolvedValue(substitution);
    await expect(assertGradeAccess(prisma, assignment, teacher('titular'), 'read')).resolves.toBeUndefined();
    await expect(assertGradeAccess(prisma, assignment, teacher('titular'), 'write')).rejects.toThrow(
      'Ana Suplente te suple en esta materia hasta el 20/3',
    );
  });

  it('con suplencia vigente, un tercer docente sigue sin acceso', async () => {
    prisma.teacherSubstitution.findFirst.mockResolvedValue(substitution);
    await expect(assertGradeAccess(prisma, assignment, teacher('otro'), 'read')).rejects.toThrow(ForbiddenException);
  });

  it('Dirección pasa sin consultar suplencias', async () => {
    const director = { userId: 'dir', role: 'DIRECTOR', permissions: [SystemPermissions.READ_ALL_GRADE] } as any;
    await expect(assertGradeAccess(prisma, assignment, director, 'write')).resolves.toBeUndefined();
    expect(prisma.teacherSubstitution.findFirst).not.toHaveBeenCalled();
  });
});
