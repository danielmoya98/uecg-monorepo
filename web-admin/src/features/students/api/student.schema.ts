import * as z from "zod";
import {
  CI_MESSAGE,
  CI_PATTERN,
  PERSON_NAME_MESSAGE,
  PERSON_NAME_PATTERN,
  PHONE_MESSAGE,
  PHONE_PATTERN,
} from "@/shared/lib/field-formats";

const requiredString = z.string("Obligatorio").trim().min(1, "Obligatorio");

/** Formato que solo se exige si hay algo escrito (el vacío lo resuelve «Obligatorio»). */
const format = (pattern: RegExp, message: string) =>
  [(v: string) => !v.trim() || pattern.test(v.trim()), message] as const;
const personName = format(PERSON_NAME_PATTERN, PERSON_NAME_MESSAGE);
const ciFormat = format(CI_PATTERN, CI_MESSAGE);
const phoneFormat = format(PHONE_PATTERN, PHONE_MESSAGE);

const todayIso = () => new Date().toLocaleDateString("en-CA");

// ✅ FIX: nunca devuelve undefined
const optionalString = z.string().optional().default("");

const optionalArray = z.array(z.string()).optional().default([]);

export const rudeSchema = z
  .object({
    // --- DATOS INSTITUCIONALES ---
    enrollmentType: z.enum(["NUEVO", "ANTIGUO", "TRASPASO", "EXTRANJERO"]),

    rudeCode: optionalString,
    classroomId: requiredString,

    // --- ESTUDIANTE ---
    names: requiredString.refine(...personName),
    lastNamePaterno: requiredString.refine(...personName),
    lastNameMaterno: optionalString.refine(...personName),

    // --- NACIMIENTO ---
    birthCountry: z.string().default("BOLIVIA"),
    birthDepartment: optionalString,
    birthProvince: optionalString,
    birthLocality: optionalString,
    birthDate: requiredString.refine((v) => v.slice(0, 10) <= todayIso(), "No puede ser una fecha futura"),

    // --- CERTIFICADO ---
    certOficialia: optionalString,
    certLibro: optionalString,
    certPartida: optionalString,
    certFolio: optionalString,

    // --- IDENTIFICACIÓN ---
    documentType: z.string().default("CI"),
    ci: optionalString.refine(...ciFormat),
    complement: optionalString,
    expedition: optionalString,
    gender: z.enum(["MASCULINO", "FEMENINO"]),

    // --- DISCAPACIDAD ---
    hasDisability: z.boolean().default(false),
    disabilityRegistry: optionalString,
    disabilityCode: optionalString,
    disabilityType: optionalString,
    disabilityDegree: optionalString,
    disabilityOrigin: optionalString,

    // --- TEA ---
    hasAutism: z.boolean().default(false),
    autismType: optionalString,

    // --- APRENDIZAJE ---
    learningDisabilityStatus: z.enum(["DIAGNOSTICO", "INFORME", "SIN_DIAGNOSTICO", "NO"]).default("NO"),
    learningDisabilityTypes: optionalArray,
    learningSupportLocation: optionalArray,
    learningSupportOther: optionalString,

    // --- TALENTO ---
    hasExtraordinaryTalent: z.boolean().default(false),
    talentType: optionalString,
    talentSpecifics: optionalArray,
    talentIQ: optionalString,
    talentModality: optionalArray,

    // --- DIRECCIÓN ---
    department: requiredString,
    province: requiredString,
    municipality: requiredString,
    locality: optionalString,
    zone: optionalString,
    street: requiredString,
    houseNumber: optionalString,
    phone: optionalString.refine(...phoneFormat),
    cellphone: requiredString.refine(...phoneFormat),

    // --- SOCIOECONÓMICO ---
    nativeLanguage: requiredString,
    frequentLanguages: optionalString,
    culturalIdentity: optionalString,

    nearestHealthCenter: z.boolean().default(false),
    healthCareLocations: optionalArray,
    healthCenterVisits: optionalString,
    healthInsurance: z.boolean().default(false),

    water: z.boolean().default(false),
    bathroom: z.boolean().default(false),
    sewage: z.boolean().default(false),
    electricity: z.boolean().default(false),
    garbage: z.boolean().default(false),
    housingType: optionalString,

    internetAccess: optionalArray,
    internetFrequency: optionalString,

    // --- TRABAJO ---
    didWork: z.string().default("NO"),
    workedMonths: optionalArray,
    workType: optionalString,
    workTypeOther: optionalString,
    workShift: optionalArray,
    workFrequency: optionalString,
    gotPaid: optionalString,

    transportType: requiredString,
    transportTime: requiredString,
    transportOther: optionalString,

    abandonedLastYear: z.boolean().default(false),
    abandonReasons: optionalArray,
    abandonOther: optionalString,

    // --- VIVE CON ---
    livesWith: requiredString,
    fosterCenterName: optionalString,

    // --- TUTORES ---
    guardians: z
      .array(
        z.object({
          relationship: z.enum(["PADRE", "MADRE", "TUTOR", "TUTOR_EXTRAORDINARIO"]),
          ci: requiredString.refine(...ciFormat),
          complement: optionalString,
          expedition: optionalString,
          lastNamePaterno: requiredString.refine(...personName),
          lastNameMaterno: optionalString.refine(...personName),
          names: requiredString.refine(...personName),
          language: optionalString,
          occupation: optionalString,
          educationLevel: optionalString,
          birthDate: optionalString,
          phone: requiredString.refine(...phoneFormat),
          jobTitle: optionalString,
          institution: optionalString,
          kinship: optionalString,
          registeredAt: optionalString,
        })
      )
      .min(1, "Debe registrar al menos un tutor"),
  })
  .superRefine((data, ctx) => {
    if (["TRASPASO", "ANTIGUO"].includes(data.enrollmentType)) {
      if (!data.rudeCode.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Obligatorio para ${data.enrollmentType.toLowerCase()}`,
          path: ["rudeCode"],
        });
      }
    }

    if (data.hasDisability) {
      if (!data.disabilityCode.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Ingrese Nro de Carnet",
          path: ["disabilityCode"],
        });
      }
      if (!data.disabilityType) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Seleccione el tipo", path: ["disabilityType"] });
      }
    }

    if (data.birthCountry === "BOLIVIA" && !data.birthDepartment.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Obligatorio", path: ["birthDepartment"] });
    }

    if (data.hasAutism && !data.autismType) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Seleccione TEA", path: ["autismType"] });
    }

    if (data.learningDisabilityStatus !== "NO" && data.learningDisabilityTypes.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Seleccione al menos una dificultad",
        path: ["learningDisabilityTypes"],
      });
    }

    if (data.hasExtraordinaryTalent) {
      if (!data.talentType) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Seleccione talento", path: ["talentType"] });
      }
      if (!data.talentIQ.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "CI obligatorio", path: ["talentIQ"] });
      }
    }

    if (data.didWork === "SI" && !data.workType) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Especifique actividad", path: ["workType"] });
    }

    if (data.abandonedLastYear && data.abandonReasons.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Indique una razón",
        path: ["abandonReasons"],
      });
    }
  });

// 1. Tipo para React Hook Form (El Input que permite undefined)
export type RudeFormValues = z.input<typeof rudeSchema>;

// 2. Tipo estricto para tu Servicio/API (El Output limpio sin undefined)
export type RudePayload = z.infer<typeof rudeSchema>;

/**
 * Valores iniciales de una ficha nueva. Todo campo empieza con un valor: con uno sin definir,
 * zod corta antes de las reglas que cruzan campos (departamento de nacimiento, discapacidad…)
 * y esos obligatorios recién aparecían al enviar la ficha completa.
 */
export const RUDE_DEFAULTS: RudeFormValues = {
  enrollmentType: "NUEVO",
  gender: "MASCULINO",
  rudeCode: "",
  classroomId: "",
  names: "",
  lastNamePaterno: "",
  lastNameMaterno: "",
  birthCountry: "BOLIVIA",
  birthDepartment: "",
  birthDate: "",
  documentType: "CI",
  ci: "",
  hasDisability: false,
  disabilityRegistry: "",
  disabilityCode: "",
  disabilityType: "",
  disabilityOrigin: "",
  hasAutism: false,
  autismType: "",
  learningDisabilityStatus: "NO",
  learningDisabilityTypes: [],
  learningSupportLocation: [],
  hasExtraordinaryTalent: false,
  talentType: "",
  talentSpecifics: [],
  talentIQ: "",
  talentModality: [],
  department: "",
  province: "",
  municipality: "",
  street: "",
  cellphone: "",
  nativeLanguage: "",
  healthCareLocations: [],
  healthCenterVisits: "",
  internetAccess: [],
  internetFrequency: "",
  didWork: "NO",
  workedMonths: [],
  workType: "",
  workShift: [],
  transportType: "",
  transportTime: "",
  abandonedLastYear: false,
  abandonReasons: [],
  livesWith: "",
  guardians: [{ ci: "", names: "", lastNamePaterno: "", relationship: "PADRE", phone: "" }],
};

/** Qué se valida al pulsar «Siguiente» en cada paso (incluye lo que depende de otra respuesta). */
export const RUDE_STEP_FIELDS: Record<number, (keyof RudeFormValues)[]> = {
  1: [
    "names", "lastNamePaterno", "lastNameMaterno", "birthDate", "gender", "birthCountry", "birthDepartment",
    "documentType", "ci", "disabilityCode", "disabilityType", "autismType", "learningDisabilityTypes",
    "talentType", "talentIQ",
  ],
  2: [
    "department", "province", "municipality", "street", "phone", "cellphone", "nativeLanguage",
    "transportType", "transportTime", "workType", "abandonReasons",
  ],
  3: ["livesWith", "guardians"],
  4: ["classroomId", "enrollmentType", "rudeCode"],
};

/** Paso donde está el primer campo con error (para llevar ahí a quien intenta enviar). */
export const stepWithError = (errors: object): number | null =>
  [1, 2, 3, 4].find((step) => RUDE_STEP_FIELDS[step].some((f) => f in errors)) ?? null;
