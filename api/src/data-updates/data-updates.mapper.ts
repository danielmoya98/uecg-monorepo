/**
 * Mapeo y comparación de datos RUDE (formulario público ⇄ expediente).
 *
 * Una sola fuente de verdad para: qué campos son editables por el tutor, cómo
 * se normalizan para compararlos y cómo se convierten al tipo real de la BD
 * (por ejemplo `water` es Boolean en la BD pero el formulario usa SÍ/NO).
 * El diff se calcula SIEMPRE en el servidor contra el expediente descifrado.
 */

/** `list` = selección múltiple (String[] en la BD; en el formulario, valores separados por coma). */
export type FieldKind = 'text' | 'id' | 'date' | 'gender' | 'bool' | 'list';
export type SectionKey =
  | 'identity'
  | 'special'
  | 'address'
  | 'services'
  | 'work'
  | 'family';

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
  special: 'Discapacidad, aprendizaje y talento',
  address: 'Residencia y contacto',
  services: 'Idioma, salud y servicios',
  work: 'Trabajo, transporte y abandono',
  family: 'Con quién vive',
  guardians: 'Tutores',
};

/** Orden en que el revisor ve las secciones (el mismo del formulario RUDE). */
export const SECTION_ORDER: SectionKey[] = [
  'identity',
  'special',
  'address',
  'services',
  'work',
  'family',
];

const f = (
  key: string,
  label: string,
  section: SectionKey,
  entity: FieldDef['entity'],
  kind: FieldKind,
  encrypted?: boolean,
): FieldDef => ({
  key,
  label,
  section,
  entity,
  kind,
  ...(encrypted ? { encrypted } : {}),
});

