import { BadRequestException } from '@nestjs/common';
import { TeacherSubstitutionsService } from '../teacher-substitutions.service';
import { TeacherSubstitutionsListener } from '../teacher-substitutions.listener';
import { weekDates, coveringOn } from '../substitution-coverage';
import { todayInBolivia } from '../../calendar-seasons/calendar-seasons.service';

const today = todayInBolivia();
const inDays = (n: number) => {
  const d = new Date(`${today}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

describe('TeacherSubstitutionsService', () => {
  const prisma = {
    teacherAssignment: { findUnique: jest.fn() },
    user: { findUnique: jest.fn() },
    teacherSubstitution: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  const events = { emit: jest.fn() };
  const service = new TeacherSubstitutionsService(prisma as any, events as any);
  const dto = (extra: Record<string, string> = {}) => ({
    teacherAssignmentId: 'ta-1',
    substituteTeacherId: 'u-sup',
    startDate: today,
    endDate: inDays(2),
    reason: 'Licencia médica',
    ...extra,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.teacherAssignment.findUnique.mockResolvedValue({ id: 'ta-1', teacherId: 'u-tit' });
    prisma.teacherSubstitution.findFirst.mockResolvedValue(null);
    prisma.teacherSubstitution.create.mockResolvedValue({ id: 'sub-1' });
    prisma.teacherSubstitution.updateMany.mockResolvedValue({ count: 0 });
  });

  it('crea la suplencia con un docente activo y avisa', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u-sup', status: 'ACTIVE', fullName: 'Rojas', role: { name: 'DOCENTE' } });

    await service.create(dto() as any, 'u-dir');

    expect(prisma.teacherSubstitution.create).toHaveBeenCalled();
    expect(events.emit).toHaveBeenCalledWith('teacher.substitution.created', { substitutionId: 'sub-1' });
  });

  it('rechaza como suplente a quien no es docente', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u-sup', status: 'ACTIVE', fullName: 'Papá Quispe', role: { name: 'PADRE' } });

    await expect(service.create(dto() as any, 'u-dir')).rejects.toThrow(/no es docente/);
    expect(prisma.teacherSubstitution.create).not.toHaveBeenCalled();
  });

  it('rechaza una suplencia que ya terminó', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u-sup', status: 'ACTIVE', fullName: 'Rojas', role: { name: 'DOCENTE' } });

    await expect(
      service.create(dto({ startDate: inDays(-5), endDate: inDays(-1) }) as any, 'u-dir'),
    ).rejects.toThrow(BadRequestException);
  });

  it('cancelar avisa a los docentes', async () => {
    prisma.teacherSubstitution.findUnique.mockResolvedValue({ id: 'sub-1', status: 'ACTIVE' });
    prisma.teacherSubstitution.update.mockResolvedValue({ id: 'sub-1' });

    await service.cancel('sub-1', 'u-dir');

    expect(events.emit).toHaveBeenCalledWith('teacher.substitution.cancelled', { substitutionId: 'sub-1' });
  });

  it('las suplencias vencidas pasan a COMPLETED', async () => {
    prisma.teacherSubstitution.updateMany.mockResolvedValue({ count: 3 });

    await expect(service.completeExpired()).resolves.toBe(3);
    expect(prisma.teacherSubstitution.updateMany).toHaveBeenCalledWith({
      where: { status: 'ACTIVE', endDate: { lt: new Date(`${today}T00:00:00.000Z`) } },
      data: { status: 'COMPLETED' },
    });
  });

  it('"mis suplencias" lista las que cubre y las que le cubren', async () => {
    prisma.teacherSubstitution.findMany.mockResolvedValue([]);

    await service.findMine('u-doc');

    expect(prisma.teacherSubstitution.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { OR: [{ originalTeacherId: 'u-doc' }, { substituteTeacherId: 'u-doc' }] },
      }),
    );
  });
});

describe('TeacherSubstitutionsListener', () => {
  const prisma = { teacherSubstitution: { findUnique: jest.fn() } };
  const notifications = { createNotification: jest.fn().mockResolvedValue({}) };
  const listener = new TeacherSubstitutionsListener(prisma as any, notifications as any);
  const row = {
    id: 'sub-1',
    status: 'ACTIVE',
    startDate: new Date('2026-06-01T00:00:00.000Z'),
    endDate: new Date('2026-06-03T00:00:00.000Z'),
    teacherAssignment: { subject: { name: 'Física' }, classroom: { grade: 'TERCERO', section: 'A', level: 'SECUNDARIA' } },
    originalTeacher: { id: 'u-tit', fullName: 'Ana Titular', status: 'ACTIVE' },
    substituteTeacher: { id: 'u-sup', fullName: 'Luis Suplente', status: 'ACTIVE' },
  };

  beforeEach(() => jest.clearAllMocks());

  it('al crear avisa al suplente y al titular con curso y fechas', async () => {
    prisma.teacherSubstitution.findUnique.mockResolvedValue(row);

    await listener.onCreated({ substitutionId: 'sub-1' });

    const [toSub, toTit] = notifications.createNotification.mock.calls;
    expect(toSub[0]).toBe('u-sup');
    expect(toSub[1]).toEqual(
      expect.objectContaining({
        title: 'Suplencia: Física · 3ro "A" Sec.',
        message: 'Cubres a Ana Titular del 1/6 al 3/6. La clase aparece en tu horario y en Asistencia.',
      }),
    );
    expect(toTit[0]).toBe('u-tit');
    expect(toTit[1].title).toBe('Te cubren en Física · 3ro "A" Sec.');
  });

  it('no avisa a usuarios inactivos', async () => {
    prisma.teacherSubstitution.findUnique.mockResolvedValue({
      ...row,
      originalTeacher: { ...row.originalTeacher, status: 'INACTIVE' },
    });

    await listener.onCancelled({ substitutionId: 'sub-1' });

    expect(notifications.createNotification.mock.calls.map((c) => c[0])).toEqual(['u-sup']);
  });
});

describe('substitution-coverage', () => {
  it('la semana va de lunes a domingo', () => {
    const w = weekDates('2026-11-26'); // jueves
    expect(w.get(1)!.toISOString().slice(0, 10)).toBe('2026-11-23');
    expect(w.get(7)!.toISOString().slice(0, 10)).toBe('2026-11-29');
  });

  it('una suplencia cubre solo su materia y su rango', () => {
    const subs = [
      { teacherAssignmentId: 'a', startDate: new Date('2026-11-24T00:00:00Z'), endDate: new Date('2026-11-25T00:00:00Z') },
    ];
    expect(coveringOn(subs, 'a', new Date('2026-11-25T00:00:00Z'))).toBeDefined();
    expect(coveringOn(subs, 'a', new Date('2026-11-26T00:00:00Z'))).toBeUndefined();
    expect(coveringOn(subs, 'b', new Date('2026-11-25T00:00:00Z'))).toBeUndefined();
  });
});
