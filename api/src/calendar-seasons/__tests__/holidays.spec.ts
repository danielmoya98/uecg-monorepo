import { holidayOn, holidaysBetween } from '../holidays';

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const row = (name: string, date: string, isRecurring = false, academicYearId: string | null = 'y2026') => ({
  id: name,
  name,
  date: d(date),
  academicYearId,
  isRecurring,
});
const db = (...rows: ReturnType<typeof row>[]) => ({ holiday: { findMany: jest.fn().mockResolvedValue(rows) } }) as any;
const days = async (prisma: any, from: string, to: string) =>
  (await holidaysBetween(prisma, d(from), d(to), 'y2027')).map((h) => `${h.date.toISOString().slice(0, 10)} ${h.name}`);

describe('Feriados que se repiten', () => {
  it('valen en las gestiones siguientes con la fecha de ese año', async () => {
    const prisma = db(row('Trabajo', '2026-05-01', true));
    expect(await days(prisma, '2027-01-01', '2028-12-31')).toEqual(['2027-05-01 Trabajo', '2028-05-01 Trabajo']);
    expect((await holidayOn(prisma, d('2027-05-01'), 'y2027'))?.name).toBe('Trabajo');
    expect(await holidayOn(prisma, d('2027-05-02'), 'y2027')).toBeNull();
  });

  it('no valen antes de su primera fecha', async () => {
    expect(await days(db(row('Nuevo', '2027-08-10', true)), '2026-01-01', '2026-12-31')).toEqual([]);
  });

  it('el registrado ese año manda sobre el repetido del mismo día', async () => {
    const prisma = db(row('Viejo', '2026-05-01', true), row('Propio', '2027-05-01', false, 'y2027'));
    expect(await days(prisma, '2027-01-01', '2027-12-31')).toEqual(['2027-05-01 Propio']);
  });

  it('el 29 de febrero no se corre al 1 de marzo', async () => {
    const prisma = db(row('Bisiesto', '2024-02-29', true));
    expect(await days(prisma, '2027-01-01', '2028-12-31')).toEqual(['2028-02-29 Bisiesto']);
  });
});
