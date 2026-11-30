import type {
  EnrollmentDetails,
  EnrollmentGuardian,
} from "../types/enrollments.types";
import { rudeText } from "@/features/students/lib/rude-catalog";

/**
 * Datos del RUDE listos para imprimir: todo en mayúsculas sin tildes (como pide
 * la ayuda del formulario) y sin valores nulos. La plantilla solo dibuja.
 */

export interface RudeDate {
  day: string;
  month: string;
  year: string;
}

export interface RudePrintGuardian {
  present: boolean;
  ci: string;
  complement: string;
  expedition: string;
  lastNamePaterno: string;
  lastNameMaterno: string;
  names: string;
  language: string;
  occupation: string;
  educationLevel: string;
  birthDate: RudeDate;
  kinship: string;
  jobTitle: string;
  institution: string;
  registeredAt: RudeDate;
}

const EMPTY_DATE: RudeDate = { day: "", month: "", year: "" };

/** Fecha en UTC (las fechas de nacimiento se guardan a medianoche UTC). */
export function splitDate(value: string | Date | null | undefined): RudeDate {
  if (!value) return EMPTY_DATE;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return EMPTY_DATE;
  return {
    day: String(d.getUTCDate()).padStart(2, "0"),
    month: String(d.getUTCMonth() + 1).padStart(2, "0"),
    year: String(d.getUTCFullYear()),
  };
}

const EDUCATION_LABELS: Record<string, string> = {
  NINGUNO: "NINGUNO",
  PRIMARIA: "PRIMARIA",
  SECUNDARIA: "SECUNDARIA",
  TECNICO: "TECNICO",
  UNIVERSITARIO: "UNIVERSITARIO",
};

function toGuardian(
  g: Partial<EnrollmentGuardian> | undefined,
): RudePrintGuardian {
  return {
    present: !!g && !!(g.names || g.ci),
    ci: rudeText(g?.ci),
    complement: rudeText(g?.complement),
    expedition: rudeText(g?.expedition),
    lastNamePaterno: rudeText(g?.lastNamePaterno),
    lastNameMaterno: rudeText(g?.lastNameMaterno),
    names: rudeText(g?.names),
    language: rudeText(g?.language),
    occupation: rudeText(g?.occupation),
    educationLevel: rudeText(
      EDUCATION_LABELS[g?.educationLevel ?? ""] ?? g?.educationLevel,
    ),
    birthDate: splitDate(g?.birthDate),
    kinship: rudeText(g?.kinship),
    jobTitle: rudeText(g?.jobTitle),
    institution: rudeText(g?.institution),
    registeredAt: splitDate(g?.registeredAt),
  };
}

/** 4.1.2: se guarda como lista, pero los expedientes antiguos pueden traer texto separado por comas. */
export function frequentLanguages(value: unknown): [string, string, string] {
  const list = (Array.isArray(value) ? value : String(value ?? "").split(","))
    .map((v) => rudeText(v))
    .filter(Boolean);
  return [list[0] ?? "", list[1] ?? "", list[2] ?? ""];
}

export function buildRudeModel(data: EnrollmentDetails) {
  const s = data.student ?? ({} as NonNullable<EnrollmentDetails["student"]>);
  const r = data.rudeRecord ?? data.rudeData ?? {};
  const guardians = s.guardians ?? [];
  const byRel = (rel: string) => guardians.find((g) => g.relationship === rel);

  const isNational = !s.documentType || s.documentType === "CI";
  const livesAlone = r.livesWith === "SOLO";

  return {
    sieCode: rudeText(data.institution?.rueCode),
    student: {
      lastNamePaterno: rudeText(s.lastNamePaterno),
      lastNameMaterno: rudeText(s.lastNameMaterno),
      names: rudeText(s.names),
      birthCountry: rudeText(s.birthCountry),
      birthDepartment: rudeText(s.birthDepartment?.replace(/_/g, " ")),
      birthProvince: rudeText(s.birthProvince),
      birthLocality: rudeText(s.birthLocality),
      certOficialia: rudeText(s.certOficialia),
      certLibro: rudeText(s.certLibro),
      certPartida: rudeText(s.certPartida),
      certFolio: rudeText(s.certFolio),
      birthDate: splitDate(s.birthDate),
      /** 2.5 solo para nacionales; 2.5.2 para el documento del extranjero. */
      ci: isNational ? rudeText(s.ci) : "",
      complement: isNational ? rudeText(s.complement) : "",
      expedition: isNational ? rudeText(s.expedition) : "",
      foreignDocType: isNational ? "" : (s.documentType ?? ""),
      foreignDocCode: isNational ? "" : rudeText(s.ci),
      rudeCode: rudeText(s.rudeCode ?? data.rudeCode),
      gender: s.gender ?? "",
    },
    rude: r,
    /** 2.10.2 y 2.11 vienen del estudiante. */
    studentRaw: s,
    languages: frequentLanguages(r.frequentLanguages),
    /** Si vive solo(a), la ayuda indica no llenar 5.2 a 5.5. */
    padre: toGuardian(livesAlone ? undefined : byRel("PADRE")),
    madre: toGuardian(livesAlone ? undefined : byRel("MADRE")),
    tutor: toGuardian(livesAlone ? undefined : byRel("TUTOR")),
    tutorExtra: toGuardian(
      livesAlone ? undefined : byRel("TUTOR_EXTRAORDINARIO"),
    ),
  };
}

export type RudeModel = ReturnType<typeof buildRudeModel>;
