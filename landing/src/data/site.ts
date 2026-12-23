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
  // PROVISIONAL: la foto es de muestra; se cambia desde el panel (Sitio web → Fotos).
  message: [
    'Abrimos las puertas en 2022 con una idea sencilla: que cada familia sepa cómo le va a su hijo, todos los días, sin tener que adivinar.',
    'Por eso la asistencia, las notas y los avisos del colegio llegan al celular de cada familia. Y por eso, si tienes una duda, nuestra puerta y nuestro WhatsApp están abiertos.',
  ],
};

// PROVISIONAL: sin nombres hasta tener los del plantel.
export const team = [
  { spot: 'docentesPrimaria', role: 'Docentes de primaria', text: 'Lectura, escritura y cálculo con acompañamiento cercano.' },
  { spot: 'docentesSecundaria', role: 'Docentes de secundaria', text: 'Áreas científicas, humanísticas y técnicas.' },
  { spot: 'porteria', role: 'Regencia y portería', text: 'Convivencia, puntualidad y salidas seguras.' },
] as const;

// Foto de cada lugar fijo. Se cambian desde el panel (Sitio web → Fotos); estas son las de muestra.
export const spots = {
  aerea: 'colegio-aerea',
  direccion: 'director',
  docentesPrimaria: 'lectura',
  docentesSecundaria: 'docente-2',
  porteria: 'docente-3',
  primaria: 'primaria',
  secundaria: 'secundaria',
  recreo: 'deportes',
  aula: 'primaria',
};
export type Spot = keyof typeof spots;

export const levels = [
  {
    id: 'primaria' as Spot,
    name: 'Primaria',
    grades: '1.º a 6.º',
    text: 'Educación Primaria Comunitaria Vocacional. Los primeros años de lectura, escritura y matemática, con grupos donde cada niño tiene nombre y seguimiento.',
  },
  {
    id: 'secundaria' as Spot,
    name: 'Secundaria',
    grades: '1.º a 6.º',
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

// PROVISIONAL: hitos de ejemplo; los reales se cargan en el panel (Sitio web → Historia).
export const history = [
  { year: '2022', title: 'Abrimos las puertas', text: 'Empezamos a enseñar primaria y secundaria en Molle Molle.' },
  { year: '2025', title: 'Primeros logros', text: 'Nuestros estudiantes llegan a la etapa distrital de la Olimpiada Científica.' },
  { year: '2026', title: 'El colegio en el celular', text: 'Asistencia, notas y avisos llegan a cada familia desde la app.' },
];

// PROVISIONAL: actividades y logros de ejemplo, acordes a un colegio fiscal joven.
export const activities = [
  { photo: 'deportes', title: 'Campeonato intercursos', when: 'Cada trimestre', text: 'Fútbol de salón y vóley entre cursos, con la barra de las familias.' },
  { photo: 'huerto', photos: ['huerto-3'], title: 'Huerto escolar', when: 'Todo el año', text: 'Cada curso cuida su parcela y aprende de dónde viene lo que come.' },
  { photo: 'danza', title: 'Entrada folklórica estudiantil', when: 'Septiembre', text: 'Ensayamos semanas para bailar por las calles de Sucre.' },
  { photo: 'utiles', title: 'Feria de ciencias', when: 'Octubre', text: 'Proyectos de los estudiantes abiertos a las familias del barrio.' },
  { photo: 'arte', photos: ['arte-2', 'arte-3'], title: 'Taller de artes plásticas', when: 'Después de clases', text: 'Pintura y murales para los pasillos del colegio.' },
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
  { href: '#calendario', label: 'Calendario' },
  { href: '#inscripciones', label: 'Inscripciones' },
  { href: '#contacto', label: 'Contacto' },
];

// Un día en el colegio: una mañana real, paso a paso, y lo que pasa en la app.
// PROVISIONAL: confirmar las horas del turno; video de Mixkit (licencia libre).
export const schoolDay = [
  { time: '7:45', title: 'Llegada', text: 'Cada estudiante entra con su carnet QR. Portería ve quién ya llegó.', media: { video: 'llegada' } },
  { time: '8:00', title: 'Primera clase', text: 'El docente pasa lista escaneando el carnet o marcando en su lista.', media: { ui: 'attendance' } },
  { time: '8:10', title: 'Aviso a la familia', text: 'Si alguien no llegó, su familia recibe un aviso en el celular ese mismo momento.', media: { ui: 'notice' } },
  { time: '10:00', title: 'Recreo', text: 'Patio, deporte y merienda. El turno mañana también se juega.', media: { spot: 'recreo' } },
  { time: '11:30', title: 'Evaluación', text: 'Las notas del trimestre se registran y la familia las ve en la app.', media: { ui: 'grades' } },
  { time: '12:30', title: 'Salida segura', text: 'Portería verifica quién recoge a cada estudiante. Si va otra persona, debe tener pase.', media: { spot: 'porteria' } },
] as const;

// PROVISIONAL: testimonios de ejemplo; reemplazar por frases reales con permiso de cada familia.
export const testimonials = [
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
];

// PROVISIONAL: fechas aproximadas de la gestión; confirmar con el calendario oficial del Ministerio.
export const calendar = {
  year: 2026,
  // Tramos sobre la barra del año (mes inicial y final, 1 a 12, con decimales para medio mes).
  spans: [
    { from: 2, to: 5.5, label: 'Primer trimestre', kind: 'term' },
    { from: 5.5, to: 7, label: 'Segundo trimestre', kind: 'term' },
    { from: 7, to: 7.5, label: 'Descanso de invierno', kind: 'break' },
    { from: 7.5, to: 9, label: 'Segundo trimestre', kind: 'term' },
    { from: 9, to: 12, label: 'Tercer trimestre', kind: 'term' },
  ],
  dates: [
    { date: '2026-01-12', title: 'Inscripciones', text: 'Consulta cupos y requisitos en Dirección.' },
    { date: '2026-02-02', title: 'Inicio de clases', text: 'Primer día de la gestión 2026.' },
    { date: '2026-05-15', title: 'Cierre del primer trimestre', text: 'Boletines en la app y reunión con el asesor.' },
    { date: '2026-07-06', title: 'Descanso de invierno', text: 'Dos semanas, según disponga el Ministerio.' },
    { date: '2026-08-06', title: 'Desfile cívico', text: 'Aniversario patrio, con todo el colegio.' },
    { date: '2026-12-04', title: 'Clausura de la gestión', text: 'Entrega de boletines finales.' },
  ],
};

// Contenido inicial de «Inscripciones» (se edita en el panel). Sin fechas dice «por confirmar».
// Los documentos son los que ya pide Secretaría al inscribir.
export const admissions = {
  year: 2027,
  opens: null as string | null,
  closes: null as string | null,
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
};
