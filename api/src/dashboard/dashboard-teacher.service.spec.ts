import { Test } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { DashboardService } from './dashboard.service';
import { PrismaService } from '../prisma/prisma.service';
import { InstitutionConfigService } from '../institutions/institution-config.service';

const Y26 = { id: 'y26', year: 2026, status: 'CLOSED' };

function makePrisma(active: { startDate: Date; endDate: Date } | null) {
  return {
    academicYear: {
      findFirst: jest.fn(async ({ where }: any) =>
        where.status === 'ACTIVE'
          ? active && { id: 'y27', year: 2027, ...active }
          : Y26,
      ),
      findUnique: jest.fn(async () => Y26),
    },
    scheduleSlot: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    enrollment: {
      count: jest.fn().mockResolvedValue(0),
      groupBy: jest.fn().mockResolvedValue([
        { promotionStatus: 'PROMOVIDO', _count: { _all: 18 } },
        { promotionStatus: 'RETENIDO', _count: { _all: 2 } },
      ]),
    },
    trimester: { findFirst: jest.fn().mockResolvedValue(null) },
    attendanceRecord: {
      findMany: jest.fn().mockResolvedValue([]),
      groupBy: jest.fn().mockResolvedValue([
        { status: 'PRESENT', _count: { _all: 90 } },
        { status: 'ABSENT', _count: { _all: 10 } },
      ]),
    },
    teacherAssignment: {
      findMany: jest.fn(async ({ where }: any) =>
        where.classroom.academicYearId === 'y26'
          ? [
              {
                id: 'ta1',
                subject: { name: 'Matemáticas' },
                classroom: { id: 'c1', grade: 'SEGUNDO', section: 'A', level: 'SECUNDARIA', _count: { enrollments: 20 } },
              },
            ]
          : [{ subject: { name: 'Física' }, classroom: { grade: 'TERCERO', section: 'A', level: 'SECUNDARIA' } }],
      ),
    },
    annualSubjectSummary: {
      groupBy: jest.fn(async ({ by }: any) =>
        by.includes('isApproved')
          ? [
              { teacherAssignmentId: 'ta1', isApproved: true, _count: { _all: 17 } },
              { teacherAssignmentId: 'ta1', isApproved: false, _count: { _all: 3 } },
            ]
          : [{ teacherAssignmentId: 'ta1', _avg: { annualAverage: 67.4 } }],
      ),
    },
  };
}

async function build(prisma: any) {
  const module = await Test.createTestingModule({
    providers: [
      DashboardService,
      { provide: PrismaService, useValue: prisma },
      { provide: CACHE_MANAGER, useValue: { get: jest.fn(), set: jest.fn(), del: jest.fn() } },
      { provide: InstitutionConfigService, useValue: { get: jest.fn(), getOrNull: jest.fn() } },
    ],
  }).compile();
  return module.get(DashboardService);
}

describe('Panel docente por gestión', () => {
  it('antes del inicio de la gestión activa: vacaciones, sin agenda, con resumen y carga nueva', async () => {
    const prisma = makePrisma({ startDate: new Date('2099-02-01'), endDate: new Date('2099-12-11') });
    const service = await build(prisma);
    const r: any = await service.getTeacherStats('doc');

    expect(r.mode).toBe('VACATION');
    expect(r.todaySchedule).toEqual([]);
    expect(r.pendingAttendance).toBe(0);
    expect(r.upcomingYear).toEqual({ year: 2027, startDate: new Date('2099-02-01') });
    expect(r.nextYearLoad).toEqual([expect.objectContaining({ subject: 'Física', group: 'TERCERO "A"', grade: 'TERCERO' })]);
    expect(r.yearSummary.year.year).toBe(2026);
    // Los horarios se consultan solo de una gestión que no existe (ninguna clase).
    expect(prisma.scheduleSlot.findMany.mock.calls[0][0].where.academicYearId).not.toBe('y27');
  });

  it('con la gestión activa en curso: horarios solo de esa gestión y sin resumen', async () => {
    const prisma = makePrisma({ startDate: new Date('2000-02-01'), endDate: new Date('2099-12-11') });
    const service = await build(prisma);
    const r: any = await service.getTeacherStats('doc');

    expect(r.mode).toBe('IN_SESSION');
    expect(r.yearSummary).toBeNull();
    expect(r.upcomingYear).toBeNull();
    expect(prisma.scheduleSlot.findMany.mock.calls[0][0].where.academicYearId).toBe('y27');
    expect(prisma.scheduleSlot.count.mock.calls[0][0].where.academicYearId).toBe('y27');
  });

  it('el resumen da promedio, aprobados, promovidos y asistencia de la gestión', async () => {
    const service = await build(makePrisma(null));
    const r: any = await service.getTeacherYearSummary('doc', 'y26');

    expect(r.studentsCount).toBe(20);
    expect(r.outcomes).toMatchObject({ promoted: 18, retained: 2 });
    expect(r.attendance.rate).toBe(90);
    expect(r.courses).toEqual([
      expect.objectContaining({ subject: 'Matemáticas', group: 'SEGUNDO "A"', students: 20, average: 67, approved: 17, failed: 3 }),
    ]);
  });
});