/** Todo el RUDE (R.M. 0684/2025) que la familia puede declarar; el código RUDE y el curso no. */
export const FIELDS: FieldDef[] = [
  // II. Datos del estudiante
  f('names', 'Nombres', 'identity', 'student', 'text'),
  f('lastNamePaterno', 'Apellido paterno', 'identity', 'student', 'text'),
  f('lastNameMaterno', 'Apellido materno', 'identity', 'student', 'text'),
  f('documentType', 'Tipo de documento', 'identity', 'student', 'text'),
  f('ci', 'Cédula de identidad', 'identity', 'student', 'id', true),
  f('complement', 'Complemento', 'identity', 'student', 'id'),
  f('expedition', 'Expedido', 'identity', 'student', 'id'),
  f('birthDate', 'Fecha de nacimiento', 'identity', 'student', 'date'),
  f('gender', 'Género', 'identity', 'student', 'gender'),
  f('birthCountry', 'País de nacimiento', 'identity', 'student', 'text'),
  f(
    'birthDepartment',
    'Departamento de nacimiento',
    'identity',
    'student',
    'text',
  ),
  f('birthProvince', 'Provincia de nacimiento', 'identity', 'student', 'text'),
  f('birthLocality', 'Localidad de nacimiento', 'identity', 'student', 'text'),
  f('certOficialia', 'Certificado: Oficialía', 'identity', 'student', 'id'),
  f('certLibro', 'Certificado: Libro', 'identity', 'student', 'id'),
  f('certPartida', 'Certificado: Partida', 'identity', 'student', 'id'),
  f('certFolio', 'Certificado: Folio', 'identity', 'student', 'id'),

  f('hasDisability', 'Presenta discapacidad', 'special', 'student', 'bool'),
  f(
    'disabilityRegistry',
    'Carnet de discapacidad (registro)',
    'special',
    'student',
    'text',
  ),
  f(
    'disabilityCode',
    'N° de carnet de discapacidad',
    'special',
    'student',
    'id',
  ),
  f('disabilityType', 'Tipo de discapacidad', 'special', 'student', 'text'),
  f('disabilityDegree', 'Grado de discapacidad', 'special', 'student', 'text'),
  f(
    'disabilityOrigin',
    'Origen de la discapacidad',
    'special',
    'student',
    'text',
  ),
  f('hasAutism', 'Diagnóstico TEA', 'special', 'student', 'bool'),
  f('autismType', 'Tipo de TEA', 'special', 'student', 'text'),
  f(
    'learningDisabilityStatus',
    'Dificultades de aprendizaje',
    'special',
    'student',
    'text',
  ),
  f(
    'learningDisabilityTypes',
    'Tipo de dificultad de aprendizaje',
    'special',
    'student',
    'list',
  ),
  f(
    'learningSupportLocation',
    'Lugar de apoyo educativo',
    'special',
    'student',
    'list',
  ),
  f(
    'learningSupportOther',
    'Otra institución de apoyo',
    'special',
    'student',
    'text',
  ),
  f(
    'hasExtraordinaryTalent',
    'Talento extraordinario',
    'special',
    'student',
    'bool',
  ),
  f('talentType', 'Tipo de talento', 'special', 'student', 'text'),
  f('talentSpecifics', 'Talento específico', 'special', 'student', 'list'),
  f('talentIQ', 'Coeficiente intelectual', 'special', 'student', 'id'),
  f('talentModality', 'Modalidad de atención', 'special', 'student', 'list'),

  // III. Dirección
  f('department', 'Departamento', 'address', 'rude', 'text'),
  f('province', 'Provincia', 'address', 'rude', 'text'),
  f('municipality', 'Municipio', 'address', 'rude', 'text'),
  f('locality', 'Localidad / Comunidad', 'address', 'rude', 'text'),
  f('zone', 'Zona / Villa', 'address', 'rude', 'text'),
  f('street', 'Avenida / Calle', 'address', 'rude', 'text', true),
  f('houseNumber', 'Nro. de vivienda', 'address', 'rude', 'id'),
  f('cellphone', 'Celular', 'address', 'rude', 'id', true),
  f('phone', 'Teléfono fijo', 'address', 'rude', 'id', true),

  // IV. 4.1 a 4.4
  f('nativeLanguage', 'Idioma de la niñez', 'services', 'rude', 'text'),
  f('frequentLanguages', 'Idiomas frecuentes', 'services', 'rude', 'list'),
  f(
    'culturalIdentity',
    'Autoidentificación cultural',
    'services',
    'rude',
    'text',
  ),
  f(
    'nearestHealthCenter',
    'Centro de salud en la zona',
    'services',
    'rude',
    'bool',
  ),
  f('healthCareLocations', 'Dónde se atendió', 'services', 'rude', 'list'),
  f(
    'healthCenterVisits',
    'Veces que fue al centro de salud',
    'services',
    'rude',
    'text',
  ),
  f('healthInsurance', 'Seguro de salud', 'services', 'rude', 'bool'),
  f('water', 'Agua potable', 'services', 'rude', 'bool'),
  f('bathroom', 'Baño', 'services', 'rude', 'bool'),
  f('sewage', 'Alcantarillado', 'services', 'rude', 'bool'),
  f('electricity', 'Energía eléctrica', 'services', 'rude', 'bool'),
  f('garbage', 'Recojo de basura', 'services', 'rude', 'bool'),
  f('housingType', 'Tipo de vivienda', 'services', 'rude', 'text'),
  f('internetAccess', 'Acceso a internet', 'services', 'rude', 'list'),
  f('internetFrequency', 'Frecuencia de internet', 'services', 'rude', 'text'),

  // IV. 4.5 a 4.7
  f('didWork', 'Trabajó la gestión pasada', 'work', 'rude', 'text'),
  f('workedMonths', 'Meses trabajados', 'work', 'rude', 'list'),
  f('workType', 'Actividad laboral', 'work', 'rude', 'text'),
  f('workTypeOther', 'Otro trabajo', 'work', 'rude', 'text'),
  f('workShift', 'Turnos de trabajo', 'work', 'rude', 'list'),
  f('workFrequency', 'Frecuencia de trabajo', 'work', 'rude', 'text'),
  f('gotPaid', 'Recibió pago', 'work', 'rude', 'text'),
  f('transportType', 'Medio de transporte', 'work', 'rude', 'text'),
  f('transportOther', 'Otro medio de transporte', 'work', 'rude', 'text'),
  f('transportTime', 'Tiempo de traslado', 'work', 'rude', 'text'),
  f('abandonedLastYear', 'Abandonó el año pasado', 'work', 'rude', 'bool'),
  f('abandonReasons', 'Razones de abandono', 'work', 'rude', 'list'),
  f('abandonOther', 'Otra razón de abandono', 'work', 'rude', 'text'),

  // V. 5.1
  f('livesWith', 'Vive habitualmente con', 'family', 'rude', 'text'),
  f('fosterCenterName', 'Centro de acogida', 'family', 'rude', 'text'),
];

export const FIELD_BY_KEY = new Map(FIELDS.map((f) => [f.key, f]));

export interface GuardianFieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  encrypted?: boolean;
}

