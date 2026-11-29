import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NoticeBroadcastsService } from '../system-notifications/notice-broadcasts.service';
import {
  CalendarSeasonAction,
  CalendarSeasonType,
  Prisma,
  Shift,
} from '../../prisma/generated/client';
import {
  CreateCalendarSeasonDto,
  NotifyCalendarSeasonDto,
  SeasonPeriodDto,
  UpdateCalendarSeasonDto,
} from './dto/calendar-season.dto';

/**
 * Plazo para justificar una inasistencia: los primeros 5 días hábiles
 * posteriores a la falta (Reglamento de Evaluación, art. 26.III).
 */
export const JUSTIFICATION_WORKING_DAYS = 5;

/**
 * Fecha de falta más antigua que aún se puede justificar `today`.
 * Una falta del día D vence al cerrar su 5.º día hábil posterior. Se cuentan
 * hacia atrás los días hábiles hasta hoy (inclusive): si hoy es hábil, el que
 * hace `limit + 1` es la falta más antigua en plazo; si hoy no lo es (fin de
 * semana, feriado), el 5.º día hábil de esa falta ya cerró y basta `limit`.
 */
export function earliestJustifiableDate(
  today: string,
  isWorkingDay: (iso: string) => boolean,
  limit = JUSTIFICATION_WORKING_DAYS,
): string {
  const target = isWorkingDay(today) ? limit + 1 : limit;
  let counted = 0;
  let iso = today;
  for (let guard = 0; guard < 400; guard++) {
    if (isWorkingDay(iso)) {
      counted++;
      if (counted === target) return iso;
    }
    iso = addDays(iso, -1);
  }
  return iso;
}

/** Días lectivos que exige la RM 0001/2026 (art. 4). */
export const OFFICIAL_SCHOOL_DAYS = 200;

/** Temporadas en las que NO hay clases (no se toma asistencia ni cuentan como día lectivo). */
export const CLOSURE_TYPES: CalendarSeasonType[] = [
  CalendarSeasonType.PEDAGOGICAL_BREAK,
  CalendarSeasonType.CLASS_SUSPENSION,
];

export const SEASON_TYPE_LABEL: Record<CalendarSeasonType, string> = {
  PEDAGOGICAL_BREAK: 'Descanso pedagógico',
  WINTER_SCHEDULE: 'Horario de invierno',
  CLASS_SUSPENSION: 'Suspensión de clases',
};

const SHIFT_LABEL: Record<Shift, string> = {
  MANANA: 'turno mañana',
  TARDE: 'turno tarde',
  NOCHE: 'turno noche',
};

const CACHE_TTL_MS = 60_000;
const DAY_MS = 86_400_000;

export type SeasonWithPeriods = Prisma.CalendarSeasonGetPayload<{ include: { periods: true } }>;
export type TimetableVariant = 'auto' | 'normal' | 'winter';
export const TIMETABLE_VARIANTS: TimetableVariant[] = ['auto', 'normal', 'winter'];

export interface SeasonRef {
  id: string;
  type: CalendarSeasonType;
  name: string;
  startDate: string;
  endDate: string | null;
  shift: Shift | null;
}

interface PeriodLike {
  id: string;
  shift: Shift;
  startTime: string;
  endTime: string;
}

