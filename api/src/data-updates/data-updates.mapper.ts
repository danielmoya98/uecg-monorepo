/**
 * Mapeo y comparación de datos RUDE (formulario público ⇄ expediente).
 *
 * Una sola fuente de verdad para: qué campos son editables por el tutor, cómo
 * se normalizan para compararlos y cómo se convierten al tipo real de la BD
 * (por ejemplo `water` es Boolean en la BD pero el formulario usa SÍ/NO).
 * El diff se calcula SIEMPRE en el servidor contra el expediente descifrado.
 */

export type FieldKind = 'text' | 'id' | 'date' | 'gender' | 'bool';
export type SectionKey = 'identity' | 'address' | 'services';

export interface FieldDef {
  key: string;
  label: string;
  section: SectionKey;
  entity: 'student' | 'rude';
  kind: FieldKind;
  /** Se guarda cifrado en la BD. */
  encrypted?: boolean;
}

export const SECTION_TITLES: Record<SectionKey | 'guardians', string> = {
  identity: 'Identidad y nacimiento',
  address: 'Residencia y contacto',
  services: 'Idioma y servicios básicos',
  guardians: 'Tutores',
};

export const FIELDS: FieldDef[] = [
  { key: 'names', label: 'Nombres', section: 'identity', entity: 'student', kind: 'text' },
  { key: 'lastNamePaterno', label: 'Apellido paterno', section: 'identity', entity: 'student', kind: 'text' },
  { key: 'lastNameMaterno', label: 'Apellido materno', section: 'identity', entity: 'student', kind: 'text' },
  { key: 'ci', label: 'Cédula de identidad', section: 'identity', entity: 'student', kind: 'id', encrypted: true },
  { key: 'complement', label: 'Complemento', section: 'identity', entity: 'student', kind: 'id' },
  { key: 'birthDate', label: 'Fecha de nacimiento', section: 'identity', entity: 'student', kind: 'date' },
  { key: 'gender', label: 'Género', section: 'identity', entity: 'student', kind: 'gender' },
  { key: 'birthDepartment', label: 'Departamento de nacimiento', section: 'identity', entity: 'student', kind: 'text' },

  { key: 'department', label: 'Departamento', section: 'address', entity: 'rude', kind: 'text' },
  { key: 'province', label: 'Provincia', section: 'address', entity: 'rude', kind: 'text' },
  { key: 'municipality', label: 'Municipio', section: 'address', entity: 'rude', kind: 'text' },
  { key: 'zone', label: 'Zona / Villa', section: 'address', entity: 'rude', kind: 'text' },
  { key: 'street', label: 'Avenida / Calle', section: 'address', entity: 'rude', kind: 'text', encrypted: true },
  { key: 'houseNumber', label: 'Nro. de vivienda', section: 'address', entity: 'rude', kind: 'id' },
  { key: 'cellphone', label: 'Celular', section: 'address', entity: 'rude', kind: 'id', encrypted: true },
  { key: 'phone', label: 'Teléfono fijo', section: 'address', entity: 'rude', kind: 'id', encrypted: true },

  { key: 'nativeLanguage', label: 'Idioma materno', section: 'services', entity: 'rude', kind: 'text' },
  { key: 'culturalIdentity', label: 'Identidad cultural', section: 'services', entity: 'rude', kind: 'text' },
  { key: 'water', label: 'Agua potable', section: 'services', entity: 'rude', kind: 'bool' },
  { key: 'electricity', label: 'Energía eléctrica', section: 'services', entity: 'rude', kind: 'bool' },
  { key: 'sewage', label: 'Alcantarillado', section: 'services', entity: 'rude', kind: 'bool' },
];

export const FIELD_BY_KEY = new Map(FIELDS.map((f) => [f.key, f]));

export interface GuardianFieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  encrypted?: boolean;
}

