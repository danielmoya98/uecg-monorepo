import {
  CalendarX2, DoorOpen, GraduationCap, PencilLine, ShieldAlert, UserPlus, type LucideIcon,
} from 'lucide-react'
import { roleLabel } from '@/shared/constants/role-labels'
import type { AuditChange, FieldChange, HistoryKind } from '../types/audit.types'

export const HISTORY_KINDS: { id: HistoryKind; label: string; icon: LucideIcon }[] = [
  { id: 'DATA', label: 'Datos y tutores', icon: PencilLine },
  { id: 'ENROLLMENT', label: 'Inscripción', icon: UserPlus },
  { id: 'GRADE', label: 'Notas', icon: GraduationCap },
  { id: 'ATTENDANCE', label: 'Asistencia', icon: CalendarX2 },
  { id: 'DISCIPLINE', label: 'Regencia', icon: ShieldAlert },
  { id: 'DEPARTURE', label: 'Salidas', icon: DoorOpen },
]

const ENTITIES: Record<string, string> = {
  Student: 'Datos del estudiante', Guardian: 'Datos del tutor', StudentGuardian: 'Vínculo con el tutor', Enrollment: 'Inscripción',
  RudeRecord: 'Ficha RUDE', Grade: 'Nota', AttendanceRecord: 'Asistencia', DisciplinaryRecord: 'Falta en Regencia',
  ParentCitation: 'Citación', User: 'Cuenta', StudentObservation: 'Observación de seguimiento',
}

const FIELDS: Record<string, string> = {
  // Personas
  names: 'Nombres', lastNamePaterno: 'Apellido paterno', lastNameMaterno: 'Apellido materno', fullName: 'Nombre completo', ci: 'Carnet',
  complement: 'Complemento del carnet', expedition: 'Expedido en', documentType: 'Tipo de documento', rudeCode: 'Código RUDE',
  gender: 'Género', birthDate: 'Fecha de nacimiento', birthCountry: 'País de nacimiento', birthDepartment: 'Departamento de nacimiento',
  birthProvince: 'Provincia de nacimiento', birthLocality: 'Localidad de nacimiento', certOficialia: 'Certificado: oficialía',
  certLibro: 'Certificado: libro', certPartida: 'Certificado: partida', certFolio: 'Certificado: folio', hasDisability: 'Discapacidad',
  disabilityCode: 'Código de discapacidad', disabilityType: 'Tipo de discapacidad', disabilityDegree: 'Grado de discapacidad',
  disabilityRegistry: 'Registro de discapacidad', disabilityOrigin: 'Origen de la discapacidad', hasAutism: 'Autismo',
  autismType: 'Tipo de autismo', learningDisabilityStatus: 'Dificultad de aprendizaje', learningDisabilityTypes: 'Tipos de dificultad',
  learningSupportLocation: 'Lugar de apoyo', learningSupportOther: 'Otro apoyo', hasExtraordinaryTalent: 'Talento extraordinario',
  talentType: 'Tipo de talento', talentSpecifics: 'Talento específico', talentIQ: 'Coeficiente intelectual',
  talentModality: 'Modalidad de talento', allowsAutonomousDeparture: 'Puede salir solo', occupation: 'Ocupación',
  educationLevel: 'Nivel de instrucción', phone: 'Teléfono', cellphone: 'Celular', address: 'Dirección', language: 'Idioma',
  jobTitle: 'Cargo', institution: 'Lugar de trabajo', relationship: 'Parentesco', canPickUp: 'Puede recogerlo', kinship: 'Relación',
  pickupNotes: 'Nota de retiro', email: 'Correo', password: 'Contraseña', recoveryEmail: 'Correo de recuperación', roleId: 'Rol',
  specialty: 'Especialidad',
  // Inscripción y cierre
  classroomId: 'Curso', promotedClassroomId: 'Curso siguiente', enrollmentType: 'Tipo de inscripción', status: 'Estado',
  statusReason: 'Motivo', date: 'Fecha', receivedDocuments: 'Documentos recibidos', promotionStatus: 'Resultado final',
  promotionNotes: 'Observación del resultado', continuity: 'Continuidad', continuityReason: 'Motivo de la continuidad',
  // Notas y asistencia
  scoreSer: 'Ser', scoreSaber: 'Saber', scoreHacer: 'Hacer', scoreAuto: 'Autoevaluación', totalScore: 'Total',
  recoveryScore: 'Reforzamiento', finalScore: 'Nota final', justification: 'Justificación',
  // Regencia
  faultType: 'Gravedad', title: 'Título', description: 'Descripción', location: 'Lugar', incidentDate: 'Fecha del hecho',
  sanction: 'Medida', sanctionStatus: 'Estado de la medida', witnesses: 'Testigos', reason: 'Motivo', scheduledDate: 'Fecha citada',
  parentConfirmedAt: 'Confirmada por el tutor', parentResponseNotes: 'Respuesta del tutor', attendanceMinutes: 'Acta de la reunión',
  attendedAt: 'Fecha de asistencia',
  // Observaciones de seguimiento
  kind: 'Tipo', text: 'Texto',
  // Ficha RUDE
  department: 'Departamento', province: 'Provincia', municipality: 'Municipio', locality: 'Localidad', zone: 'Zona', street: 'Calle',
  houseNumber: 'Número de casa', nativeLanguage: 'Idioma materno', frequentLanguages: 'Idiomas frecuentes',
  culturalIdentity: 'Identidad cultural', medicalVisits: 'Visitas médicas', nearestHealthCenter: 'Centro de salud cercano',
  healthCareLocations: 'Lugar de atención médica', healthCenterVisits: 'Visitas al centro de salud', healthInsurance: 'Seguro de salud',
  water: 'Agua', bathroom: 'Baño', sewage: 'Alcantarillado', electricity: 'Electricidad', garbage: 'Recojo de basura',
  housingType: 'Tipo de vivienda', internetAccess: 'Acceso a internet', internetFrequency: 'Uso de internet', didWork: 'Trabajó',
  workType: 'Tipo de trabajo', workShift: 'Turno de trabajo', workFrequency: 'Frecuencia de trabajo', gotPaid: 'Recibió pago',
  workedMonths: 'Meses trabajados', workTypeOther: 'Otro trabajo', transportType: 'Transporte', transportTime: 'Tiempo de viaje',
  transportOther: 'Otro transporte', abandonedLastYear: 'Abandonó el año pasado', abandonReasons: 'Razones del abandono',
  abandonOther: 'Otra razón de abandono', livesWith: 'Vive con', fosterCenterName: 'Centro de acogida',
}