/** Fecha de calendario → "YYYY-MM-DD" (las fechas @db.Date llegan a medianoche UTC). */
export const toIso = (d: Date) => d.toISOString().slice(0, 10);
/** "YYYY-MM-DD" → medianoche UTC de ese día. */
export const fromIso = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00.000Z`);
const addDays = (iso: string, n: number) => toIso(new Date(fromIso(iso).getTime() + n * DAY_MS));
const isWeekday = (iso: string) => {
  const d = fromIso(iso).getUTCDay();
  return d >= 1 && d <= 5;
};
const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Fecha de hoy en Bolivia, "YYYY-MM-DD". */
export function todayInBolivia(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/La_Paz',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function ref(s: SeasonWithPeriods | Prisma.CalendarSeasonGetPayload<object>): SeasonRef {
  return {
    id: s.id,
    type: s.type,
    name: s.name,
    startDate: toIso(s.startDate),
    endDate: s.endDate ? toIso(s.endDate) : null,
    shift: s.shift,
  };
}

/**
 * Temporadas vigentes en un día concreto. Resuelve si hay clases y a qué hora
 * empieza/termina cada periodo, sin tocar `class_periods`.
 */
export class DaySeasons {
  constructor(
    readonly date: string,
    private readonly seasons: SeasonWithPeriods[],
  ) {}

  /** Descanso pedagógico o suspensión que deja sin clases a ese turno. */
  closure(shift?: Shift | null): SeasonRef | null {
    const s = this.seasons.find(
      (x) => CLOSURE_TYPES.includes(x.type) && (!x.shift || (!!shift && x.shift === shift)),
    );
    return s ? ref(s) : null;
  }

  winter(shift: Shift): SeasonRef | null {
    const s = this.findWinter(shift);
    return s ? ref(s) : null;
  }

  /** Hora efectiva del periodo ese día (la de la temporada de invierno si la hay). */
  time(period: PeriodLike): { startTime: string; endTime: string; seasonal: boolean } {
    const override = this.findWinter(period.shift)?.periods.find(
      (p) => p.classPeriodId === period.id,
    );
    return override
      ? { startTime: override.startTime, endTime: override.endTime, seasonal: true }
      : { startTime: period.startTime, endTime: period.endTime, seasonal: false };
  }

  all(): SeasonRef[] {
    return this.seasons.map(ref);
  }

  private findWinter(shift: Shift) {
    return this.seasons.find(
      (x) => x.type === CalendarSeasonType.WINTER_SCHEDULE && x.shift === shift,
    );
  }
}

@Injectable()
export class CalendarSeasonsService {
  private readonly logger = new Logger(CalendarSeasonsService.name);
  private readonly cache = new Map<string, { at: number; value: DaySeasons }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly notices: NoticeBroadcastsService,
  ) {}

  // ───────────────────────── Resolución por día ─────────────────────────

  /** Temporadas vigentes en `date` ("YYYY-MM-DD" o Date ya normalizada a medianoche UTC). */
  async forDay(date: string | Date): Promise<DaySeasons> {
    const iso = typeof date === 'string' ? date.slice(0, 10) : toIso(date);
    const hit = this.cache.get(iso);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;

    const day = fromIso(iso);
    const seasons = await this.prisma.calendarSeason.findMany({
      where: {
        startDate: { lte: day },
        OR: [{ endDate: null }, { endDate: { gte: day } }],
      },
      include: { periods: true },
      orderBy: { startDate: 'asc' },
    });
    const value = new DaySeasons(iso, seasons);
    if (this.cache.size > 400) this.cache.clear();
    this.cache.set(iso, { at: Date.now(), value });
    return value;
  }

  /** Horario efectivo de un turno en una fecha (para PDF, app móvil y panel). */
  async effectivePeriods(shift: Shift, date?: string) {
    const iso = date?.slice(0, 10) || todayInBolivia();
    const [day, periods] = await Promise.all([
      this.forDay(iso),
      this.prisma.classPeriod.findMany({
        where: { shift, isActive: true },
        orderBy: { order: 'asc' },
      }),
    ]);
    return {
      date: iso,
      shift,
      closure: day.closure(shift),
      winter: day.winter(shift),
      periods: periods.map((p) => {
        const t = day.time(p);
        return {
          id: p.id,
          name: p.name,
          order: p.order,
          isBreak: p.isBreak,
          startTime: t.startTime,
          endTime: t.endTime,
          normalStartTime: p.startTime,
          normalEndTime: p.endTime,
        };
      }),
    };
  }

  /**
   * Temporada de invierno a imprimir en el PDF de horarios.
   * - `normal`: ninguna (horario regular).
   * - `auto`: la vigente hoy para ese turno, si la hay.
   * - `winter`: la vigente, si no la próxima, si no la última de la gestión.
   */
  async timetableSeason(
    academicYearId: string,
    shift: Shift,
    variant: TimetableVariant = 'auto',
  ): Promise<SeasonWithPeriods | null> {
    if (variant === 'normal') return null;
    const today = fromIso(todayInBolivia());
    const where = { academicYearId, shift, type: CalendarSeasonType.WINTER_SCHEDULE };
    const active = await this.prisma.calendarSeason.findFirst({
      where: { ...where, startDate: { lte: today }, OR: [{ endDate: null }, { endDate: { gte: today } }] },
      include: { periods: true },
    });
    if (active || variant === 'auto') return active;
    return (
      (await this.prisma.calendarSeason.findFirst({
        where: { ...where, startDate: { gt: today } },
        include: { periods: true },
        orderBy: { startDate: 'asc' },
      })) ??
      (await this.prisma.calendarSeason.findFirst({
        where,
        include: { periods: true },
        orderBy: { startDate: 'desc' },
      }))
    );
  }

  /** Copia los periodos con las horas de la temporada (si la hay). */
  static withSeasonTimes<T extends { id: string; startTime: string; endTime: string }>(
    periods: T[],
    season: SeasonWithPeriods | null,
  ): T[] {
    if (!season) return periods;
    return periods.map((p) => {
      const o = season.periods.find((x) => x.classPeriodId === p.id);
      return o ? { ...p, startTime: o.startTime, endTime: o.endTime } : p;
    });
  }

  /** Lo que rige hoy y lo que empieza pronto (banner de la web y la app). */
  async current() {
    const today = todayInBolivia();
    const [day, upcoming] = await Promise.all([
      this.forDay(today),
      this.prisma.calendarSeason.findMany({
        where: {
          startDate: { gt: fromIso(today), lte: fromIso(addDays(today, 14)) },
        },
        orderBy: { startDate: 'asc' },
      }),
    ]);
    return { date: today, active: day.all(), upcoming: upcoming.map(ref) };
  }

  /**
   * Ventana de justificación vigente: días hábiles = lunes a viernes, sin
   * feriados ni descansos/suspensiones (globales o del turno indicado).
   */
  async justificationWindow(shift?: Shift | null, today = todayInBolivia()) {
    const from = fromIso(addDays(today, -120));
    const to = fromIso(today);
    const [holidays, closures] = await Promise.all([
      this.prisma.holiday.findMany({
        where: { date: { gte: from, lte: to } },
        select: { date: true },
      }),
      this.prisma.calendarSeason.findMany({
        where: {
          type: { in: CLOSURE_TYPES },
          startDate: { lte: to },
          OR: [{ endDate: null }, { endDate: { gte: from } }],
        },
        select: { startDate: true, endDate: true, shift: true },
      }),
    ]);
    const holidaySet = new Set(holidays.map((h) => toIso(h.date)));
    const applicable = closures.filter((c) => !c.shift || (!!shift && c.shift === shift));
    const isWorkingDay = (iso: string) =>
      isWeekday(iso) &&
      !holidaySet.has(iso) &&
      !applicable.some(
        (c) => toIso(c.startDate) <= iso && iso <= (c.endDate ? toIso(c.endDate) : today),
      );

    return {
      today,
      workingDays: JUSTIFICATION_WORKING_DAYS,
      earliestDate: earliestJustifiableDate(today, isWorkingDay),
    };
  }

  // ───────────────────────────── Consultas ─────────────────────────────

  async list(academicYearId: string) {
    const seasons = await this.prisma.calendarSeason.findMany({
      where: { academicYearId },
      include: {
        periods: { include: { classPeriod: { select: { name: true, order: true, isBreak: true } } } },
        createdBy: { select: { id: true, fullName: true } },
        updatedBy: { select: { id: true, fullName: true } },
      },
      orderBy: [{ startDate: 'asc' }, { type: 'asc' }],
    });
    const today = todayInBolivia();
    return seasons.map((s) => ({
      ...s,
      startDate: toIso(s.startDate),
      endDate: s.endDate ? toIso(s.endDate) : null,
      periods: [...s.periods].sort((a, b) => a.classPeriod.order - b.classPeriod.order),
      isActive:
        toIso(s.startDate) <= today && (!s.endDate || toIso(s.endDate) >= today),
    }));
  }

  async history(academicYearId: string) {
    return this.prisma.calendarSeasonChange.findMany({
      where: { academicYearId },
      include: { user: { select: { id: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  /**
   * Horas sugeridas para un horario de invierno: las del último horario de
   * invierno del turno (de cualquier gestión) o, si no hay, las normales.
   */
  async defaults(shift: Shift) {
    const [periods, last] = await Promise.all([
      this.prisma.classPeriod.findMany({ where: { shift, isActive: true }, orderBy: { order: 'asc' } }),
      this.prisma.calendarSeason.findFirst({
        where: { type: CalendarSeasonType.WINTER_SCHEDULE, shift },
        include: { periods: true },
        orderBy: { startDate: 'desc' },
      }),
    ]);
    return {
      source: last ? { id: last.id, name: last.name } : null,
      periods: periods.map((p) => {
        const prev = last?.periods.find((x) => x.classPeriodId === p.id);
        return {
          classPeriodId: p.id,
          name: p.name,
          order: p.order,
          isBreak: p.isBreak,
          normalStartTime: p.startTime,
          normalEndTime: p.endTime,
          startTime: prev?.startTime ?? p.startTime,
          endTime: prev?.endTime ?? p.endTime,
        };
      }),
    };
  }

  /**
   * Contador de días lectivos de la gestión frente a los 200 oficiales: días hábiles
   * dentro de los trimestres, sin feriados, descansos pedagógicos ni suspensiones
   * generales.
   */
  async summary(academicYearId: string) {
    const year = await this.prisma.academicYear.findUnique({
      where: { id: academicYearId },
      include: { trimesters: { orderBy: { startDate: 'asc' } } },
    });
    if (!year) throw new NotFoundException('Gestión no encontrada.');

    const rangeStart = year.trimesters[0]?.startDate ?? year.startDate;
    const rangeEnd = year.trimesters.at(-1)?.endDate ?? year.endDate;
    const horizon = addDays(toIso(rangeEnd), 120);

    const [holidays, seasons] = await Promise.all([
      this.prisma.holiday.findMany({
        where: {
          date: { gte: rangeStart, lte: fromIso(horizon) },
          OR: [{ academicYearId }, { academicYearId: null }],
        },
      }),
      this.prisma.calendarSeason.findMany({
        where: { academicYearId, type: { in: CLOSURE_TYPES }, shift: null },
        orderBy: { startDate: 'asc' },
      }),
    ]);

    const today = todayInBolivia();
    const holidayByDay = new Map(holidays.map((h) => [toIso(h.date), h.name]));
    // Una suspensión "hasta nuevo aviso" se cuenta hasta hoy.
    const closureOn = (iso: string) =>
      seasons.find((s) => {
        const end = s.endDate ? toIso(s.endDate) : today;
        return toIso(s.startDate) <= iso && iso <= end;
      });

    const trimesters = year.trimesters.map((t) => ({
      id: t.id,
      name: t.name,
      startDate: toIso(t.startDate),
      endDate: toIso(t.endDate),
      planned: 0,
      worked: 0,
    }));
    const inTrimester = (iso: string) =>
      trimesters.length === 0
        ? iso >= toIso(year.startDate) && iso <= toIso(year.endDate)
        : trimesters.find((t) => t.startDate <= iso && iso <= t.endDate);

    let planned = 0;
    let worked = 0;
    let holidayDays = 0;
    const seasonDays = new Map<string, number>();
    let reachesTargetOn: string | null = null;
    let counted = 0;

    for (let iso = toIso(rangeStart); iso <= horizon; iso = addDays(iso, 1)) {
      const insideYear = iso <= toIso(rangeEnd);
      const trimester = insideYear ? inTrimester(iso) : null;
      if (insideYear && !trimester) continue;
      if (!isWeekday(iso)) continue;
      if (holidayByDay.has(iso)) {
        if (insideYear) holidayDays++;
        continue;
      }
      const closure = closureOn(iso);
      if (closure) {
        if (insideYear) seasonDays.set(closure.id, (seasonDays.get(closure.id) ?? 0) + 1);
        continue;
      }
      counted++;
      if (counted === OFFICIAL_SCHOOL_DAYS) reachesTargetOn = iso;
      if (!insideYear) {
        if (reachesTargetOn) break;
        continue;
      }
      planned++;
      if (iso <= today) worked++;
      if (typeof trimester === 'object' && trimester) {
        trimester.planned++;
        if (iso <= today) trimester.worked++;
      }
    }

    return {
      target: OFFICIAL_SCHOOL_DAYS,
      planned,
      worked,
      remaining: Math.max(planned - worked, 0),
      difference: planned - OFFICIAL_SCHOOL_DAYS,
      reachesTargetOn,
      plannedEndDate: toIso(rangeEnd),
      holidayDays,
      seasons: seasons.map((s) => ({ ...ref(s), schoolDaysLost: seasonDays.get(s.id) ?? 0 })),
      trimesters: trimesters.map(({ id, name, startDate, endDate, planned: p, worked: w }) => ({
        id,
        name,
        startDate,
        endDate,
        planned: p,
        worked: w,
      })),
    };
  }

  // ───────────────────────────── Escritura ─────────────────────────────

  async create(dto: CreateCalendarSeasonDto, userId: string) {
    const input = {
      academicYearId: dto.academicYearId,
      type: dto.type,
      name: dto.name.trim(),
      startDate: dto.startDate.slice(0, 10),
      endDate: dto.endDate ? dto.endDate.slice(0, 10) : null,
      shift: dto.shift ?? null,
      notes: dto.notes?.trim() || null,
      periods: dto.periods ?? [],
    };
    const normalized = await this.validate(input);

    if (this.pastSpan(input.startDate, input.endDate)) {
      this.requireReason(dto.reason, 'La temporada incluye días que ya pasaron');
    }

    const season = await this.prisma.$transaction(async (tx) => {
      const created = await tx.calendarSeason.create({
        data: {
          academicYearId: input.academicYearId,
          type: input.type,
          name: input.name,
          startDate: fromIso(input.startDate),
          endDate: input.endDate ? fromIso(input.endDate) : null,
          shift: normalized.shift,
          notes: input.notes,
          createdById: userId,
          periods: { create: normalized.periods },
        },
        include: { periods: true },
      });
      await tx.calendarSeasonChange.create({
        data: {
          seasonId: created.id,
          academicYearId: created.academicYearId,
          action: CalendarSeasonAction.CREATED,
          userId,
          after: this.snapshot(created),
          reason: dto.reason?.trim() || null,
        },
      });
      return created;
    });
    this.cache.clear();
    this.logger.log(`📅 Temporada "${season.name}" creada por ${userId}`);
    return season;
  }

  async update(id: string, dto: UpdateCalendarSeasonDto, userId: string) {
    const current = await this.prisma.calendarSeason.findUnique({
      where: { id },
      include: { periods: true },
    });
    if (!current) throw new NotFoundException('Temporada no encontrada.');

    const input = {
      academicYearId: current.academicYearId,
      type: current.type,
      name: dto.name?.trim() ?? current.name,
      startDate: dto.startDate?.slice(0, 10) ?? toIso(current.startDate),
      endDate:
        dto.endDate === undefined
          ? current.endDate
            ? toIso(current.endDate)
            : null
          : dto.endDate
            ? dto.endDate.slice(0, 10)
            : null,
      shift: dto.shift === undefined ? current.shift : dto.shift,
      notes: dto.notes === undefined ? current.notes : dto.notes?.trim() || null,
      periods:
        dto.periods ??
        current.periods.map((p) => ({
          classPeriodId: p.classPeriodId,
          startTime: p.startTime,
          endTime: p.endTime,
        })),
    };
    const normalized = await this.validate(input, id);

    const before = this.snapshot(current);
    const periodsChanged =
      JSON.stringify(this.sortPeriods(before.periods)) !==
      JSON.stringify(this.sortPeriods(normalized.periods));
    const oldPast = this.pastSpan(before.startDate, before.endDate);
    const newPast = this.pastSpan(input.startDate, input.endDate);
    if (oldPast !== newPast || ((oldPast || newPast) && (periodsChanged || before.shift !== normalized.shift))) {
      this.requireReason(dto.reason, 'El cambio modifica días que ya pasaron');
    }

    const season = await this.prisma.$transaction(async (tx) => {
      if (periodsChanged) {
        await tx.calendarSeasonPeriod.deleteMany({ where: { seasonId: id } });
      }
      const updated = await tx.calendarSeason.update({
        where: { id },
        data: {
          name: input.name,
          startDate: fromIso(input.startDate),
          endDate: input.endDate ? fromIso(input.endDate) : null,
          shift: normalized.shift,
          notes: input.notes,
          updatedById: userId,
          ...(periodsChanged ? { periods: { create: normalized.periods } } : {}),
        },
        include: { periods: true },
      });
      await tx.calendarSeasonChange.create({
        data: {
          seasonId: id,
          academicYearId: updated.academicYearId,
          action: CalendarSeasonAction.UPDATED,
          userId,
          before,
          after: this.snapshot(updated),
          reason: dto.reason?.trim() || null,
        },
      });
      return updated;
    });
    this.cache.clear();
    return season;
  }

  async remove(id: string, reason: string | undefined, userId: string) {
    const current = await this.prisma.calendarSeason.findUnique({
      where: { id },
      include: { periods: true },
    });
    if (!current) throw new NotFoundException('Temporada no encontrada.');
    const before = this.snapshot(current);
    if (this.pastSpan(before.startDate, before.endDate)) {
      this.requireReason(reason, 'La temporada ya se aplicó en días pasados');
    }
    await this.prisma.$transaction([
      this.prisma.calendarSeasonChange.create({
        data: {
          seasonId: null,
          academicYearId: current.academicYearId,
          action: CalendarSeasonAction.DELETED,
          userId,
          before: { id, ...before },
          reason: reason?.trim() || null,
        },
      }),
      this.prisma.calendarSeason.delete({ where: { id } }),
    ]);
    this.cache.clear();
    return { message: 'Temporada eliminada' };
  }

  /** Texto sugerido para avisar a los padres; Dirección lo edita antes de enviar. */
  async noticeDraft(id: string) {
    const season = await this.prisma.calendarSeason.findUnique({
      where: { id },
      include: { periods: { include: { classPeriod: true } } },
    });
    if (!season) throw new NotFoundException('Temporada no encontrada.');

    const start = this.longDate(toIso(season.startDate));
    const end = season.endDate ? this.longDate(toIso(season.endDate)) : null;
    const until = end ? `hasta el ${end}` : 'hasta nuevo aviso';

    if (season.type === CalendarSeasonType.WINTER_SCHEDULE) {
      const ordered = [...season.periods].sort((a, b) => a.classPeriod.order - b.classPeriod.order);
      const entry = ordered[0]?.startTime;
      const exit = ordered.at(-1)?.endTime;
      const shift = season.shift ? ` (${SHIFT_LABEL[season.shift]})` : '';
      return {
        title: 'Horario de invierno',
        message:
          `Desde el ${start} ${until} rige el horario de invierno${shift}` +
          (entry && exit ? `: ingreso a las ${entry} y salida a las ${exit}.` : '.'),
        roles: ['PADRE'],
      };
    }

    const resume = season.endDate ? this.nextWeekday(toIso(season.endDate)) : null;
    const label = SEASON_TYPE_LABEL[season.type];
    return {
      title: label,
      message: end
        ? `${label}: no habrá clases del ${start} al ${end}. Las clases se reanudan el ${this.longDate(resume!)}.`
        : `${label}: no habrá clases desde el ${start} hasta nuevo aviso. Les avisaremos la fecha de retorno.`,
      roles: ['PADRE'],
    };
  }

  /** Envía el aviso (bandeja + push) solo cuando Dirección lo decide. */
  async notify(id: string, dto: NotifyCalendarSeasonDto, userId: string) {
    const season = await this.prisma.calendarSeason.findUnique({ where: { id } });
    if (!season) throw new NotFoundException('Temporada no encontrada.');
    const roles = dto.roles?.length ? dto.roles : ['PADRE'];

    const broadcast = await this.notices.send(
      { title: dto.title, message: dto.message, roles },
      userId,
    );

    await this.prisma.$transaction([
      this.prisma.calendarSeason.update({
        where: { id },
        data: { lastNotifiedAt: new Date() },
      }),
      this.prisma.calendarSeasonChange.create({
        data: {
          seasonId: id,
          academicYearId: season.academicYearId,
          action: CalendarSeasonAction.NOTIFIED,
          userId,
          after: {
            title: dto.title,
            message: dto.message,
            roles,
            noticeBroadcastId: broadcast.id,
            recipients: broadcast.recipientsCount,
            pushSent: broadcast.pushSent,
          },
        },
      }),
    ]);
    return broadcast;
  }

  // ───────────────────────────── Validación ─────────────────────────────

  private async validate(
    input: {
      academicYearId: string;
      type: CalendarSeasonType;
      startDate: string;
      endDate: string | null;
      shift: Shift | null;
      periods: SeasonPeriodDto[];
    },
    excludeId?: string,
  ) {
    const year = await this.prisma.academicYear.findUnique({ where: { id: input.academicYearId } });
    if (!year) throw new NotFoundException('Gestión no encontrada.');

    const yStart = toIso(year.startDate);
    const yEnd = toIso(year.endDate);
    if (input.endDate && input.endDate < input.startDate) {
      throw new BadRequestException('La fecha de fin no puede ser anterior a la de inicio.');
    }
    if (input.startDate < yStart || input.startDate > yEnd || (input.endDate && input.endDate > yEnd)) {
      throw new BadRequestException(
        `Las fechas deben estar dentro de la gestión ${year.year} (${yStart} al ${yEnd}).`,
      );
    }

    const isWinter = input.type === CalendarSeasonType.WINTER_SCHEDULE;
    const shift = input.type === CalendarSeasonType.PEDAGOGICAL_BREAK ? null : input.shift;
    let periods: { classPeriodId: string; startTime: string; endTime: string }[] = [];

    if (isWinter) {
      if (!shift) throw new BadRequestException('Indica el turno del horario de invierno.');
      periods = await this.validatePeriods(shift, input.periods);
    } else if (input.periods.length > 0) {
      throw new BadRequestException('Solo el horario de invierno lleva horas por periodo.');
    }

    const overlap = await this.prisma.calendarSeason.findFirst({
      where: {
        academicYearId: input.academicYearId,
        type: input.type,
        ...(excludeId ? { id: { not: excludeId } } : {}),
        ...(isWinter ? { shift } : shift ? { OR: [{ shift: null }, { shift }] } : {}),
        ...(input.endDate ? { startDate: { lte: fromIso(input.endDate) } } : {}),
        AND: [{ OR: [{ endDate: null }, { endDate: { gte: fromIso(input.startDate) } }] }],
      },
    });
    if (overlap) {
      throw new ConflictException(
        `Se cruza con "${overlap.name}" (${toIso(overlap.startDate)} – ${
          overlap.endDate ? toIso(overlap.endDate) : 'hasta nuevo aviso'
        }).`,
      );
    }

    return { shift, periods };
  }

  /** Debe cubrir todos los periodos activos del turno, en orden y sin cruces. */
  private async validatePeriods(shift: Shift, input: SeasonPeriodDto[]) {
    const classPeriods = await this.prisma.classPeriod.findMany({
      where: { shift, isActive: true },
      orderBy: { order: 'asc' },
    });
    if (classPeriods.length === 0) {
      throw new BadRequestException('El turno no tiene periodos configurados.');
    }
    const byId = new Map(input.map((p) => [p.classPeriodId, p]));
    if (byId.size !== input.length) {
      throw new BadRequestException('Hay periodos repetidos.');
    }
    const missing = classPeriods.filter((p) => !byId.has(p.id));
    const unknown = input.filter((p) => !classPeriods.some((c) => c.id === p.classPeriodId));
    if (missing.length || unknown.length) {
      throw new BadRequestException(
        missing.length
          ? `Faltan horas para: ${missing.map((p) => p.name).join(', ')}.`
          : 'Hay periodos que no pertenecen a este turno.',
      );
    }

    let prevEnd = -1;
    let prevName = '';
    return classPeriods.map((cp) => {
      const p = byId.get(cp.id)!;
      const start = toMinutes(p.startTime);
      const end = toMinutes(p.endTime);
      if (end <= start) {
        throw new BadRequestException(`${cp.name}: la hora de fin debe ser posterior a la de inicio.`);
      }
      if (start < prevEnd) {
        throw new BadRequestException(`${cp.name} empieza antes de que termine ${prevName}.`);
      }
      prevEnd = end;
      prevName = cp.name;
      return { classPeriodId: cp.id, startTime: p.startTime, endTime: p.endTime };
    });
  }

  /** Días ya transcurridos (antes de hoy) que cubre la temporada, o null. */
  private pastSpan(start: string, end: string | null): string | null {
    const yesterday = addDays(todayInBolivia(), -1);
    if (start > yesterday) return null;
    const last = end && end < yesterday ? end : yesterday;
    return `${start}..${last}`;
  }

  private requireReason(reason: string | undefined, why: string) {
    if (!reason?.trim()) {
      throw new BadRequestException(`${why}: indica el motivo del cambio.`);
    }
  }

  private snapshot(s: SeasonWithPeriods) {
    return {
      type: s.type,
      name: s.name,
      startDate: toIso(s.startDate),
      endDate: s.endDate ? toIso(s.endDate) : null,
      shift: s.shift,
      notes: s.notes,
      periods: this.sortPeriods(
        s.periods.map((p) => ({
          classPeriodId: p.classPeriodId,
          startTime: p.startTime,
          endTime: p.endTime,
        })),
      ),
    };
  }

  private sortPeriods<T extends { classPeriodId: string }>(p: T[]) {
    return [...p].sort((a, b) => a.classPeriodId.localeCompare(b.classPeriodId));
  }

  private longDate(iso: string) {
    return fromIso(iso).toLocaleDateString('es-BO', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    });
  }

  private nextWeekday(iso: string) {
    let d = addDays(iso, 1);
    while (!isWeekday(d)) d = addDays(d, 1);
    return d;
  }
}
