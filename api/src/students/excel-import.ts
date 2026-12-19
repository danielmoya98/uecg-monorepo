import { BadRequestException } from '@nestjs/common';
import * as xlsx from 'xlsx';
import {
  normalizeRudeCode,
  parseBirthDate,
  parseEnrollmentType,
  parseGender,
} from './excel-row';

/**
 * Lectura de la hoja y relación de columnas. Cada dato que usa el sistema tiene un nombre
 * fijo (el de la plantilla) y se puede tomar de una columna con otro encabezado.
 * `aliases`: encabezados habituales, sin tildes, espacios ni signos.
 */
const FIELDS = {
  Nombres: { required: true, aliases: ['nombre', 'nombresestudiante', 'nombreestudiante'] },
  Apellido_Paterno: { required: false, aliases: ['paterno', 'appaterno', 'primerapellido'] },
  Apellido_Materno: { required: false, aliases: ['materno', 'apmaterno', 'segundoapellido'] },
  CI_Estudiante: { required: true, aliases: ['ci', 'carnet', 'cedula', 'ceduladeidentidad', 'carnetdeidentidad', 'nrodocumento', 'documento'] },
  Fecha_Nacimiento: { required: true, aliases: ['fechadenacimiento', 'fnacimiento', 'fechanac', 'nacimiento'] },
  Genero: { required: true, aliases: ['sexo'] },
  RUDE: { required: false, aliases: ['codigorude', 'codrude', 'nrorude'] },
  Tipo_Inscripcion: { required: false, aliases: ['tipodeinscripcion', 'tipo'] },
  CI_Tutor: {
    required: true,
    aliases: [
      'cidetutor',
      'cideltutor',
      'carnettutor',
      'cipadre',
      'cimadre',
      'ciapoderado',
      'cidelapoderado',
      'carnetdeltutor',
      'carnetapoderado',
      'carnetdelapoderado',
    ],
  },
  Nombres_Tutor: { required: true, aliases: ['nombretutor', 'nombresdeltutor', 'nombredeltutor', 'tutor', 'apoderado'] },
  Paterno_Tutor: { required: false, aliases: ['apellidotutor', 'apellidopaternotutor', 'apellidodeltutor'] },
  Celular_Tutor: { required: false, aliases: ['celular', 'telefono', 'telefonotutor', 'celulardeltutor', 'telefonodeltutor'] },
  Parentesco: { required: false, aliases: ['relacion', 'parentescotutor'] },
} as const;

export type ImportField = keyof typeof FIELDS;
export type ColumnMapping = Partial<Record<ImportField, string>>;
export type ImportRow = Partial<Record<ImportField, unknown>>;

const FIELD_KEYS = Object.keys(FIELDS) as ImportField[];

const isBlank = (v: unknown) =>
  v === undefined || v === null || String(v).trim() === '';

const comparable = (v: string) =>
  v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

/** Relaciona cada dato con la columna del mismo nombre o uno habitual. Una columna se usa una vez. */
export function suggestMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const free = new Set(headers);
  const take = (field: ImportField, names: readonly string[]) => {
    const found = [...free].find((h) => names.includes(comparable(h)));
    if (!found) return;
    mapping[field] = found;
    free.delete(found);
  };
  // Primero los nombres exactos: «CI_Tutor» no debe quitarle la columna a nadie por un alias.
  for (const field of FIELD_KEYS) take(field, [comparable(field)]);
  for (const field of FIELD_KEYS) {
    if (!mapping[field]) take(field, FIELDS[field].aliases);
  }
  return mapping;
}

/** El formulario llega como multipart: la relación de columnas viaja en JSON. */
export function parseMapping(raw?: string): ColumnMapping | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    value = null;
  }
  const valid =
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.entries(value).every(
      ([field, header]) =>
        Object.hasOwn(FIELDS, field) && typeof header === 'string',
    );
  if (!valid) {
    throw new BadRequestException('La relación de columnas no es válida.');
  }
  return value as ColumnMapping;
}

export interface SheetRow {
  /** Número de fila tal como se ve en Excel. */
  row: number;
  cells: Record<string, unknown>;
}

function readSheet(buffer: Buffer): xlsx.WorkSheet {
  try {
    // cellDates: las fechas llegan como fecha y no como número de serie.
    const workbook = xlsx.read(buffer, { type: 'buffer', cellDates: true });
    return workbook.Sheets[workbook.SheetNames[0]];
  } catch {
    throw new BadRequestException(
      'No se pudo leer el archivo: guárdelo otra vez como .xlsx.',
    );
  }
}

/** Filas con datos de la primera hoja (las vacías se saltan sin perder la numeración). */
export function readRows(buffer: Buffer): { sheet: xlsx.WorkSheet; rows: SheetRow[] } {
  const sheet = readSheet(buffer);
  const data = xlsx.utils.sheet_to_json<Record<string, unknown>>(sheet);
  if (data.length === 0)
    throw new BadRequestException('El archivo Excel está vacío');
  const rows = data.map((cells, i) => {
    const rowNum = (cells as { __rowNum__?: number }).__rowNum__;
    return { row: rowNum === undefined ? i + 2 : rowNum + 1, cells };
  });
  return { sheet, rows };
}

/** Encabezados de la primera hoja, también los de columnas sin ningún dato. */
export function readHeaders(sheet: xlsx.WorkSheet, rows: SheetRow[]): string[] {
  const [first = []] = xlsx.utils.sheet_to_json<unknown[]>(sheet, { header: 1 });
  const headers = new Set<string>();
  for (const cell of first) {
    const text = String(cell ?? '');
    if (text.trim()) headers.add(text);
  }
  for (const { cells } of rows) {
    for (const key of Object.keys(cells)) {
      if (!key.startsWith('__EMPTY')) headers.add(key);
    }
  }
  return [...headers];
}

/** Primer dato de cada columna, para reconocerla al relacionarla. */
export function columnSamples(headers: string[], rows: SheetRow[]): Record<string, string> {
  const samples: Record<string, string> = {};
  for (const header of headers) {
    const value = rows.map((r) => r.cells[header]).find((v) => !isBlank(v));
    if (value === undefined) continue;
    samples[header] =
      value instanceof Date
        ? [value.getDate(), value.getMonth() + 1, value.getFullYear()]
            .map((n) => String(n).padStart(2, '0'))
            .join('/')
        : String(value).slice(0, 40);
  }
  return samples;
}

/** Fila con los nombres de la plantilla. Sin relación de columnas se lee por nombre exacto. */
export function mapRow(cells: Record<string, unknown>, mapping: ColumnMapping | null): ImportRow {
  if (!mapping) return cells;
  return Object.fromEntries(
    FIELD_KEYS.filter((f) => mapping[f]).map((f) => [f, cells[mapping[f] as string]]),
  );
}

/** Todo lo que impide importar la fila, sin consultar la base de datos. */
export function rowProblems(row: ImportRow): string[] {
  const missing = FIELD_KEYS.filter((f) => FIELDS[f].required && isBlank(row[f]));
  const problems = missing.length ? [`Falta: ${missing.join(', ')}`] : [];
  const check = (field: ImportField, parse: (v: unknown) => unknown) => {
    if (missing.includes(field)) return;
    try {
      parse(row[field]);
    } catch (error) {
      problems.push((error as Error).message);
    }
  };
  check('Fecha_Nacimiento', (v) => parseBirthDate(v));
  check('Genero', parseGender);
  check('RUDE', normalizeRudeCode);
  check('Tipo_Inscripcion', parseEnrollmentType);
  return problems;
}
