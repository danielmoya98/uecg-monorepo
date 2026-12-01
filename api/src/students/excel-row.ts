import {
  EnrollmentStatus,
  EnrollmentType,
} from '../../prisma/generated/client';

/**
 * Normalización de cada fila del Excel de importación. Funciones puras: si un
 * dato no se puede interpretar, se lanza un Error con un mensaje para la fila
 * (la importación sigue con las demás).
 */

const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);
const DAY_MS = 86_400_000;

/** Estados con los que una fila puede entrar. El resto (RETIRADO, etc.) no se importa. */
export const IMPORT_STATUSES: EnrollmentStatus[] = [
  EnrollmentStatus.REVISION_SIE,
  EnrollmentStatus.INSCRITO,
];

/** Código RUDE emitido por el SIE: dígitos y letras, sin espacios (p. ej. 8073014520260012). */
export const RUDE_CODE_REGEX = /^[0-9A-Z]{14,20}$/;

function utcDate(y: number, m: number, d: number): Date | null {
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
    ? date
    : null;
}

/**
 * Fecha de nacimiento desde la celda: fecha de Excel (Date o número de serie),
 * `AAAA-MM-DD` o `DD/MM/AAAA` (formato boliviano, nunca mes/día).
 */
export function parseBirthDate(value: unknown, now = new Date()): Date {
  let date: Date | null = null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    // SheetJS entrega la fecha a medianoche local: se toma el día calendario.
    date = utcDate(value.getFullYear(), value.getMonth() + 1, value.getDate());
  } else if (typeof value === 'number' && Number.isFinite(value)) {
    date = new Date(EXCEL_EPOCH_MS + Math.floor(value) * DAY_MS);
  } else if (typeof value === 'string' && value.trim()) {
    const v = value.trim();
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
    if (m) date = utcDate(+m[1], +m[2], +m[3]);
    m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v);
    if (m) date = utcDate(+m[3], +m[2], +m[1]);
  }
  if (!date) {
    throw new Error(
      'Fecha_Nacimiento vacía o no válida (use AAAA-MM-DD o DD/MM/AAAA).',
    );
  }
  const year = date.getUTCFullYear();
  if (date.getTime() > now.getTime() || year < 1990) {
    throw new Error(
      `Fecha_Nacimiento fuera de rango (${date.toISOString().slice(0, 10)}).`,
    );
  }
  return date;
}

export function parseGender(value: unknown): 'MASCULINO' | 'FEMENINO' {
  const v = String(value ?? '')
    .trim()
    .toUpperCase();
  if (['M', 'MASCULINO', 'H', 'HOMBRE', 'VARON', 'VARÓN'].includes(v))
    return 'MASCULINO';
  if (['F', 'FEMENINO', 'MUJER'].includes(v)) return 'FEMENINO';
  throw new Error('Genero vacío o no válido (use MASCULINO o FEMENINO).');
}

export function parseEnrollmentType(value: unknown): EnrollmentType {
  const v = String(value ?? '')
    .trim()
    .toUpperCase();
  if (!v) return EnrollmentType.NUEVO;
  if ((Object.values(EnrollmentType) as string[]).includes(v))
    return v as EnrollmentType;
  throw new Error(
    `Tipo_Inscripcion "${value}" no válido (NUEVO, ANTIGUO, TRASPASO o EXTRANJERO).`,
  );
}

export function normalizeRudeCode(value: unknown): string | null {
  const v = String(value ?? '')
    .replace(/\s+/g, '')
    .toUpperCase();
  if (!v) return null;
  if (!RUDE_CODE_REGEX.test(v)) {
    throw new Error(
      `Código RUDE "${value}" no válido (14 a 20 letras o dígitos, sin espacios).`,
    );
  }
  return v;
}

/** Parentesco libre del Excel → rol del RUDE (PADRE / MADRE / TUTOR + parentesco 5.4). */
export function parseRelationship(value: unknown): {
  relationship: string;
  kinship: string | null;
} {
  const raw = String(value ?? '').trim();
  const v = raw.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  if (['PADRE', 'PAPA'].includes(v))
    return { relationship: 'PADRE', kinship: null };
  if (['MADRE', 'MAMA'].includes(v))
    return { relationship: 'MADRE', kinship: null };
  if (!v || v === 'TUTOR' || v === 'TUTORA')
    return { relationship: 'TUTOR', kinship: null };
  return { relationship: 'TUTOR', kinship: v };
}

/**
 * Estado inicial: el elegido para el lote, pero INSCRITO solo si la fila trae
 * un código RUDE (el estudiante ya figura en el SIE). Sin RUDE → REVISION_SIE.
 */
export function resolveImportStatus(
  globalStatus: unknown,
  rudeCode: string | null,
): EnrollmentStatus {
  const v = String(globalStatus ?? '')
    .trim()
    .toUpperCase();
  const status = (IMPORT_STATUSES as string[]).includes(v)
    ? (v as EnrollmentStatus)
    : EnrollmentStatus.REVISION_SIE;
  return status === EnrollmentStatus.INSCRITO && !rudeCode
    ? EnrollmentStatus.REVISION_SIE
    : status;
}

const comparable = (v: unknown) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();

/**
 * ¿La fila describe al mismo estudiante que ya existe con ese CI? Se comparan nombres y,
 * si ambos lo tienen, el apellido paterno (sin tildes ni mayúsculas). Un CI mal tipeado
 * no debe inscribir en silencio a otra persona.
 */
export function sameStudentName(
  existing: { names: string; lastNamePaterno: string | null },
  row: { names: string; lastNamePaterno?: unknown },
): boolean {
  if (comparable(existing.names) !== comparable(row.names)) return false;
  const a = comparable(existing.lastNamePaterno);
  const b = comparable(row.lastNamePaterno);
  return !a || !b || a === b;
}
