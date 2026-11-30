import { activeMemberWhere, assertStudentEnrolled, getAccountStanding, reportYearId } from '../account-standing';

const prisma = (o: { student?: any; guardianActive?: number; enrolled?: number }) =>
  ({
    student: { findFirst: jest.fn().mockResolvedValue(o.student ?? null) },
    studentGuardian: { count: jest.fn().mockResolvedValue(o.guardianActive ?? 0) },
    enrollment: { count: jest.fn().mockResolvedValue(o.enrolled ?? 0) },
  }) as any;

describe('account-standing', () => {
  it('el estudiante inscrito no es de solo lectura', async () => {
    const s = await getAccountStanding(prisma({ student: { enrollments: [{ id: 'e' }], _count: { enrollments: 0 } } }), 'u', 'ESTUDIANTE');
    expect(s.readOnly).toBe(false);
  });

  it('el egresado queda en solo lectura con su motivo', async () => {
    const s = await getAccountStanding(prisma({ student: { enrollments: [], _count: { enrollments: 1 } } }), 'u', 'ESTUDIANTE');
    expect(s).toMatchObject({ readOnly: true });
    expect(s.readOnlyReason).toContain('Egresaste');
  });

  it('el tutor sin hijos inscritos queda en solo lectura', async () => {
    expect((await getAccountStanding(prisma({ guardianActive: 0 }), 'u', 'PADRE')).readOnly).toBe(true);
    expect((await getAccountStanding(prisma({ guardianActive: 1 }), 'u', 'PADRE')).readOnly).toBe(false);
  });

  it('el personal nunca es de solo lectura y recibe avisos sin filtro', async () => {
    expect((await getAccountStanding(prisma({}), 'u', 'DOCENTE')).readOnly).toBe(false);
    expect(activeMemberWhere('DOCENTE')).toEqual({});
    expect(activeMemberWhere('PADRE')).toHaveProperty('guardian');
  });

  it('bloquea trámites sobre un estudiante sin inscripción vigente', async () => {
    await expect(assertStudentEnrolled(prisma({ enrolled: 0 }), 's')).rejects.toThrow('solo se puede consultar');
    await expect(assertStudentEnrolled(prisma({ enrolled: 1 }), 's')).resolves.toBeUndefined();
  });

  describe('reportYearId', () => {
    const p = (current: any, last: any) =>
      ({
        enrollment: { findFirst: jest.fn().mockResolvedValueOnce(current).mockResolvedValueOnce(last) },
        academicYear: { findFirst: jest.fn().mockResolvedValue({ id: 'activa' }) },
      }) as any;
    const past = new Date('2020-01-01');
    const future = new Date('2999-01-01');

    it('con la gestión en curso muestra la vigente', async () => {
      expect(await reportYearId(p({ academicYearId: 'y27', academicYear: { startDate: past } }, null), 's')).toBe('y27');
    });
    it('en vacaciones muestra la gestión anterior', async () => {
      expect(await reportYearId(p({ academicYearId: 'y27', academicYear: { startDate: future } }, { academicYearId: 'y26' }), 's')).toBe('y26');
    });
    it('el egresado ve su última gestión cursada', async () => {
      expect(await reportYearId(p(null, { academicYearId: 'y26' }), 's')).toBe('y26');
    });
    it('el alumno nuevo en vacaciones ve la vigente', async () => {
      expect(await reportYearId(p({ academicYearId: 'y27', academicYear: { startDate: future } }, null), 's')).toBe('activa');
    });
  });
});