const VALUES: Record<string, string> = {
  REVISION_SIE: 'Revisión SIE', MUY_GRAVE: 'Muy grave', PRESENT: 'Presente', LATE: 'Atraso', ABSENT: 'Falta', EXCUSED: 'Licencia',
  DRAFT: 'Borrador', PUBLISHED: 'Publicada', LOCKED: 'Cerrada', PENDING: 'Pendiente', NOTIFIED: 'Notificada',
  CONFIRMED_BY_PARENT: 'Confirmada por el tutor', ATTENDED: 'Asistió', UNATTENDED: 'No asistió', CANCELLED: 'Anulada', FULFILLED: 'Cumplida',
  CONTINUES: 'Continúa', LEAVES: 'No continúa', DISCIPLINARY: 'Disciplina', ACADEMIC_PERFORMANCE: 'Rendimiento',
  REPEATED_ABSENCES: 'Faltas repetidas', BEHAVIOR: 'Conducta', DIRECTIVE_SUMMONS: 'Citación de Dirección', OTHER: 'Otro',
}
const ACTIVE: Record<string, string> = { User: 'Activa', DisciplinaryRecord: 'Vigente' }

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1).toLowerCase()

export const entityLabel = (entity: string) => ENTITIES[entity] ?? 'Registro'
/** Un campo sin nombre propio se separa en palabras: nunca se oculta un cambio. */
export const fieldLabel = (field: string) => FIELDS[field] ?? sentence(field.replace(/([A-Z])/g, ' $1'))

const pad = (n: number) => String(n).padStart(2, '0')
function dateText(iso: string) {
  // Las fechas sin hora se guardan a medianoche UTC; las demás se leen en hora de Bolivia.
  if (iso.endsWith('T00:00:00.000Z')) return iso.slice(0, 10).split('-').reverse().join('/')
  const d = new Date(new Date(iso).getTime() - 4 * 3_600_000)
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
}

/** Valor como lo dice el colegio: «Sí», «Licencia», «12/10/2026»; vacío = «sin dato». */
export function valueLabel(value: unknown, field = '', entity = ''): string {
  if (value === null || value === undefined || value === '') return 'sin dato'
  if (typeof value === 'boolean') return value ? 'Sí' : 'No'
  if (Array.isArray(value)) return value.map((v) => valueLabel(v, field, entity)).join(', ')
  if (typeof value === 'object') return Object.entries(value).map(([k, v]) => `${fieldLabel(k)}: ${valueLabel(v)}`).join(', ')
  const text = String(value)
  if (field === 'roleId') return roleLabel(text)
  if (text === 'ACTIVE') return ACTIVE[entity] ?? 'Activo'
  if (text === 'INACTIVE') return entity === 'User' ? 'Inactiva' : 'Inactivo'
  if (VALUES[text]) return VALUES[text]
  if (/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(text)) return dateText(text)
  // Los estados del sistema vienen en mayúsculas; lo que escribió una persona se deja igual.
  return /status|type|gender|continuity|relationship/i.test(field) && /^[A-Z_]{4,}$/.test(text) ? sentence(text.replace(/_/g, ' ')) : text
}

export const changeTitle = ({ entity, label }: Pick<AuditChange, 'entity' | 'label'>) =>
  label ? `${entityLabel(entity)}: ${label}` : entityLabel(entity)

/** Frase completa para lectores de pantalla y para el CSV. */
export const changeText = (c: FieldChange, entity: string) =>
  c.masked
    ? `${fieldLabel(c.field)}: cambió (valor protegido)`
    : `${fieldLabel(c.field)}: de ${valueLabel(c.before, c.field, entity)} a ${valueLabel(c.after, c.field, entity)}`