export const GUARDIAN_FIELDS: GuardianFieldDef[] = [
  { key: 'relationship', label: 'Parentesco', kind: 'text' },
  { key: 'names', label: 'Nombres', kind: 'text' },
  { key: 'lastNamePaterno', label: 'Apellido paterno', kind: 'text' },
  { key: 'lastNameMaterno', label: 'Apellido materno', kind: 'text' },
  { key: 'phone', label: 'Celular', kind: 'id', encrypted: true },
  { key: 'occupation', label: 'Ocupación', kind: 'text' },
];

type Decryptor = { decrypt(value: string | null): string | null };

// ─────────────────────────────────────────────────────────────────────────────
// Normalización
// ─────────────────────────────────────────────────────────────────────────────

/** Representación de formulario de un valor de la BD (siempre string). */
export function toFormValue(kind: FieldKind, raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  switch (kind) {
    case 'date': {
      const d = raw instanceof Date ? raw : new Date(String(raw));
      return Number.isNaN(d.getTime()) ? String(raw).slice(0, 10) : d.toISOString().slice(0, 10);
    }
    case 'bool':
      if (raw === true || raw === 'true' || String(raw).toUpperCase() === 'SI') return 'SI';
      if (raw === false || raw === 'false' || String(raw).toUpperCase() === 'NO') return 'NO';
      return '';
    case 'gender': {
      const v = String(raw).trim().toUpperCase();
      if (v === 'M') return 'MASCULINO';
      if (v === 'F') return 'FEMENINO';
      return v;
    }
    default:
      return String(raw).trim();
  }
}

/** Forma canónica para comparar: ignora mayúsculas, espacios y formato. */
export function canon(kind: FieldKind, value: unknown): string {
  const v = toFormValue(kind, value);
  if (kind === 'id') return v.replace(/\s+/g, '').toUpperCase();
  if (kind === 'date' || kind === 'bool' || kind === 'gender') return v;
  return v.replace(/\s+/g, ' ').toUpperCase();
}

/** Texto que se muestra al revisor (null = sin dato). */
export function displayValue(kind: FieldKind, value: unknown): string | null {
  const v = toFormValue(kind, value);
  if (!v) return null;
  if (kind === 'bool') return v === 'SI' ? 'SÍ' : 'NO';
  return v;
}

/** Valor listo para guardar en la BD (sin cifrar). */
export function toDbValue(kind: FieldKind, value: string): string | boolean | Date {
  switch (kind) {
    case 'bool':
      return toFormValue('bool', value) === 'SI';
    case 'date':
      return new Date(`${toFormValue('date', value)}T00:00:00.000Z`);
    case 'gender':
      return toFormValue('gender', value);
    case 'id':
      return value.trim().replace(/\s+/g, ' ');
    default:
      return value.trim();
  }
}

