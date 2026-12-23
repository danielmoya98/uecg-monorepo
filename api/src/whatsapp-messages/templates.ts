export const KINDS = [
  "CITATION",
  "MEETING",
  "ABSENCES",
  "GRADES",
  "FREE",
] as const;
export type MessageKind = (typeof KINDS)[number];

/** Datos que sirven en cualquier mensaje. */
const COMMON = ["tutor", "estudiante", "curso", "colegio"];
const APPOINTMENT = [...COMMON, "motivo", "fecha", "hora", "lugar"];

export const TEMPLATES: Record<
  MessageKind,
  { label: string; variables: string[]; body: string }
> = {
  CITATION: {
    label: "Citación",
    variables: APPOINTMENT,
    body: "Buen día, {tutor}. Le escribimos de la {colegio}. Le citamos por {estudiante}, de {curso}, el {fecha} a las {hora}, en {lugar}. Motivo: {motivo}. Por favor, confirme su asistencia por este medio. Gracias.",
  },
  MEETING: {
    label: "Reunión de padres",
    variables: APPOINTMENT,
    body: "Buen día, {tutor}. Le escribimos de la {colegio}, como tutor(a) de {estudiante}, de {curso}. Le invitamos a la reunión de padres «{motivo}», el {fecha} a las {hora}, en {lugar}. Por favor, confirme si asistirá. Gracias.",
  },
  ABSENCES: {
    label: "Faltas",
    variables: [...COMMON, "faltas", "fechas"],
    body: "Buen día, {tutor}. Le escribimos de la {colegio}. {estudiante}, de {curso}, tiene {faltas} sin justificar en los últimos 30 días: {fechas}. Por favor, comuníquese con el colegio para informarnos el motivo. Gracias.",
  },
  GRADES: {
    label: "Notas bajas",
    variables: [...COMMON, "materias"],
    body: "Buen día, {tutor}. Le escribimos de la {colegio}. {estudiante}, de {curso}, necesita apoyo en estas materias: {materias}. La nota mínima para aprobar es 51. Le invitamos a conversar con sus docentes. Gracias.",
  },
  FREE: {
    label: "Mensaje libre",
    variables: COMMON,
    body: "Buen día, {tutor}. Le escribimos de la {colegio} por {estudiante}, de {curso}. ",
  },
};

const VARIABLE = /\{([^{}]*)\}/g;

/** Datos escritos en el texto que ese mensaje no conoce: saldrían tal cual, con llaves. */
export const unknownVariables = (kind: MessageKind, body: string) => [
  ...new Set(
    [...body.matchAll(VARIABLE)]
      .filter(([, name]) => !TEMPLATES[kind].variables.includes(name))
      .map(([text]) => text),
  ),
];

/** Llena lo que tenga valor; lo demás (`{tutor}`) queda para quien elige el destinatario. */
export const fill = (body: string, values: Record<string, string>) =>
  body.replace(VARIABLE, (text, name: string) => values[name] ?? text);
