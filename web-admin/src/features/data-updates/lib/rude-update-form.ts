import type { RudeFormValues } from "@/features/students/api/student.schema";
import type { PublicRudeForm, RudeGuardianForm } from "../types/data-updates.types";

/**
 * Conversión entre el expediente que envía la API (todo texto: SI/NO, listas
 * separadas por coma) y los valores de los pasos de inscripción (casillas
 * booleanas y listas). Debe coincidir con `FIELDS` de data-updates.mapper (API).
 */

/** Casillas Sí/No. */
export const BOOL_KEYS = [
  "hasDisability",
  "hasAutism",
  "hasExtraordinaryTalent",
  "nearestHealthCenter",
  "healthInsurance",
  "water",
  "bathroom",
  "sewage",
  "electricity",
  "garbage",
  "abandonedLastYear",
] as const;

/** Selección múltiple (grupos de casillas). `frequentLanguages` se edita como texto. */
export const LIST_KEYS = [
  "learningDisabilityTypes",
  "learningSupportLocation",
  "talentSpecifics",
  "talentModality",
  "healthCareLocations",
  "internetAccess",
  "workedMonths",
  "workShift",
  "abandonReasons",
] as const;

const GUARDIAN_KEYS: (keyof RudeGuardianForm)[] = [
  "relationship",
  "kinship",
  "ci",
  "complement",
  "expedition",
  "names",
  "lastNamePaterno",
  "lastNameMaterno",
  "phone",
  "language",
  "occupation",
  "educationLevel",
  "birthDate",
  "jobTitle",
  "institution",
  "registeredAt",
];

const isBool = (k: string) => (BOOL_KEYS as readonly string[]).includes(k);
const isList = (k: string) => (LIST_KEYS as readonly string[]).includes(k);

export function splitList(value: unknown): string[] {
  const items = Array.isArray(value) ? value : String(value ?? "").split(",");
  return items.map((v) => String(v ?? "").trim()).filter(Boolean);
}

/** Expediente (API) → valores del formulario. */
export function snapshotToForm(snapshot: Partial<PublicRudeForm>): RudeFormValues {
  const { guardians = [], ...fields } = snapshot;
  const values: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(fields)) {
    if (isBool(key)) values[key] = String(raw ?? "").toUpperCase() === "SI";
    else if (isList(key)) values[key] = splitList(raw);
    else values[key] = raw ?? "";
  }
  for (const key of [...BOOL_KEYS]) values[key] ??= false;
  for (const key of [...LIST_KEYS]) values[key] ??= [];
  values.guardians = guardians.map((g) =>
    Object.fromEntries(GUARDIAN_KEYS.map((k) => [k, g[k] ?? ""])),
  );
  return values as unknown as RudeFormValues;
}

function same(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) || Array.isArray(b)) {
    return splitList(a).sort().join("|") === splitList(b).sort().join("|");
  }
  return String(a ?? "").trim() === String(b ?? "").trim();
}

const isBlankGuardian = (g: Record<string, unknown>) =>
  GUARDIAN_KEYS.filter((k) => k !== "relationship").every((k) => !String(g[k] ?? "").trim());

/**
 * Lo que se envía a revisión: SOLO los campos que la familia cambió (una casilla
 * sin tocar no se manda, así no aparece como «NO» un dato desconocido) y los
 * tutores (todos los que tienen datos) solo si alguno cambió. `null` = no hay cambios.
 *
 * `touched` (claves de `formState.dirtyFields`): si se pasa, solo se consideran
 * esos campos. Un `<select>` sin dato en el expediente muestra su primera opción
 * y RHF la toma como valor; sin este filtro se enviaría como si la familia la
 * hubiera elegido.
 */
export function buildProposed(
  initial: RudeFormValues,
  current: RudeFormValues,
  touched?: ReadonlySet<string>,
): PublicRudeForm | null {
  const init = initial as unknown as Record<string, unknown>;
  const curr = current as unknown as Record<string, unknown>;
  const proposed: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(curr)) {
    if (key === "guardians" || (touched && !touched.has(key))) continue;
    if (same(value, init[key])) continue;
    proposed[key] = isBool(key) ? (value ? "SI" : "NO") : isList(key) ? splitList(value) : value;
  }

  const toRows = (list: unknown) =>
    ((list as Record<string, unknown>[] | undefined) ?? [])
      .filter((g) => !isBlankGuardian(g))
      .map((g) => Object.fromEntries(GUARDIAN_KEYS.map((k) => [k, String(g[k] ?? "").trim()])));
  const guardians = toRows(curr.guardians);
  const guardiansChanged =
    (!touched || touched.has("guardians")) && JSON.stringify(guardians) !== JSON.stringify(toRows(init.guardians));

  if (Object.keys(proposed).length === 0 && !guardiansChanged) return null;
  if (guardiansChanged) proposed.guardians = guardians;
  return proposed as PublicRudeForm;
}
