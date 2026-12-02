/**
 * Sitio web público (landing). Cada sección se guarda como un documento JSON
 * validado por su DTO. Lo que aún no se editó desde el panel sale de
 * WEBSITE_DEFAULTS (el mismo contenido provisional que trae la landing).
 */
export const WEBSITE_SECTIONS = [
  'contact',
  'notices',
  'activities',
  'achievements',
  'testimonials',
  'calendar',
] as const;
export type WebsiteSectionKey = (typeof WEBSITE_SECTIONS)[number];

/**
 * Fotos disponibles en la landing (landing/src/assets/photos/<id>.webp).
 * El sistema no sube archivos: se elige una de estas, y para cambiar la imagen
 * se reemplaza el archivo con el mismo nombre.
 */
export const WEBSITE_PHOTOS = [
  { id: 'reunion', label: 'Reunión con familias' },
  { id: 'primaria', label: 'Aula de primaria' },
  { id: 'secundaria', label: 'Aula de secundaria' },
  { id: 'colegio-aerea', label: 'Vista aérea del colegio' },
  { id: 'deportes', label: 'Deportes 1' },
  { id: 'deportes-2', label: 'Deportes 2' },
  { id: 'deportes-3', label: 'Deportes 3' },
  { id: 'huerto', label: 'Huerto 1' },
  { id: 'huerto-2', label: 'Huerto 2' },
  { id: 'huerto-3', label: 'Huerto 3' },
  { id: 'danza', label: 'Danza 1' },
  { id: 'danza-2', label: 'Danza 2' },
  { id: 'danza-3', label: 'Danza 3' },
  { id: 'utiles', label: 'Feria de ciencias 1' },
  { id: 'utiles-2', label: 'Feria de ciencias 2' },
  { id: 'utiles-3', label: 'Feria de ciencias 3' },
  { id: 'arte', label: 'Artes plásticas 1' },
  { id: 'arte-2', label: 'Artes plásticas 2' },
  { id: 'arte-3', label: 'Artes plásticas 3' },
  { id: 'lectura', label: 'Lectura 1' },
  { id: 'lectura-2', label: 'Lectura 2' },
  { id: 'lectura-3', label: 'Lectura 3' },
] as const;
export const WEBSITE_PHOTO_IDS: string[] = WEBSITE_PHOTOS.map((p) => p.id);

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
  notices: 12,
  activities: 12,
  achievements: 12,
  testimonials: 6,
  calendarDates: 20,
} as const;

// Contenido provisional (igual al de landing/src/data/site.ts).
export const WEBSITE_DEFAULTS: Record<WebsiteSectionKey, unknown> = {
  contact: { whatsapp: '59170000000', days: 'Lunes a viernes', hours: '8:00 a 12:00' },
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
      { photo: 'huerto', title: 'Huerto escolar', when: 'Todo el año', text: 'Cada curso cuida su parcela y aprende de dónde viene lo que come.' },
      { photo: 'danza', title: 'Entrada folklórica estudiantil', when: 'Septiembre', text: 'Ensayamos semanas para bailar por las calles de Sucre.' },
      { photo: 'utiles', title: 'Feria de ciencias', when: 'Octubre', text: 'Proyectos de los estudiantes abiertos a las familias del barrio.' },
      { photo: 'arte', title: 'Taller de artes plásticas', when: 'Después de clases', text: 'Pintura y murales para los pasillos del colegio.' },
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
    year: 2027,
    dates: [
      { date: '2027-01-11', title: 'Inscripciones', text: 'Consulta cupos y requisitos en Dirección.' },
      { date: '2027-02-01', title: 'Inicio de clases', text: 'Primer día de la gestión 2027.' },
      { date: '2027-05-14', title: 'Cierre del primer trimestre', text: 'Boletines en la app y reunión con el asesor.' },
      { date: '2027-07-05', title: 'Descanso de invierno', text: 'Dos semanas, según disponga el Ministerio.' },
      { date: '2027-08-06', title: 'Desfile cívico', text: 'Aniversario patrio, con todo el colegio.' },
      { date: '2027-12-03', title: 'Clausura de la gestión', text: 'Entrega de boletines finales.' },
    ],
  },
};
