import { BadRequestException, ConflictException } from '@nestjs/common';
import {
  CalendarSeasonsService,
  DaySeasons,
  earliestJustifiableDate,
  todayInBolivia,
} from '../calendar-seasons.service';

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const PERIODS = [
  { id: 'p1', name: '1er Periodo', order: 1, shift: 'MANANA', isBreak: false, startTime: '08:00', endTime: '08:40' },
  { id: 'r1', name: '1er Recreo', order: 2, shift: 'MANANA', isBreak: true, startTime: '08:40', endTime: '08:55' },
  { id: 'p2', name: '2do Periodo', order: 3, shift: 'MANANA', isBreak: false, startTime: '08:55', endTime: '09:35' },
];

const WINTER_PERIODS = [
  { classPeriodId: 'p1', startTime: '09:00', endTime: '09:30' },
  { classPeriodId: 'r1', startTime: '09:30', endTime: '09:40' },
  { classPeriodId: 'p2', startTime: '09:40', endTime: '10:10' },
];

describe('CalendarSeasonsService', () => {
  let prisma: any;
  let notices: any;
  let service: CalendarSeasonsService;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-06-15T15:00:00.000Z')); // lunes 15/06, 11:00 en Bolivia
    prisma = {
      academicYear: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'year-1',
          year: 2026,
          startDate: d('2026-02-02'),
          endDate: d('2026-12-11'),
        }),
      },
      classPeriod: { findMany: jest.fn().mockResolvedValue(PERIODS) },
      calendarSeason: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      calendarSeasonChange: { create: jest.fn() },
      calendarSeasonPeriod: { deleteMany: jest.fn() },
      holiday: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn((arg: any) => (typeof arg === 'function' ? arg(prisma) : Promise.all(arg))),
    };
    notices = { send: jest.fn() };
    service = new CalendarSeasonsService(prisma, notices);
  });

  afterEach(() => jest.useRealTimers());

  it('calcula la fecha de hoy en Bolivia (UTC-4)', () => {
    expect(todayInBolivia(new Date('2026-06-16T02:30:00.000Z'))).toBe('2026-06-15');
  });

  describe('DaySeasons', () => {
    const winter = {
      id: 'w',
      type: 'WINTER_SCHEDULE',
      name: 'Invierno',
      startDate: d('2026-06-22'),
      endDate: null,
      shift: 'MANANA',
      periods: WINTER_PERIODS,
    };
    const tardeSuspension = {
      id: 's',
      type: 'CLASS_SUSPENSION',
      name: 'Suspensión tarde',
      startDate: d('2026-06-22'),
      endDate: d('2026-06-22'),
      shift: 'TARDE',
      periods: [],
    };

    it('aplica las horas de invierno solo al turno de la temporada', () => {
      const day = new DaySeasons('2026-06-22', [winter as any]);
      expect(day.time(PERIODS[0] as any)).toEqual({ startTime: '09:00', endTime: '09:30', seasonal: true });
      expect(day.time({ ...PERIODS[0], shift: 'TARDE' } as any).seasonal).toBe(false);
      expect(day.winter('MANANA' as any)?.endDate).toBeNull();
    });

    it('una suspensión de un turno no cierra el día de los demás', () => {
      const day = new DaySeasons('2026-06-22', [tardeSuspension as any]);
      expect(day.closure('TARDE' as any)?.name).toBe('Suspensión tarde');
      expect(day.closure('MANANA' as any)).toBeNull();
      expect(day.closure()).toBeNull();
    });
  });

  describe('create', () => {
    const base = {
      academicYearId: 'year-1',
      type: 'WINTER_SCHEDULE' as any,
      name: 'Horario de invierno',
      startDate: '2026-06-22',
      shift: 'MANANA' as any,
    };

    it('exige horas para todos los periodos del turno', async () => {
      await expect(
        service.create({ ...base, periods: WINTER_PERIODS.slice(0, 2) }, 'u1'),
      ).rejects.toThrow(/Faltan horas para: 2do Periodo/);
    });

    it('rechaza periodos que se cruzan', async () => {
      const bad = [...WINTER_PERIODS];
      bad[2] = { classPeriodId: 'p2', startTime: '09:35', endTime: '10:10' };
      await expect(service.create({ ...base, periods: bad }, 'u1')).rejects.toThrow(
        /2do Periodo empieza antes de que termine 1er Recreo/,
      );
    });

    it('rechaza fechas fuera de la gestión', async () => {
      await expect(
        service.create({ ...base, startDate: '2026-12-20', periods: WINTER_PERIODS }, 'u1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('rechaza cruces con otra temporada del mismo tipo y turno', async () => {
      prisma.calendarSeason.findFirst.mockResolvedValue({
        name: 'Invierno anterior',
        startDate: d('2026-06-01'),
        endDate: null,
      });
      await expect(service.create({ ...base, periods: WINTER_PERIODS }, 'u1')).rejects.toThrow(
        ConflictException,
      );
    });

    it('pide motivo si la temporada empieza en días ya pasados', async () => {
      await expect(
        service.create({ ...base, startDate: '2026-06-01', periods: WINTER_PERIODS }, 'u1'),
      ).rejects.toThrow(/indica el motivo/);
    });

    it('crea la temporada con sus horas y deja historial', async () => {
      prisma.calendarSeason.create.mockImplementation(async ({ data }: any) => ({
        id: 'new',
        ...data,
        endDate: data.endDate,
        notes: null,
        periods: data.periods.create,
      }));

      await service.create({ ...base, periods: WINTER_PERIODS }, 'u1');

      expect(prisma.calendarSeason.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            shift: 'MANANA',
            endDate: null,
            createdById: 'u1',
            periods: { create: WINTER_PERIODS },
          }),
        }),
      );
      expect(prisma.calendarSeasonChange.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'CREATED', userId: 'u1', seasonId: 'new' }),
        }),
      );
    });

    it('el descanso pedagógico no lleva turno ni horas', async () => {
      await expect(
        service.create(
          { ...base, type: 'PEDAGOGICAL_BREAK' as any, endDate: '2026-07-03', periods: WINTER_PERIODS },
          'u1',
        ),
      ).rejects.toThrow(/Solo el horario de invierno lleva horas/);
    });
  });

  describe('update', () => {
    const existing = {
      id: 'w',
      academicYearId: 'year-1',
      type: 'WINTER_SCHEDULE',
      name: 'Invierno',
      startDate: d('2026-06-01'),
      endDate: null,
      shift: 'MANANA',
      notes: null,
      periods: WINTER_PERIODS,
    };

    it('cerrar una temporada en curso desde hoy no pide motivo', async () => {
      prisma.calendarSeason.findUnique.mockResolvedValue(existing);
      prisma.calendarSeason.update.mockResolvedValue({ ...existing, endDate: d('2026-06-20') });

      await service.update('w', { endDate: '2026-06-20' }, 'u1');

      expect(prisma.calendarSeasonChange.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ action: 'UPDATED' }) }),
      );
    });

    it('cambiar las horas de días ya aplicados pide motivo', async () => {
      prisma.calendarSeason.findUnique.mockResolvedValue(existing);
      const changed = WINTER_PERIODS.map((p) => ({ ...p }));
      changed[0].startTime = '08:50';
      await expect(service.update('w', { periods: changed }, 'u1')).rejects.toThrow(
        /indica el motivo/,
      );
    });
  });

  describe('summary', () => {
    it('cuenta días lectivos sin feriados ni descanso pedagógico', async () => {
      prisma.academicYear.findUnique.mockResolvedValue({
        id: 'year-1',
        year: 2026,
        startDate: d('2026-06-01'),
        endDate: d('2026-06-30'),
        trimesters: [
          { id: 't1', name: 'Primer Trimestre', startDate: d('2026-06-01'), endDate: d('2026-06-12') },
          { id: 't2', name: 'Segundo Trimestre', startDate: d('2026-06-15'), endDate: d('2026-06-19') },
        ],
      });
      prisma.holiday.findMany.mockResolvedValue([{ date: d('2026-06-04'), name: 'Corpus Christi' }]);
      prisma.calendarSeason.findMany.mockResolvedValue([
        {
          id: 'b',
          type: 'PEDAGOGICAL_BREAK',
          name: 'Descanso',
          startDate: d('2026-06-08'),
          endDate: d('2026-06-09'),
          shift: null,
        },
      ]);

      const r = await service.summary('year-1');

      expect(r.planned).toBe(12); // 15 días hábiles - 1 feriado - 2 de descanso
      expect(r.worked).toBe(8); // hasta hoy lunes 15/06 inclusive
      expect(r.remaining).toBe(4);
      expect(r.holidayDays).toBe(1);
      expect(r.seasons[0].schoolDaysLost).toBe(2);
      expect(r.trimesters.map((t) => t.planned)).toEqual([7, 5]);
      expect(r.target).toBe(200);
    });
  });

  describe('aviso a los padres', () => {
    it('arma el texto del horario de invierno con ingreso y salida', async () => {
      prisma.calendarSeason.findUnique.mockResolvedValue({
        id: 'w',
        type: 'WINTER_SCHEDULE',
        name: 'Invierno',
        startDate: d('2026-06-22'),
        endDate: null,
        shift: 'MANANA',
        periods: WINTER_PERIODS.map((p, i) => ({ ...p, classPeriod: { order: i + 1 } })),
      });
      const draft = await service.noticeDraft('w');
      expect(draft.title).toBe('Horario de invierno');
      expect(draft.message).toContain('hasta nuevo aviso');
      expect(draft.message).toContain('ingreso a las 09:00 y salida a las 10:10');
    });

    it('solo envía cuando Dirección lo pide y lo deja en el historial', async () => {
      prisma.calendarSeason.findUnique.mockResolvedValue({ id: 'w', academicYearId: 'year-1' });
      notices.send.mockResolvedValue({ id: 'nb1', recipientsCount: 120, pushSent: 80 });

      await service.notify('w', { title: 'Horario de invierno', message: 'Texto editado' }, 'u1');

      expect(notices.send).toHaveBeenCalledWith(
        { title: 'Horario de invierno', message: 'Texto editado', roles: ['PADRE'] },
        'u1',
      );
      expect(prisma.calendarSeasonChange.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'NOTIFIED',
            after: expect.objectContaining({ recipients: 120, noticeBroadcastId: 'nb1' }),
          }),
        }),
      );
    });
  });
});

