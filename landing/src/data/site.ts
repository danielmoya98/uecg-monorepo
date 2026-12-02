// Contenido de la landing en un solo lugar.
// Lo marcado con «PROVISIONAL» es de ejemplo: reemplazarlo por datos reales.

export const school = {
  name: 'Unidad Educativa Ernesto Che Guevara',
  short: 'U.E. Che Guevara',
  founded: 2022,
  levels: 'Primaria y secundaria',
  shift: 'Turno mañana',
  address: {
    street: 'Av. Evo Morales s/n',
    area: 'Barrio Molle Molle, zona Bajo Catalla',
    city: 'Sucre, Bolivia',
  },
  coords: { lat: -19.0007422, lng: -65.2684654 },
  hours: { days: 'Lunes a viernes', time: '8:00 a 12:00' },
  // PROVISIONAL: número de WhatsApp de Dirección (formato internacional, sin «+»).
  whatsapp: '59170000000',
};

export const whatsappLink = (text = 'Hola, quisiera información sobre la Unidad Educativa Che Guevara.') =>
  `https://wa.me/${school.whatsapp}?text=${encodeURIComponent(text)}`;

export const mapsLink = `https://www.google.com/maps/search/?api=1&query=${school.coords.lat},${school.coords.lng}`;

export const director = {
  name: 'Lic. Julieta Arciénaga Polo',
  role: 'Directora',
  // PROVISIONAL: la foto es de Unsplash hasta tener una propia.
  message: [
    'Abrimos las puertas en 2022 con una idea sencilla: que cada familia sepa cómo le va a su hijo, todos los días, sin tener que adivinar.',
    'Por eso la asistencia, las notas y los avisos del colegio llegan al celular de cada familia. Y por eso, si tienes una duda, nuestra puerta y nuestro WhatsApp están abiertos.',
  ],
};

// PROVISIONAL: fotos de Unsplash; sin nombres hasta tener los del plantel.
export const team = [
  { photo: 'docente-1', role: 'Docentes de primaria', text: 'Lectura, escritura y cálculo con acompañamiento cercano.' },
  { photo: 'docente-2', role: 'Docentes de secundaria', text: 'Áreas científicas, humanísticas y técnicas.' },
  { photo: 'docente-3', role: 'Regencia y portería', text: 'Convivencia, puntualidad y salidas seguras.' },
];

export const levels = [
  {
    id: 'primaria',
    name: 'Primaria',
    grades: '1.º a 6.º',
    photo: 'primaria',
    text: 'Educación Primaria Comunitaria Vocacional. Los primeros años de lectura, escritura y matemática, con grupos donde cada niño tiene nombre y seguimiento.',
  },
  {
    id: 'secundaria',
    name: 'Secundaria',
    grades: '1.º a 6.º',
    photo: 'secundaria',
    text: 'Educación Secundaria Comunitaria Productiva. Seis años hacia el bachillerato, con evaluación por trimestre que la familia puede seguir desde la app.',
  },
];

export const howWeWork = [
  { title: 'Asistencia cada día', text: 'Se toma en cada clase. Si tu hijo falta o llega tarde, te enteras ese mismo día.' },
  { title: 'Notas por trimestre', text: 'Evaluación continua registrada por el docente y visible para la familia.' },
  { title: 'Salidas controladas', text: 'En portería se verifica quién recoge a cada estudiante con su carnet QR.' },
];

// Lo que se ve en los mockups de la app: pantallas reales, datos de ejemplo.
export const appRoles = [
  {
    id: 'familias',
    tab: 'Familias',
    who: 'Madres, padres y tutores',
    title: 'Sigue a tus hijos.',
    text: 'Asistencia del día, promedio del trimestre, horario y citaciones. Si falta o llega tarde, te llega un aviso.',
    screen: 'parent',
  },
  {
    id: 'docentes',
    tab: 'Docentes',
    who: 'Docentes',
    title: 'Tu clase sin papel.',
    text: 'Pasa lista escaneando el carnet QR, registra la evaluación continua y revisa tus cursos y el horario del día.',
    screen: 'teacher',
  },
  {
    id: 'porteria',
    tab: 'Portería',
    who: 'Portería',
    title: 'Salidas seguras.',
    text: 'Cada salida se escanea. Si recoge otra persona, la familia la autoriza antes con un pase desde la app.',
    screen: 'porter',
  },
  {
    id: 'direccion',
    tab: 'Dirección',
    who: 'Dirección y regencia',
    title: 'Todo el colegio en una pantalla.',
    text: 'Desde la computadora: asistencia del día, cursos, notas, kárdex y citaciones, con permisos según el cargo.',
    screen: 'web',
  },
];

// PROVISIONAL: actividades y logros de ejemplo, acordes a un colegio fiscal joven.
export const activities = [
  { photo: 'deportes', title: 'Campeonato intercursos', when: 'Cada trimestre', text: 'Fútbol de salón y vóley entre cursos, con la barra de las familias.' },
  { photo: 'huerto', title: 'Huerto escolar', when: 'Todo el año', text: 'Cada curso cuida su parcela y aprende de dónde viene lo que come.' },
  { photo: 'danza', title: 'Entrada folklórica estudiantil', when: 'Septiembre', text: 'Ensayamos semanas para bailar por las calles de Sucre.' },
  { photo: 'utiles', title: 'Feria de ciencias', when: 'Octubre', text: 'Proyectos de los estudiantes abiertos a las familias del barrio.' },
  { photo: 'arte', title: 'Taller de artes plásticas', when: 'Después de clases', text: 'Pintura y murales para los pasillos del colegio.' },
  { photo: 'lectura', title: 'Hora de lectura', when: 'Cada semana', text: 'Un libro por mes y una ronda para contarlo en voz alta.' },
];

export const achievements = [
  { year: '2025', text: 'Estudiantes en la etapa distrital de la Olimpiada Científica Estudiantil Plurinacional.' },
  { year: '2025', text: 'Segundo lugar en el campeonato distrital de fútbol de salón, categoría menores.' },
  { year: '2026', text: 'Primera gestión con asistencia, notas y salidas registradas en el sistema del colegio.' },
];

// PROVISIONAL: comunicados de ejemplo.
export const notices = [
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
];

export const nav = [
  { href: '#colegio', label: 'El colegio' },
  { href: '#niveles', label: 'Niveles' },
  { href: '#app', label: 'La app' },
  { href: '#vida-escolar', label: 'Vida escolar' },
  { href: '#comunicados', label: 'Comunicados' },
  { href: '#contacto', label: 'Contacto' },
];
