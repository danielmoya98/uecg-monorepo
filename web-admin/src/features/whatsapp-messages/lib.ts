/** Quién puede escribir a los tutores: los mismos que ya ven su celular. */
export const canWriteWhatsapp = (can: (action: string, subject: string) => boolean) =>
  can('manage:all', 'all') || ['Citation', 'Discipline', 'GuardianLink'].some((subject) => can('manage:all', subject))

export const whatsappLink = (number: string, text: string) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`

const SAMPLE: Record<string, string> = {
  tutor: 'Rosa Choque',
  estudiante: 'Ana Mamani',
  curso: 'Tercero "A" de Secundaria',
  colegio: 'Unidad Educativa',
  motivo: 'Entrega de notas',
  fecha: 'jueves 4 de junio',
  hora: '18:00',
  lugar: 'Salón de actos',
  faltas: '2 días de falta',
  fechas: '20/05 y 22/05',
  materias: 'Química (40) y Física (48)',
}

/** El mensaje con datos de ejemplo. */
export const sampleText = (body: string) => body.replace(/\{([^{}]*)\}/g, (text, name: string) => SAMPLE[name] ?? text)