describe('earliestJustifiableDate (plazo de 5 días hábiles)', () => {
  const weekdays = (iso: string) => {
    const day = new Date(`${iso}T00:00:00.000Z`).getUTCDay();
    return day >= 1 && day <= 5;
  };

  it('una falta del lunes vence el lunes siguiente', () => {
    // Lunes 8 de junio de 2026 → aún vale la falta del lunes 1.
    expect(earliestJustifiableDate('2026-06-08', weekdays)).toBe('2026-06-01');
    // Martes 9 → la del lunes 1 ya venció; la más antigua es la del martes 2.
    expect(earliestJustifiableDate('2026-06-09', weekdays)).toBe('2026-06-02');
  });

  it('en fin de semana ya cerró el plazo que vencía el viernes', () => {
    // La falta del viernes 5 vencía el viernes 12; la del lunes 8 vence el lunes 15.
    expect(earliestJustifiableDate('2026-06-12', weekdays)).toBe('2026-06-05');
    expect(earliestJustifiableDate('2026-06-13', weekdays)).toBe('2026-06-08');
    expect(earliestJustifiableDate('2026-06-14', weekdays)).toBe('2026-06-08');
  });

  it('feriados y días de descanso no cuentan como hábiles', () => {
    const holidays = new Set(['2026-06-04', '2026-06-05']);
    const working = (iso: string) => weekdays(iso) && !holidays.has(iso);
    // Lunes 8: hábiles hacia atrás 8, 3, 2, 1, 29-may, 28-may.
    expect(earliestJustifiableDate('2026-06-08', working)).toBe('2026-05-28');
  });
});
