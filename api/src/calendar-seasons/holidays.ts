import type { PrismaService } from '../prisma/prisma.service';

const iso = (d: Date) => d.toISOString().slice(0, 10);

export interface HolidayOccurrence {
  id: string;
  name: string;
  /** Día en que cae dentro del rango pedido, no el de la primera vez. */
  date: Date;
  academicYearId: string | null;
  isRecurring: boolean;
}

/**
 * Feriados que caen entre dos días, ambos incluidos y a las 00:00 UTC. Los que se
 * repiten valen cada año en el mismo día y mes desde su primera fecha, aunque se
 * hayan registrado en otra gestión. Sin `academicYearId`, los de cualquier gestión.
 */
export async function holidaysBetween(
  prisma: Pick<PrismaService, 'holiday'>,
  from: Date,
  to: Date,
  academicYearId?: string,
): Promise<HolidayOccurrence[]> {
  const rows = await prisma.holiday.findMany({
    where: {
      OR: [
        {
          date: { gte: from, lte: to },
          ...(academicYearId && { OR: [{ academicYearId }, { academicYearId: null }] }),
        },
        { isRecurring: true, date: { lte: to } },
      ],
    },
    select: { id: true, name: true, date: true, academicYearId: true, isRecurring: true },
    orderBy: { date: 'asc' },
  });

  const byDay = new Map<string, HolidayOccurrence>();
  const add = (h: HolidayOccurrence) => {
    if (h.date >= from && h.date <= to && !byDay.has(iso(h.date))) byDay.set(iso(h.date), h);
  };
  // Primero los del propio año: mandan sobre uno repetido del mismo día.
  for (const h of rows) add(h);
  for (const h of rows.filter((r) => r.isRecurring)) {
    const firstYear = Math.max(h.date.getUTCFullYear() + 1, from.getUTCFullYear());
    for (let year = firstYear; year <= to.getUTCFullYear(); year++) {
      const date = new Date(`${year}${iso(h.date).slice(4)}T00:00:00.000Z`);
      // Un 29 de febrero solo existe en los años bisiestos.
      if (date.getUTCDate() === h.date.getUTCDate()) add({ ...h, date });
    }
  }
  return [...byDay.values()].sort((a, b) => a.date.getTime() - b.date.getTime());
}

/** El feriado de ese día, si lo es. */
export async function holidayOn(prisma: Pick<PrismaService, 'holiday'>, date: Date, academicYearId?: string) {
  return (await holidaysBetween(prisma, date, date, academicYearId))[0] ?? null;
}
