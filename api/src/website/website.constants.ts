/**
 * Sitio web público (landing). Cada sección se guarda como un documento JSON
 * validado por su DTO. Lo que aún no se editó desde el panel sale de
 * WEBSITE_DEFAULTS (el mismo contenido provisional que trae la landing).
 */
export const WEBSITE_SECTIONS = [
  'contact',
  'history',
  'notices',
  'activities',
  'achievements',
  'testimonials',
  'calendar',
  'admissions',
  'photos',
] as const;
export type WebsiteSectionKey = (typeof WEBSITE_SECTIONS)[number];

/**
 * Fotos de muestra que trae la landing (landing/src/assets/photos/<id>.webp). Se suman a las que
 * sube el colegio. En ninguna se reconoce el rostro de estudiantes ni de familiares.
 */
export const WEBSITE_PHOTOS = [
  { id: 'colegio-aerea', label: 'Vista aérea del colegio' },
  { id: 'primaria', label: 'Aula de primaria' },
  { id: 'secundaria', label: 'Aula de secundaria' },
  { id: 'reunion', label: 'Aula para reuniones' },
  { id: 'director', label: 'Retrato de Dirección' },
  { id: 'docente-2', label: 'Docente en la pizarra' },
  { id: 'docente-3', label: 'Portería con QR' },
  { id: 'deportes', label: 'Deportes' },
  { id: 'huerto', label: 'Huerto 1' },
  { id: 'huerto-3', label: 'Huerto 2' },
  { id: 'danza', label: 'Danza' },
  { id: 'utiles', label: 'Feria de ciencias' },
  { id: 'arte', label: 'Artes plásticas 1' },
  { id: 'arte-2', label: 'Artes plásticas 2' },
  { id: 'arte-3', label: 'Artes plásticas 3' },
  { id: 'lectura', label: 'Lectura' },
] as const;
export const WEBSITE_PHOTO_IDS: string[] = WEBSITE_PHOTOS.map((p) => p.id);

/** Lugares fijos de la landing que llevan foto, en el orden en que aparecen. */
export const WEBSITE_SPOTS = [
  { id: 'aerea', label: 'Foto ancha del colegio', photo: 'colegio-aerea' },
  { id: 'direccion', label: 'Mensaje de la Dirección', photo: 'director' },
  { id: 'docentesPrimaria', label: 'Docentes de primaria', photo: 'lectura' },
  { id: 'docentesSecundaria', label: 'Docentes de secundaria', photo: 'docente-2' },
  { id: 'porteria', label: 'Regencia y portería', photo: 'docente-3' },
  { id: 'primaria', label: 'Nivel primaria', photo: 'primaria' },
  { id: 'secundaria', label: 'Nivel secundaria', photo: 'secundaria' },
  { id: 'recreo', label: 'Recreo («Un día en el colegio»)', photo: 'deportes' },
  { id: 'aula', label: 'Foto grande de «Más allá del aula»', photo: 'primaria' },
] as const;

/** Avatares 3D de la app (landing/public/avatars/<id>.svg) para los testimonios. */
export const WEBSITE_AVATARS = [
  { id: 'woman', label: 'Mamá' },
  { id: 'man', label: 'Papá' },
  { id: 'guardian', label: 'Tutora' },
  { id: 'teacher', label: 'Docente' },
  { id: 'student', label: 'Estudiante' },
  { id: 'girl', label: 'Niña' },
  { id: 'boy', label: 'Niño' },
] as const;
export const WEBSITE_AVATAR_IDS: string[] = WEBSITE_AVATARS.map((a) => a.id);

export const WEBSITE_LIMITS = {
  history: 12,
  notices: 12,
  activities: 12,
  achievements: 12,
  testimonials: 6,
  calendarDates: 20,
  admissionRequirements: 6,
  admissionSteps: 6,
  /** Fotos extra del visor de cada actividad. */
  activityPhotos: 8,
  /** Fotos subidas por el colegio. */
  uploadedPhotos: 60,
} as const;