export const GUARDIAN_FIELDS: GuardianFieldDef[] = [
  { key: 'relationship', label: 'Rol', kind: 'text' },
  { key: 'kinship', label: 'Parentesco', kind: 'text' },
  { key: 'names', label: 'Nombres', kind: 'text' },
  { key: 'lastNamePaterno', label: 'Apellido paterno', kind: 'text' },
  { key: 'lastNameMaterno', label: 'Apellido materno', kind: 'text' },
  { key: 'complement', label: 'Complemento', kind: 'id' },
  { key: 'expedition', label: 'Expedido', kind: 'id' },
  { key: 'phone', label: 'Celular', kind: 'id', encrypted: true },
  { key: 'language', label: 'Idioma frecuente', kind: 'text' },
  { key: 'occupation', label: 'Ocupación', kind: 'text' },
  { key: 'educationLevel', label: 'Grado de instrucción', kind: 'text' },
  { key: 'birthDate', label: 'Fecha de nacimiento', kind: 'date' },
  { key: 'jobTitle', label: 'Cargo', kind: 'text' },
  { key: 'institution', label: 'Institución', kind: 'text' },
  { key: 'registeredAt', label: 'Fecha de registro', kind: 'date' },
];

/** Campos que viven en el vínculo estudiante–tutor (StudentGuardian), no en la persona. */
export const GUARDIAN_LINK_KEYS = new Set([
  'relationship',
  'kinship',
  'registeredAt',
]);

type Decryptor = { decrypt(value: string | null): string | null };

// ─────────────────────────────────────────────────────────────────────────────
// Normalización
// ─────────────────────────────────────────────────────────────────────────────