export function guardianKey(ci: unknown): string {
  return String(ci ?? '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
}

// ─────────────────────────────────────────────────────────────────────────────
// Instantánea del expediente actual (descifrada)
// ─────────────────────────────────────────────────────────────────────────────

export interface GuardianSnapshot {
  relationship: string;
  names: string;
  lastNamePaterno: string;
  lastNameMaterno: string;
  ci: string;
  phone: string;
  occupation: string;
}

export interface CurrentSnapshot {
  fields: Record<string, string>;
  guardians: GuardianSnapshot[];
}

export function buildCurrentSnapshot(
  student: any,
  rude: any,
  enc: Decryptor,
): CurrentSnapshot {
  const fields: Record<string, string> = {};
  for (const def of FIELDS) {
    const source = def.entity === 'student' ? student : rude;
    let raw = source?.[def.key];
    if (def.encrypted && raw) raw = enc.decrypt(String(raw));
    fields[def.key] = toFormValue(def.kind, raw);
  }

  const guardians: GuardianSnapshot[] = (student?.guardians ?? []).map((link: any) => {
    const g = link.guardian ?? {};
    const dec = (v: string | null | undefined) => (v ? enc.decrypt(String(v)) ?? '' : '');
    return {
      relationship: toFormValue('text', link.relationship),
      names: toFormValue('text', g.names),
      lastNamePaterno: toFormValue('text', g.lastNamePaterno),
      lastNameMaterno: toFormValue('text', g.lastNameMaterno),
      ci: toFormValue('id', dec(g.ci)),
      phone: toFormValue('id', dec(g.phone)),
      occupation: toFormValue('text', g.occupation),
    };
  });

  return { fields, guardians };
}

// ─────────────────────────────────────────────────────────────────────────────
// Diff
// ─────────────────────────────────────────────────────────────────────────────

export interface FieldChange {
  key: string;
  label: string;
  section: SectionKey;
  from: string | null;
  to: string | null;
}

export interface GuardianChange {
  kind: 'added' | 'changed';
  ci: string;
  name: string;
  relationship: string;
  changes: Array<{ key: string; label: string; from: string | null; to: string | null }>;
  /** Datos a aplicar: nuevo = completo; existente = solo lo modificado (+ ci). */
  apply: Record<string, string>;
}

export interface DiffResult {
  changes: FieldChange[];
  patch: Record<string, string>;
  guardians: GuardianChange[];
  total: number;
  /** Problemas de validación (solo relevantes al enviar). */
  errors: string[];
}

const CI_REGEX = /^[0-9A-Za-z-]{4,15}$/;
const PHONE_REGEX = /^[0-9+\-\s()]{6,20}$/;

/**
 * Compara lo propuesto con el expediente actual.
 *
 * Reglas (casos borde):
 *  - Un campo ausente en lo propuesto = no tocado.
 *  - Igual tras normalizar (mayúsculas/espacios) = sin cambio.
 *  - Vaciar un campo que ya tenía dato NO cuenta como cambio: el formulario
 *    público no puede borrar información del expediente.
 *  - Los tutores se emparejan por C.I.; un C.I. nuevo es un tutor nuevo y el
 *    anterior no se elimina.
 */
export function computeDiff(current: CurrentSnapshot, proposed: any): DiffResult {
  const result: DiffResult = { changes: [], patch: {}, guardians: [], total: 0, errors: [] };
  const src = proposed && typeof proposed === 'object' ? proposed : {};

  for (const def of FIELDS) {
    const rawProposed = src[def.key];
    if (rawProposed === undefined || rawProposed === null) continue;
    if (typeof rawProposed !== 'string' && typeof rawProposed !== 'boolean' && typeof rawProposed !== 'number') continue;

    const proposedForm = toFormValue(def.kind, rawProposed);
    const currentForm = current.fields[def.key] ?? '';
    const proposedCanon = canon(def.kind, proposedForm);
    const currentCanon = canon(def.kind, currentForm);

    if (!proposedCanon) continue; // no se puede vaciar
    if (proposedCanon === currentCanon) continue;

    // Validaciones de formato
    if (def.kind === 'date') {
      const d = new Date(`${proposedForm}T00:00:00.000Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(proposedForm) || Number.isNaN(d.getTime())) {
        result.errors.push(`La fecha de nacimiento no es válida.`);
        continue;
      }
      if (d.getTime() > Date.now() || d.getUTCFullYear() < 1990) {
        result.errors.push(`La fecha de nacimiento está fuera de rango.`);
        continue;
      }
    }
    if (def.key === 'ci' && !CI_REGEX.test(proposedForm.replace(/\s+/g, ''))) {
      result.errors.push('El C.I. del estudiante no tiene un formato válido.');
      continue;
    }
    if ((def.key === 'cellphone' || def.key === 'phone') && !PHONE_REGEX.test(proposedForm)) {
      result.errors.push(`El campo "${def.label}" no tiene un formato válido.`);
      continue;
    }
    if (def.kind === 'gender' && !['MASCULINO', 'FEMENINO'].includes(proposedCanon)) {
      result.errors.push('El género indicado no es válido.');
      continue;
    }
    if (def.kind === 'bool' && !['SI', 'NO'].includes(proposedCanon)) continue;

    result.changes.push({
      key: def.key,
      label: def.label,
      section: def.section,
      from: displayValue(def.kind, currentForm),
      to: displayValue(def.kind, proposedForm),
    });
    result.patch[def.key] = def.kind === 'gender' ? proposedCanon : proposedForm.trim();
  }

  // ── Tutores ────────────────────────────────────────────────────────────────
  const list: any[] = Array.isArray(src.guardians) ? src.guardians : [];
  const seen = new Set<string>();

  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const g: Record<string, string> = {};
    for (const key of ['relationship', 'names', 'lastNamePaterno', 'lastNameMaterno', 'ci', 'phone', 'occupation']) {
      g[key] = typeof raw[key] === 'string' ? raw[key].trim() : '';
    }

    const isBlank = Object.values(g).every((v) => !v || v === 'PADRE' || v === 'MADRE');
    if (isBlank) continue; // fila vacía de la plantilla

    const label = `${g.names} ${g.lastNamePaterno}`.trim() || 'Tutor sin nombre';
    if (!g.ci) {
      result.errors.push(`El tutor "${label}" necesita su C.I.`);
      continue;
    }
    if (!CI_REGEX.test(g.ci.replace(/\s+/g, ''))) {
      result.errors.push(`El C.I. del tutor "${label}" no tiene un formato válido.`);
      continue;
    }
    if (g.phone && !PHONE_REGEX.test(g.phone)) {
      result.errors.push(`El celular del tutor "${label}" no tiene un formato válido.`);
      continue;
    }

    const key = guardianKey(g.ci);
    if (seen.has(key)) {
      result.errors.push(`El C.I. ${g.ci} está repetido entre los tutores.`);
      continue;
    }
    seen.add(key);

    const existing = current.guardians.find((c) => guardianKey(c.ci) === key);

    if (!existing) {
      if (!g.names) {
        result.errors.push(`El tutor con C.I. ${g.ci} necesita nombres.`);
        continue;
      }
      const apply: Record<string, string> = { ci: g.ci };
      const changes: GuardianChange['changes'] = [{ key: 'ci', label: 'C.I.', from: null, to: g.ci }];
      for (const def of GUARDIAN_FIELDS) {
        if (g[def.key]) {
          apply[def.key] = g[def.key];
          changes.push({ key: def.key, label: def.label, from: null, to: displayValue(def.kind, g[def.key]) });
        }
      }
      result.guardians.push({ kind: 'added', ci: g.ci, name: label, relationship: g.relationship || 'TUTOR', changes, apply });
      continue;
    }

    const apply: Record<string, string> = { ci: g.ci };
    const changes: GuardianChange['changes'] = [];
    for (const def of GUARDIAN_FIELDS) {
      const next = g[def.key];
      const prev = (existing as any)[def.key] as string;
      if (!next) continue; // no se puede vaciar
      if (canon(def.kind, next) === canon(def.kind, prev)) continue;
      apply[def.key] = next;
      changes.push({ key: def.key, label: def.label, from: displayValue(def.kind, prev), to: displayValue(def.kind, next) });
    }
    if (changes.length > 0) {
      result.guardians.push({
        kind: 'changed',
        ci: existing.ci,
        name: `${existing.names} ${existing.lastNamePaterno}`.trim(),
        relationship: existing.relationship,
        changes,
        apply,
      });
    }
  }

  result.total = result.changes.length + result.guardians.reduce((n, g) => n + (g.kind === 'added' ? 1 : g.changes.length), 0);
  return result;
}

/** Forma almacenada en `proposedData`: solo lo modificado. */
export function toStoredPatch(diff: DiffResult): Record<string, unknown> {
  return { ...diff.patch, guardians: diff.guardians.map((g) => g.apply) };
}
