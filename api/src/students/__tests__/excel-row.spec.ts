import {
  normalizeRudeCode,
  parseBirthDate,
  parseEnrollmentType,
  parseGender,
  parseRelationship,
  resolveImportStatus,
  sameStudentName,
} from '../excel-row';

const NOW = new Date('2026-11-30T12:00:00.000Z');
const iso = (d: Date) => d.toISOString().slice(0, 10);

describe('excel-row (normalización de filas del Excel)', () => {
  describe('parseBirthDate', () => {
    it('acepta AAAA-MM-DD y DD/MM/AAAA (día primero, nunca mes/día)', () => {
      expect(iso(parseBirthDate('2014-03-09', NOW))).toBe('2014-03-09');
      expect(iso(parseBirthDate('09/03/2014', NOW))).toBe('2014-03-09');
      expect(iso(parseBirthDate('9-3-2014', NOW))).toBe('2014-03-09');
    });

    it('interpreta el número de serie de Excel y la fecha de celda', () => {
      expect(iso(parseBirthDate(41707, NOW))).toBe('2014-03-09');
      expect(iso(parseBirthDate(new Date(2014, 2, 9), NOW))).toBe('2014-03-09');
    });

    it('rechaza vacías, imposibles y fuera de rango', () => {
      expect(() => parseBirthDate(undefined, NOW)).toThrow('Fecha_Nacimiento');
      expect(() => parseBirthDate('31/02/2014', NOW)).toThrow('Fecha_Nacimiento');
      expect(() => parseBirthDate('2030-01-01', NOW)).toThrow('fuera de rango');
      expect(() => parseBirthDate('1980-01-01', NOW)).toThrow('fuera de rango');
    });
  });

  it('parseGender no adivina', () => {
    expect(parseGender('m')).toBe('MASCULINO');
    expect(parseGender('Mujer')).toBe('FEMENINO');
    expect(() => parseGender('')).toThrow('Genero');
    expect(() => parseGender('X')).toThrow('Genero');
  });

  it('parseEnrollmentType: vacío = NUEVO; inválido = error', () => {
    expect(parseEnrollmentType('')).toBe('NUEVO');
    expect(parseEnrollmentType('traspaso')).toBe('TRASPASO');
    expect(() => parseEnrollmentType('REPITENTE')).toThrow('Tipo_Inscripcion');
  });

  it('normalizeRudeCode valida el formato', () => {
    expect(normalizeRudeCode(' 8073 0145 2026 0012 ')).toBe('8073014520260012');
    expect(normalizeRudeCode('')).toBeNull();
    expect(() => normalizeRudeCode('RUDE-1')).toThrow('Código RUDE');
  });

  it('parseRelationship lleva el parentesco libre al rol del RUDE', () => {
    expect(parseRelationship('Papá')).toEqual({ relationship: 'PADRE', kinship: null });
    expect(parseRelationship('mama')).toEqual({ relationship: 'MADRE', kinship: null });
    expect(parseRelationship('')).toEqual({ relationship: 'TUTOR', kinship: null });
    expect(parseRelationship('Abuela')).toEqual({ relationship: 'TUTOR', kinship: 'ABUELA' });
  });

  it('resolveImportStatus: INSCRITO solo con código RUDE', () => {
    expect(resolveImportStatus('INSCRITO', '8073014520260012')).toBe('INSCRITO');
    expect(resolveImportStatus('INSCRITO', null)).toBe('REVISION_SIE');
    expect(resolveImportStatus('', null)).toBe('REVISION_SIE');
    expect(resolveImportStatus('RETIRADO', '8073014520260012')).toBe('REVISION_SIE');
  });
});

describe('sameStudentName', () => {
  const lucia = { names: 'LUCÍA', lastNamePaterno: 'QUISPE' };
  it('acepta el mismo nombre sin importar tildes, mayúsculas ni espacios', () => {
    expect(sameStudentName(lucia, { names: ' lucia ', lastNamePaterno: 'Quispe' })).toBe(true);
  });
  it('acepta si la fila no trae apellido', () => {
    expect(sameStudentName(lucia, { names: 'Lucia' })).toBe(true);
  });
  it('rechaza otro nombre u otro apellido', () => {
    expect(sameStudentName(lucia, { names: 'Pedro', lastNamePaterno: 'Quispe' })).toBe(false);
    expect(sameStudentName(lucia, { names: 'Lucia', lastNamePaterno: 'Mamani' })).toBe(false);
  });
});