// Contenido provisional (igual al de landing/src/data/site.ts).
export const WEBSITE_DEFAULTS: Record<WebsiteSectionKey, unknown> = {
  contact: { whatsapp: '59170000000', days: 'Lunes a viernes', hours: '8:00 a 12:00' },
  history: {
    // Los hitos reales los carga Dirección desde el panel.
    items: [
      { year: '2022', title: 'Abrimos las puertas', text: 'Empezamos a enseñar primaria y secundaria en Molle Molle.' },
      { year: '2025', title: 'Primeros logros', text: 'Nuestros estudiantes llegan a la etapa distrital de la Olimpiada Científica.' },
      { year: '2026', title: 'El colegio en el celular', text: 'Asistencia, notas y avisos llegan a cada familia desde la app.' },
    ],
  },
  notices: {
    items: [
      {
        date: '2026-11-28',
        tag: 'Boletines',
        title: 'Entrega de boletines del tercer trimestre',
        text: 'Los boletines se entregan a cada familia en reunión con el asesor de curso. Revisa el día y la hora en la app.',
        photo: 'reunion',
      },
      {
        date: '2026-11-14',
        tag: 'Actividad',
        title: 'Feria de ciencias abierta a las familias',
        text: 'Los cursos de secundaria presentan sus proyectos en el patio. Están invitadas todas las familias.',
        photo: 'utiles',
      },
      {
        date: '2026-10-30',
        tag: 'App del colegio',
        title: 'Pases de salida desde la app',
        text: 'Si otra persona recogerá a tu hijo, autorízala desde la app antes de la salida. Portería verifica el pase.',
        photo: null,
      },
    ],
  },
  activities: {
    items: [
      { photo: 'deportes', title: 'Campeonato intercursos', when: 'Cada trimestre', text: 'Fútbol de salón y vóley entre cursos, con la barra de las familias.' },
      { photo: 'huerto', photos: ['huerto-3'], title: 'Huerto escolar', when: 'Todo el año', text: 'Cada curso cuida su parcela y aprende de dónde viene lo que come.' },
      { photo: 'danza', title: 'Entrada folklórica estudiantil', when: 'Septiembre', text: 'Ensayamos semanas para bailar por las calles de Sucre.' },
      { photo: 'utiles', title: 'Feria de ciencias', when: 'Octubre', text: 'Proyectos de los estudiantes abiertos a las familias del barrio.' },
      { photo: 'arte', photos: ['arte-2', 'arte-3'], title: 'Taller de artes plásticas', when: 'Después de clases', text: 'Pintura y murales para los pasillos del colegio.' },
      { photo: 'lectura', title: 'Hora de lectura', when: 'Cada semana', text: 'Un libro por mes y una ronda para contarlo en voz alta.' },
    ],
  },
  achievements: {
    items: [
      { year: '2025', text: 'Estudiantes en la etapa distrital de la Olimpiada Científica Estudiantil Plurinacional.' },
      { year: '2025', text: 'Segundo lugar en el campeonato distrital de fútbol de salón, categoría menores.' },
      { year: '2026', text: 'Primera gestión con asistencia, notas y salidas registradas en el sistema del colegio.' },
    ],
  },
  testimonials: {
    items: [
      {
        quote: 'Antes me enteraba de las faltas en la reunión de padres. Ahora me llega el aviso esa misma mañana y puedo llamar a mi hijo.',
        name: 'Rosa',
        who: 'Mamá de un estudiante de 2.º de secundaria',
        avatar: 'woman',
      },
      {
        quote: 'Los profesores conocen a cada niño por su nombre. Mi hija entró tímida a primero y ahora lee en voz alta en la hora de lectura.',
        name: 'Marcelo',
        who: 'Papá de una estudiante de 3.º de primaria',
        avatar: 'man',
      },
      {
        quote: 'Me tranquiliza saber que en la salida revisan quién la recoge. Cuando va su abuela, le mando el pase desde la app.',
        name: 'Lidia',
        who: 'Mamá de una estudiante de 1.º de primaria',
        avatar: 'guardian',
      },
    ],
  },
  calendar: {
    year: 2026,
    dates: [
      { date: '2026-01-12', title: 'Inscripciones', text: 'Consulta cupos y requisitos en Dirección.' },
      { date: '2026-02-02', title: 'Inicio de clases', text: 'Primer día de la gestión 2026.' },
      { date: '2026-05-15', title: 'Cierre del primer trimestre', text: 'Boletines en la app y reunión con el asesor.' },
      { date: '2026-07-06', title: 'Descanso de invierno', text: 'Dos semanas, según disponga el Ministerio.' },
      { date: '2026-08-06', title: 'Desfile cívico', text: 'Aniversario patrio, con todo el colegio.' },
      { date: '2026-12-04', title: 'Clausura de la gestión', text: 'Entrega de boletines finales.' },
    ],
  },
  admissions: {
    // Fechas vacías = «por confirmar». Los documentos son los que ya pide Secretaría al inscribir
    // (web-admin/src/features/enrollments/constants/document-requirements.ts).
    year: 2027,
    opens: null,
    closes: null,
    requirements: [
      { title: 'Entra por primera vez', text: 'Certificado de nacimiento (original y fotocopia)\nC.I. del estudiante (original y fotocopia)\nC.I. de la madre, el padre o el tutor (fotocopia)\nCarnet de vacunas (fotocopia)' },
      { title: 'Viene de otro colegio', text: 'C.I. del estudiante\nC.I. de la madre, el padre o el tutor\nLibreta escolar de la gestión anterior\nFormulario RUDE\nCertificado de no adeudo, si viene de un colegio privado' },
      { title: 'Viene de otro país', text: 'C.I. de extranjero o pasaporte\nCertificado de nacimiento legalizado o apostillado\nDocumentos académicos legalizados' },
    ],
    steps: [
      { title: 'Consulta el cupo', text: 'Escribe a Dirección por WhatsApp con el nivel y el grado que buscas.' },
      { title: 'Reúne los documentos', text: 'Son los de la lista, según el caso de tu hijo o hija.' },
      { title: 'Inscribe en el colegio', text: 'Ven con los documentos en horario de atención. La inscripción se hace en persona.' },
    ],
  },
  photos: Object.fromEntries(WEBSITE_SPOTS.map((s) => [s.id, s.photo])),
};