/** Representación de formulario de un valor de la BD (siempre string). */
export function toFormValue(kind: FieldKind, raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  switch (kind) {
    case 'list':
      return splitList(raw).join(', ');
    case 'date': {
      const d = raw instanceof Date ? raw : new Date(String(raw));
      return Number.isNaN(d.getTime())
        ? String(raw).slice(0, 10)
        : d.toISOString().slice(0, 10);
    }
    case 'bool':
      if (raw === true || raw === 'true' || String(raw).toUpperCase() === 'SI')
        return 'SI';
      if (
        raw === false ||
        raw === 'false' ||
        String(raw).toUpperCase() === 'NO'
      )
        return 'NO';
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
  if (kind === 'list')
    return splitList(v)
      .map((x) => x.toUpperCase())
      .sort()
      .join(',');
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
export function toDbValue(
  kind: FieldKind,
  value: string,
): string | boolean | Date | string[] {
  switch (kind) {
    case 'bool':
      return toFormValue('bool', value) === 'SI';
    case 'date':
      return new Date(`${toFormValue('date', value)}T00:00:00.000Z`);
    case 'gender':
      return toFormValue('gender', value);
    case 'id':
      return value.trim().replace(/\s+/g, ' ');
    case 'list':
      return splitList(value) as unknown as string;
    default:
      return value.trim();
  }
}

/** Lista desde un arreglo o desde texto separado por comas, sin vacíos. */
export function splitList(raw: unknown): string[] {
  const items = Array.isArray(raw) ? raw : String(raw ?? '').split(',');
  return items.map((x) => String(x ?? '').trim()).filter(Boolean);
}

export function guardianKey(ci: unknown): string {
  return String(ci ?? '')
    .replace(/[^0-9A-Za-z]/g, '')
    .toUpperCase();
}

// ─────────────────────────────────────────────────────────────────────────────
// Instantánea del expediente actual (descifrada)
// ─────────────────────────────────────────────────────────────────────────────

export type GuardianSnapshot = Record<string, string> & {
  ci: string;
  relationship: string;
};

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

  const guardians: GuardianSnapshot[] = (student?.guardians ?? []).map(
    (link: any) => {
      const g = link.guardian ?? {};
      const dec = (v: string | null | undefined) =>
        v ? (enc.decrypt(String(v)) ?? '') : '';
      const snap: GuardianSnapshot = {
        ci: toFormValue('id', dec(g.ci)),
        relationship: '',
      };
      for (const def of GUARDIAN_FIELDS) {
        const raw = GUARDIAN_LINK_KEYS.has(def.key)
          ? link[def.key]
          : g[def.key];
        snap[def.key] = toFormValue(def.kind, def.encrypted ? dec(raw) : raw);
      }
      return snap;
    },
  );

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
  changes: Array<{
    key: string;
    label: string;
    from: string | null;
    to: string | null;
  }>;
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
export function computeDiff(
  current: CurrentSnapshot,
  proposed: any,
): DiffResult {
  const result: DiffResult = {
    changes: [],
    patch: {},
    guardians: [],
    total: 0,
    errors: [],
  };
  const src = proposed && typeof proposed === 'object' ? proposed : {};

  for (const def of FIELDS) {
    const rawProposed = src[def.key];
    if (rawProposed === undefined || rawProposed === null) continue;
    const isList = def.kind === 'list' && Array.isArray(rawProposed);
    if (
      !isList &&
      typeof rawProposed !== 'string' &&
      typeof rawProposed !== 'boolean' &&
      typeof rawProposed !== 'number'
    )
      continue;

    const proposedForm = toFormValue(def.kind, rawProposed);
    const currentForm = current.fields[def.key] ?? '';
    const proposedCanon = canon(def.kind, proposedForm);
    const currentCanon = canon(def.kind, currentForm);

    if (!proposedCanon) continue; // no se puede vaciar
    if (proposedCanon === currentCanon) continue;

    // Validaciones de formato
    if (def.kind === 'date') {
      const d = new Date(`${proposedForm}T00:00:00.000Z`);
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(proposedForm) ||
        Number.isNaN(d.getTime())
      ) {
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
    if (
      (def.key === 'cellphone' || def.key === 'phone') &&
      !PHONE_REGEX.test(proposedForm)
    ) {
      result.errors.push(`El campo "${def.label}" no tiene un formato válido.`);
      continue;
    }
    if (
      def.kind === 'gender' &&
      !['MASCULINO', 'FEMENINO'].includes(proposedCanon)
    ) {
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
    result.patch[def.key] =
      def.kind === 'gender' ? proposedCanon : proposedForm.trim();
    // Los valores de catálogo (selects) se guardan en mayúsculas, como en la inscripción.
    if (def.kind === 'list')
      result.patch[def.key] = splitList(proposedForm)
        .map((x) => x.toUpperCase())
        .join(', ');
  }

  // ── Tutores ────────────────────────────────────────────────────────────────
  const list: any[] = Array.isArray(src.guardians) ? src.guardians : [];
  const seen = new Set<string>();

  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const g: Record<string, string> = {};
    for (const key of ['ci', ...GUARDIAN_FIELDS.map((d) => d.key)]) {
      g[key] = typeof raw[key] === 'string' ? raw[key].trim() : '';
    }

    const isBlank = Object.values(g).every(
      (v) => !v || ['PADRE', 'MADRE', 'TUTOR'].includes(v),
    );
    if (isBlank) continue; // fila vacía de la plantilla

    const label =
      `${g.names} ${g.lastNamePaterno}`.trim() || 'Tutor sin nombre';
    if (!g.ci) {
      result.errors.push(`El tutor "${label}" necesita su C.I.`);
      continue;
    }
    if (!CI_REGEX.test(g.ci.replace(/\s+/g, ''))) {
      result.errors.push(
        `El C.I. del tutor "${label}" no tiene un formato válido.`,
      );
      continue;
    }
    if (g.phone && !PHONE_REGEX.test(g.phone)) {
      result.errors.push(
        `El celular del tutor "${label}" no tiene un formato válido.`,
      );
      continue;
    }

    const badDate = (['birthDate', 'registeredAt'] as const).find((k) => {
      if (!g[k]) return false;
      const d = new Date(`${toFormValue('date', g[k])}T00:00:00.000Z`);
      return (
        Number.isNaN(d.getTime()) ||
        d.getTime() > Date.now() ||
        d.getUTCFullYear() < 1900
      );
    });
    if (badDate) {
      result.errors.push(`Una fecha del tutor "${label}" no es válida.`);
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
      const changes: GuardianChange['changes'] = [
        { key: 'ci', label: 'C.I.', from: null, to: g.ci },
      ];
      for (const def of GUARDIAN_FIELDS) {
        if (g[def.key]) {
          apply[def.key] = g[def.key];
          changes.push({
            key: def.key,
            label: def.label,
            from: null,
            to: displayValue(def.kind, g[def.key]),
          });
        }
      }
      result.guardians.push({
        kind: 'added',
        ci: g.ci,
        name: label,
        relationship: g.relationship || 'TUTOR',
        changes,
        apply,
      });
      continue;
    }

    const apply: Record<string, string> = { ci: g.ci };
    const changes: GuardianChange['changes'] = [];
    for (const def of GUARDIAN_FIELDS) {
      const next = g[def.key];
      const prev = existing[def.key] ?? '';
      if (!next) continue; // no se puede vaciar
      if (canon(def.kind, next) === canon(def.kind, prev)) continue;
      apply[def.key] = next;
      changes.push({
        key: def.key,
        label: def.label,
        from: displayValue(def.kind, prev),
        to: displayValue(def.kind, next),
      });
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

  result.total =
    result.changes.length +
    result.guardians.reduce(
      (n, g) => n + (g.kind === 'added' ? 1 : g.changes.length),
      0,
    );
  return result;
}

/** Forma almacenada en `proposedData`: solo lo modificado. */
export function toStoredPatch(diff: DiffResult): Record<string, unknown> {
  return { ...diff.patch, guardians: diff.guardians.map((g) => g.apply) };
}
