/**
 * Catálogo de opciones del RUDE oficial (Resolución Ministerial N° 0684/2025).
 *
 * Una sola fuente de verdad para los formularios de inscripción y para el PDF
 * impreso: el valor guardado en la BD y el rótulo tal como aparece en el
 * formulario del Ministerio. Los valores antiguos se conservan para no romper
 * expedientes existentes.
 */

export interface RudeOption {
  value: string;
  label: string;
}

/** 2.5.1 Solo para extranjeros: tipo de documento presentado. */
export const FOREIGN_DOCUMENTS: RudeOption[] = [
  { value: "DNI", label: "Documento Nacional de Identidad (DNI)" },
  { value: "PASAPORTE", label: "Pasaporte" },
  { value: "CI_EXTRANJERO", label: "Cédula de Identidad de Extranjero" },
  { value: "DECLARACION_JURADA", label: "Declaración Jurada de Buena Fe" },
  { value: "CI_DIPLOMATICO", label: "Cédula de Identidad de Diplomático" },
  { value: "CERTIFICADO_NACIMIENTO", label: "Certificado de Nacimiento" },
];

/** 2.8.2 Tipos de discapacidad, con los grados que el formulario ofrece en cada columna. */
export const DISABILITY_TYPES: {
  value: string;
  label: string;
  degrees: RudeOption[];
}[] = (() => {
  const general: RudeOption[] = [
    { value: "LEVE", label: "Leve" },
    { value: "MODERADO", label: "Moderado" },
    { value: "GRAVE", label: "Grave" },
    { value: "MUY_GRAVE", label: "Muy Grave" },
  ];
  return [
    { value: "AUDITIVA", label: "Auditiva", degrees: general },
    {
      value: "VISUAL",
      label: "Visual",
      degrees: [
        { value: "CEGUERA_TOTAL", label: "Ceguera total" },
        { value: "BAJA_VISION", label: "Baja Visión" },
      ],
    },
    { value: "INTELECTUAL", label: "Intelectual", degrees: general },
    { value: "FISICA_MOTORA", label: "Física-Motora", degrees: general },
    { value: "MENTAL_PSIQUICA", label: "Mental o Psíquica", degrees: general },
    { value: "MULTIPLE", label: "Múltiple", degrees: general },
  ];
})();

export function degreesFor(type: string | null | undefined): RudeOption[] {
  return (
    DISABILITY_TYPES.find((t) => t.value === type)?.degrees ??
    DISABILITY_TYPES[0].degrees
  );
}

/** 2.11.1 Talento extraordinario específico. */
export const TALENT_SPECIFICS: RudeOption[] = [
  { value: "ARTISTICO", label: "Artístico" },
  { value: "HUMANISTICO", label: "Humanístico" },
  { value: "MUSICAL", label: "Musical" },
  { value: "DEPORTIVO", label: "Deportivo" },
  { value: "CIENTIFICO", label: "Científico Tecnológico" },
];

/** 2.11.2 Modalidad educativa del Centro de Educación Especial. */
export const TALENT_MODALITY_DIRECT: RudeOption[] = [
  { value: "TUTORIA_EXTRA", label: "Tutorías extra curric." },
  { value: "ACCIONES_COMPLEMENTARIAS", label: "Acciones complementarias" },
  { value: "ESCUELAS_MENTORAS", label: "Esc. Mentoras" },
  { value: "PRACTICAS_VOLUNTARIADO", label: "Práct. o volunt." },
];
export const TALENT_MODALITY_INDIRECT: RudeOption[] = [
  { value: "ORIENTACION_PRECOZ", label: "Orientación precoz" },
  { value: "ADAPTACION_CURRICULAR", label: "Adaptaciones curriculares" },
  { value: "ACELERACION", label: "Aceleración educativa" },
  { value: "OTROS", label: "Otros" },
];

/** 4.1.3 Naciones y Pueblos Indígena Originario Campesinos o Afroboliviano (orden del formulario). */
export const NATIONS: RudeOption[] = [
  "Ninguno",
  "Afroboliviano",
  "Araona",
  "Aymara",
  "Ayoreo",
  "Baures",
  "Canichana",
  "Cabineño",
  "Cayubaba",
  "Chácobo",
  "Chimán",
  "Chiquitano",
  "Ese ejja",
  "Guaraní",
  "Guarasug'we",
  "Gwarayu",
  "Itonama",
  "Kallawaya",
  "Leco",
  "Machineri",
  "Maropa",
  "Mojos-Ignaciano",
  "Mojeño-Trinitario",
  "More",
  "Moseten",
  "Movima",
  "Pacawara",
  "Pukina",
  "Quechua",
  "Siriono",
  "Tacana",
  "Tapiete",
  "Toromona",
  "Uru-Chipaya",
  "Weenhayek",
  "Yaminahua",
  "Yuki",
  "Yuracare",
].map((label) => ({ value: rudeCode(label), label }));

/** 4.5.2 Actividad laboral (COMERCIO, HOGAR y TRANSPORTE son los valores históricos). */
export const WORK_TYPES: RudeOption[] = [
  { value: "AGRICULTURA", label: "Agricultura" },
  { value: "GANADERIA_PESCA", label: "Ganadería o pesca" },
  { value: "MINERIA", label: "Minería" },
  { value: "CONSTRUCCION", label: "Construcción" },
  { value: "ZAFRA", label: "Zafra" },
  { value: "VENDEDOR_DEPENDIENTE", label: "Vendedor dependiente" },
  { value: "COMERCIO", label: "Vendedor por cuenta propia" },
  { value: "TRANSPORTE", label: "Transporte o mecánica" },
  { value: "LUSTRABOTAS", label: "Lustrabotas" },
  { value: "HOGAR", label: "Trabajador(a) del hogar o niñero(a)" },
  {
    value: "AYUDANTE_AGRO",
    label: "Ayudante familiar o comunitario en agricultura o ganadería o pesca",
  },
  {
    value: "AYUDANTE_COMERCIO",
    label: "Ayudante en el hogar en comercio o ventas",
  },
  { value: "OTRO", label: "Otro trabajo (especifique)" },
];

/** 4.7.2 Razones de abandono escolar. */
export const ABANDON_REASONS: RudeOption[] = [
  {
    value: "AYUDA_PADRES",
    label: "Tuvo que ayudar a sus padres en su trabajo",
  },
  { value: "TRABAJO", label: "Tuvo trabajo remunerado" },
  { value: "DINERO", label: "Falta de dinero" },
  { value: "EDAD", label: "Edad temprana (precocidad) / edad tardía (rezago)" },
  { value: "LEJANIA", label: "La Unidad Educativa estaba muy lejos" },
  {
    value: "LABORES_CASA",
    label: "Labores de casa/cuidado de miembros del hogar",
  },
  { value: "EMBARAZO", label: "Embarazo o paternidad" },
  { value: "SALUD", label: "Por enfermedad/accidente/discapacidad" },
  { value: "VIAJE", label: "Viaje o traslado" },
  { value: "FALTA_INTERES", label: "Falta de interés" },
  { value: "VIOLENCIA_FISICA", label: "Violencia física" },
  { value: "VIOLENCIA_PSICOLOGICA", label: "Violencia psicológica" },
  { value: "VIOLENCIA_SEXUAL", label: "Violencia sexual" },
  { value: "OTRA", label: "Otra (especifique)" },
];

/** Mayúsculas sin tildes ni signos: la forma que pide la ayuda del formulario (2.1). */
export function rudeText(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
}

function rudeCode(label: string): string {
  return rudeText(label)
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}
