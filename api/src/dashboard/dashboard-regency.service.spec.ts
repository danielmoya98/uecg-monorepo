import { Test } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { DashboardService } from './dashboard.service';
import { PrismaService } from '../prisma/prisma.service';
import { InstitutionConfigService } from '../institutions/institution-config.service';

const room = { level: 'PRIMARIA', grade: 'SEGUNDO', section: 'A' };
const student = (id: string, names: string) => ({ id, names, lastNamePaterno: 'Rojas', lastNameMaterno: null });

function prismaMock(active = true) {
  return {
    academicYear: { findFirst: jest.fn(async () => (active ? { id: 'y1', year: 2028 } : null)) },
    attendanceRecord: {
      // Hoy: e1 se fuga (presente y luego ausente), e2 llega tarde, e3 falta todo el día.
      findMany: jest.fn(async () => [
        { enrollmentId: 'e1', status: 'PRESENT', classPeriod: { order: 1 } },
        { enrollmentId: 'e1', status: 'ABSENT', classPeriod: { order: 2 } },
        { enrollmentId: 'e2', status: 'LATE', classPeriod: { order: 1 } },
        { enrollmentId: 'e3', status: 'ABSENT', classPeriod: { order: 1 } },
      ]),
      // Últimos 30 días por estudiante y estado.
      groupBy: jest.fn(async () => [
        { enrollmentId: 'e2', status: 'LATE', _count: { _all: 4 } },
        { enrollmentId: 'e3', status: 'ABSENT', _count: { _all: 3 } },
        { enrollmentId: 'e3', status: 'LATE', _count: { _all: 1 } },
        { enrollmentId: 'otro-anio', status: 'ABSENT', _count: { _all: 9 } },
      ]),
    },
    studentDeparture: { count: jest.fn(async () => 2) },
    parentCitation: {
      findMany: jest.fn(async () => [
        {
          id: 'c1',
          citationNumber: 'CIT-1',
          title: 'Fuga',
          reason: 'DISCIPLINARY',
          status: 'NOTIFIED',
          scheduledDate: new Date('2026-12-05T14:00:00Z'),
          student: student('s1', 'Ana'),
        },
      ]),
      count: jest.fn(async ({ where }: { where: { scheduledDate?: unknown } }) => (where.scheduledDate ? 1 : 3)),
    },
    attendanceJustification: { count: jest.fn(async () => 4) },
    disciplinaryRecord: {
      groupBy: jest.fn(async ({ by }: { by: string[] }) =>
        by[0] === 'faultType'
          ? [
              { faultType: 'LEVE', _count: { _all: 5 } },
              { faultType: 'MUY_GRAVE', _count: { _all: 1 } },
            ]
          : [{ studentId: 's3', _count: { _all: 2 } }],
      ),
      count: jest.fn(async () => 1),
      findMany: jest.fn(async () => [
        { id: 'd1', faultType: 'MUY_GRAVE', title: 'Pelea', incidentDate: new Date('2026-11-30'), student: student('s3', 'Luis') },
      ]),
    },
    enrollment: {
      findMany: jest.fn(async () => [
        { id: 'e1', studentId: 's1', classroom: room, student: student('s1', 'Ana') },
        { id: 'e2', studentId: 's2', classroom: room, student: student('s2', 'Bea') },
        { id: 'e3', studentId: 's3', classroom: room, student: student('s3', 'Luis') },
      ]),
    },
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

describe('DashboardService · panel de regencia', () => {
  it('sin gestión activa no hay panel', async () => {
    expect(await (await build(prismaMock(false))).getRegencyStats()).toBeNull();
  });

  it('cuenta la asistencia de hoy por estudiante y nombra las fugas', async () => {
    const s = await (await build(prismaMock())).getRegencyStats();
    expect(s?.today.attendance).toMatchObject({ present: 0, late: 1, absent: 1, escapes: 1, total: 3, rate: 33 });
    expect(s?.today.departures).toBe(2);
    expect(s?.today.escapes).toEqual([{ id: 's1', name: 'Rojas Ana', classroom: room }]);
  });

  it('resume pendientes, citaciones y faltas de la gestión', async () => {
    const s = await (await build(prismaMock())).getRegencyStats();
    expect(s?.pending).toEqual({ overdueCitations: 1, openCitations: 3, justifications: 4, activeSanctions: 1 });
    expect(s?.citations[0]).toMatchObject({ number: 'CIT-1', status: 'NOTIFIED', student: { name: 'Rojas Ana', classroom: room } });
    expect(s?.discipline).toMatchObject({ leve: 5, grave: 0, muyGrave: 1, repeatOffenders: 1 });
    expect(s?.discipline.recent[0]).toMatchObject({ faultType: 'MUY_GRAVE', student: { name: 'Rojas Luis' } });
  });

  it('ordena a los estudiantes a seguir (las faltas pesan más que los atrasos)', async () => {
    const s = await (await build(prismaMock())).getRegencyStats();
    // Luis: 3 faltas + 1 atraso = 7 · Bea: 4 atrasos = 4. Lo de otra gestión no aparece.
    expect(s?.watchlist.map((w) => [w.name, w.absentPeriods, w.latePeriods])).toEqual([
      ['Rojas Luis', 3, 1],
      ['Rojas Bea', 0, 4],
    ]);
  });
});
