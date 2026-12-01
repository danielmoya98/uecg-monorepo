import { Test } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { DashboardService } from './dashboard.service';
import { PrismaService } from '../prisma/prisma.service';
import { InstitutionConfigService } from '../institutions/institution-config.service';

const YEAR = { id: 'y1', year: 2027, status: 'PLANNING' };

function prismaMock(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    academicYear: {
      findUnique: jest.fn(async () => YEAR),
      findFirst: jest.fn(async ({ where }: { where: { status: string } }) => (where.status === 'PLANNING' ? YEAR : null)),
    },
    enrollment: {
      groupBy: jest.fn(async ({ by }: { by: string[] }) =>
        by[0] === 'status'
          ? [
              { status: 'INSCRITO', _count: { _all: 30 } },
              { status: 'REVISION_SIE', _count: { _all: 4 } },
              { status: 'OBSERVADO', _count: { _all: 2 } },
              { status: 'TRASLADO', _count: { _all: 1 } },
            ]
          : [
              { classroomId: 'c1', _count: { _all: 35 } },
              { classroomId: 'c2', _count: { _all: 1 } },
            ],
      ),
      count: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
        'date' in where ? 5 : 'rudeRecord' in where ? 3 : 'student' in where ? 7 : 0,
      ),
      findMany: jest.fn(async () => [
        {
          id: 'e1',
          date: new Date('2027-02-01'),
          status: 'INSCRITO',
          enrollmentType: 'NUEVO',
          student: { names: 'Ana', lastNamePaterno: 'Rojas', lastNameMaterno: null },
          classroom: { level: 'PRIMARIA', grade: 'PRIMERO', section: 'A' },
        },
      ]),
    },
    dataUpdateRequest: {
      count: jest.fn(async () => 2),
      findFirst: jest.fn(async () => ({ createdAt: new Date('2027-01-20') })),
    },
    classroom: {
      findMany: jest.fn(async () => [
        { id: 'c2', level: 'PRIMARIA', grade: 'SEGUNDO', section: 'A', shift: 'MANANA', capacity: 35 },
        { id: 'c1', level: 'PRIMARIA', grade: 'PRIMERO', section: 'A', shift: 'MANANA', capacity: 35 },
      ]),
    },
    ...overrides,
  };
}

async function build(prisma: ReturnType<typeof prismaMock>) {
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

describe('DashboardService · panel de secretaría', () => {
  it('sin gestión indicada usa la activa o la última en planificación', async () => {
    const prisma = prismaMock();
    const stats = await (await build(prisma)).getSecretaryStats();
    expect(stats?.academicYear).toEqual(YEAR);
    expect(prisma.academicYear.findFirst).toHaveBeenCalledTimes(2);
  });

  it('resume inscripciones, pendientes y cupos', async () => {
    const stats = await (await build(prismaMock())).getSecretaryStats('y1');
    expect(stats?.enrollments).toEqual({ inscribed: 30, inReview: 4, observed: 2, withdrawn: 1, rejected: 0, newThisWeek: 5 });
    expect(stats?.pending).toMatchObject({ dataUpdates: 2, withoutRude: 3, withoutGuardian: 7, observed: 2 });
    expect(stats?.seats).toMatchObject({ capacity: 70, enrolled: 36, free: 34, fullClassrooms: 1 });
    // Los cursos más llenos primero.
    expect(stats?.seats.classrooms.map((c) => c.id)).toEqual(['c1', 'c2']);
    expect(stats?.recent[0].studentName).toBe('Rojas Ana');
  });

  it('sin ninguna gestión devuelve null', async () => {
    const prisma = prismaMock({
      academicYear: { findUnique: jest.fn(async () => null), findFirst: jest.fn(async () => null) },
    });
    expect(await (await build(prisma)).getSecretaryStats()).toBeNull();
  });
});
