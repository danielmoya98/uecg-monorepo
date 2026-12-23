import { attendanceStreak, classifyDay } from './day-status';

describe('attendanceStreak', () => {
  it('la falta la corta y conserva la mejor', () =>
    expect(attendanceStreak(['PRESENT', 'LATE', 'PRESENT', 'ABSENT', 'PRESENT'])).toEqual({ current: 1, best: 3 }));
  it('la licencia y el día incompleto ni suman ni cortan', () =>
    expect(attendanceStreak(['PRESENT', 'EXCUSED', 'PARTIAL', 'ESCAPE', 'PRESENT'])).toEqual({ current: 2, best: 2 }));
  it('sin días no hay racha', () => expect(attendanceStreak([])).toEqual({ current: 0, best: 0 }));
});

const r = (status: string, order: number) => ({ status, order });

describe('classifyDay', () => {
  it('sin registros -> null', () => expect(classifyDay([])).toBeNull());
  it('todo presente -> PRESENT', () =>
    expect(classifyDay([r('PRESENT', 1), r('PRESENT', 2)])).toBe('PRESENT'));
  it('atraso en el primer periodo -> LATE', () =>
    expect(classifyDay([r('LATE', 1), r('PRESENT', 2)])).toBe('LATE'));
  it('atraso en un periodo posterior no es atraso del día', () =>
    expect(classifyDay([r('PRESENT', 1), r('LATE', 2)])).toBe('PRESENT'));
  it('ausente en todos -> ABSENT', () =>
    expect(classifyDay([r('ABSENT', 1), r('ABSENT', 2)])).toBe('ABSENT'));
  it('presente y luego ausente -> ESCAPE', () =>
    expect(classifyDay([r('PRESENT', 1), r('ABSENT', 2)])).toBe('ESCAPE'));
  it('ausente y luego presente -> PARTIAL', () =>
    expect(classifyDay([r('ABSENT', 1), r('PRESENT', 2)])).toBe('PARTIAL'));
  it('todo justificado -> EXCUSED', () =>
    expect(classifyDay([r('EXCUSED', 1), r('EXCUSED', 2)])).toBe('EXCUSED'));
  it('las licencias se ignoran al clasificar', () => {
    expect(classifyDay([r('EXCUSED', 1), r('ABSENT', 2)])).toBe('ABSENT');
    expect(classifyDay([r('EXCUSED', 1), r('PRESENT', 2)])).toBe('PRESENT');
  });
  it('sin orden no se puede declarar fuga: queda PARTIAL', () =>
    expect(classifyDay([{ status: 'PRESENT' }, { status: 'ABSENT' }])).toBe('PARTIAL'));
  it('un solo registro ausente -> ABSENT', () =>
    expect(classifyDay([r('ABSENT', 3)])).toBe('ABSENT'));
});
