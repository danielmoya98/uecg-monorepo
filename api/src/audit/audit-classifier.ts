/**
 * Clasifica una petición de mutación en una acción de negocio legible.
 * Se evalúa al registrar el log: la base guarda categoría, acción y descripción
 * ya resueltas (filtrables desde el panel de auditoría).
 */
export interface AuditClassification {
  category: string;
  action: string;
  description: string;
  /** Eventos de ruido (renovación de token, marcar leído) que no se registran. */
  skip?: boolean;
}

type Rule = [
  methods: string,
  route: RegExp,
  category: string,
  action: string,
  description: string,
  skip?: boolean,
];

const RULES: Rule[] = [
  // ── Sesión y acceso ───────────────────────────────────
  ['POST', /\/auth\/refresh$/, 'ACCESO', 'AUTH_REFRESH', 'Renovó la sesión', true],
  ['POST', /\/auth\/fcm-token$/, 'ACCESO', 'FCM_TOKEN', 'Registró dispositivo', true],
  ['POST', /\/auth\/login$/, 'ACCESO', 'AUTH_LOGIN', 'Inició sesión'],
  ['POST', /\/auth\/student-qr-login$/, 'ACCESO', 'AUTH_QR_LOGIN', 'Inició sesión con credencial QR'],
  ['POST', /\/auth\/qr-challenge\/authorize$/, 'ACCESO', 'AUTH_QR_AUTHORIZE', 'Autorizó un inicio de sesión por QR'],
  ['POST', /\/auth\/qr-challenge/, 'ACCESO', 'AUTH_QR_CHALLENGE', 'Generó un desafío de inicio por QR'],
  ['POST', /\/auth\/logout$/, 'ACCESO', 'AUTH_LOGOUT', 'Cerró sesión'],
  ['DELETE', /\/auth\/sessions\/other$/, 'ACCESO', 'SESSION_REVOKE_OTHERS', 'Cerró sus otras sesiones'],
  ['DELETE', /\/admin\/sessions\/user\//, 'ACCESO', 'ADMIN_SESSIONS_REVOKE_USER', 'Cerró todas las sesiones de un usuario'],
  ['DELETE', /\/admin\/sessions\//, 'ACCESO', 'ADMIN_SESSION_REVOKE', 'Cerró la sesión de otro usuario'],
  ['DELETE', /\/auth\/sessions\//, 'ACCESO', 'SESSION_REVOKE', 'Cerró una sesión activa'],
  ['POST', /\/auth\/setup-password$/, 'ACCESO', 'PASSWORD_SETUP', 'Definió su contraseña inicial'],
  ['POST', /\/auth\/setup-initial-director$/, 'ACCESO', 'SETUP_DIRECTOR', 'Configuró el director inicial'],
  ['POST', /\/auth\/register-(guardian|student)$/, 'ACCESO', 'SELF_REGISTER', 'Activó su cuenta desde la app'],
  ['POST', /\/users\/profile\/change-password$/, 'ACCESO', 'PASSWORD_CHANGE', 'Cambió su contraseña'],
  ['PUT', /\/users\/profile\/setup-guide$/, 'ACCESO', 'SETUP_GUIDE', 'Cerró la guía de preparación', true],
  ['PATCH', /\/users\/profile$/,'ACCESO', 'PROFILE_UPDATE', 'Actualizó su perfil'],

  // ── Usuarios y roles ──────────────────────────────────
  ['POST', /\/users\/[^/]+\/reset-password$/, 'USUARIOS Y ROLES', 'USER_RESET_PASSWORD', 'Restableció la contraseña de un usuario'],
  ['POST', /\/users\/[^/]+\/handover$/, 'USUARIOS Y ROLES', 'USER_HANDOVER', 'Traspasó materias y asesorías a otro docente'],
  ['PATCH', /\/users\/[^/]+\/reactivate$/,'USUARIOS Y ROLES', 'USER_REACTIVATE', 'Reactivó una cuenta de usuario'],
  ['POST', /\/delegations$/, 'USUARIOS Y ROLES', 'DELEGATION_CREATE', 'Delegó una tarea por un tiempo'],
  ['PATCH', /\/delegations\/[^/]+\/revoke$/, 'USUARIOS Y ROLES', 'DELEGATION_REVOKE', 'Quitó una tarea delegada'],
  ['POST', /\/users$/, 'USUARIOS Y ROLES', 'USER_CREATE', 'Creó un usuario'],
  ['PATCH', /\/users\/[^/]+$/, 'USUARIOS Y ROLES', 'USER_UPDATE', 'Actualizó un usuario'],
  ['DELETE', /\/users\/[^/]+$/, 'USUARIOS Y ROLES', 'USER_DEACTIVATE', 'Desactivó una cuenta de usuario'],
  ['POST', /\/roles\/[^/]+\/reset-defaults$/, 'USUARIOS Y ROLES', 'ROLE_RESET', 'Restableció los permisos de un rol a sus valores por defecto'],
  ['POST', /\/roles\/[^/]+\/activate$/, 'USUARIOS Y ROLES', 'ROLE_ACTIVATE', 'Activó una plantilla de rol'],
  ['PATCH', /\/roles\/[^/]+\/permissions$/, 'USUARIOS Y ROLES', 'ROLE_PERMISSIONS', 'Modificó los permisos de un rol'],
  ['POST', /\/roles$/, 'USUARIOS Y ROLES', 'ROLE_CREATE', 'Creó un rol'],
  ['DELETE', /\/roles\//, 'USUARIOS Y ROLES', 'ROLE_DELETE', 'Eliminó un rol'],

  // ── Gestión escolar ───────────────────────────────────
  ['POST', /\/academic-years\/[^/]+\/clone-structure$/, 'GESTIÓN ESCOLAR', 'YEAR_CLONE', 'Clonó la estructura de una gestión'],
  ['POST', /\/academic-years$/, 'GESTIÓN ESCOLAR', 'YEAR_CREATE', 'Creó una gestión académica'],
  ['PATCH', /\/academic-years\//, 'GESTIÓN ESCOLAR', 'YEAR_UPDATE', 'Actualizó una gestión académica'],
  ['DELETE', /\/academic-years\//, 'GESTIÓN ESCOLAR', 'YEAR_DELETE', 'Eliminó una gestión académica'],
  ['PATCH', /\/trimesters\//, 'GESTIÓN ESCOLAR', 'TRIMESTER_UPDATE', 'Cambió fechas o estado de un trimestre'],
  ['POST', /\/attendance\/holidays$/, 'GESTIÓN ESCOLAR', 'HOLIDAY_CREATE', 'Registró un feriado'],
  ['DELETE', /\/attendance\/holidays\//, 'GESTIÓN ESCOLAR', 'HOLIDAY_DELETE', 'Eliminó un feriado'],
  ['POST', /\/school-events$/, 'GESTIÓN ESCOLAR', 'EVENT_CREATE', 'Anotó un evento en el calendario'],
  ['PATCH', /\/school-events\/reminders$/, 'GESTIÓN ESCOLAR', 'EVENT_REMINDER_SETTINGS', 'Cambió el recordatorio de eventos'],
  ['DELETE', /\/school-events\//, 'GESTIÓN ESCOLAR', 'EVENT_DELETE', 'Quitó un evento del calendario'],
  ['POST', /\/parent-meetings$/, 'GESTIÓN ESCOLAR', 'MEETING_CREATE', 'Convocó una reunión de padres'],
  ['PATCH', /\/parent-meetings\/[^/]+\/cancel$/, 'GESTIÓN ESCOLAR', 'MEETING_CANCEL', 'Canceló una reunión de padres'],
  ['PATCH', /\/parent-meetings\/[^/]+\/reply$/, 'GESTIÓN ESCOLAR', 'MEETING_REPLY', 'Respondió a una reunión de padres'],
  ['PATCH', /\/parent-meetings\/[^/]+\/attendance$/, 'GESTIÓN ESCOLAR', 'MEETING_ATTENDANCE', 'Marcó la asistencia a una reunión de padres'],
  ['POST', /\/surveys$/, 'GESTIÓN ESCOLAR', 'SURVEY_CREATE', 'Publicó una encuesta a las familias'],
  ['PATCH', /\/surveys\/[^/]+\/close$/, 'GESTIÓN ESCOLAR', 'SURVEY_CLOSE', 'Cerró una encuesta a las familias'],
  // Es anónima: la hora de cada respuesta ayudaría a saber quién eligió qué.
  ['POST', /\/surveys\/[^/]+\/reply$/, 'GESTIÓN ESCOLAR', 'SURVEY_REPLY', 'Respondió una encuesta', true],
  ['POST', /\/institutions$/, 'GESTIÓN ESCOLAR', 'INSTITUTION_CREATE', 'Registró una institución'],
  ['PUT', /\/website\/[a-z]+$/, 'SITIO WEB', 'WEBSITE_UPDATE', 'Actualizó el contenido del sitio web'],
  ['POST', /\/website\/photos$/, 'SITIO WEB', 'WEBSITE_PHOTO_UPLOAD', 'Subió una foto del sitio web'],
  ['DELETE', /\/website\/photos\/[^/]+$/, 'SITIO WEB', 'WEBSITE_PHOTO_DELETE', 'Eliminó una foto del sitio web'],
  ['DELETE', /\/website\/[a-z]+$/, 'SITIO WEB', 'WEBSITE_RESET', 'Restableció una sección del sitio web'],
  ['PATCH', /\/institutions\//, 'GESTIÓN ESCOLAR', 'INSTITUTION_UPDATE', 'Modificó la configuración institucional'],
  ['POST', /\/annual-closure\/calculate-averages$/, 'CIERRE DE GESTIÓN', 'CLOSURE_AVERAGES', 'Consolidó los promedios anuales'],
  ['POST', /\/annual-closure\/december-exam$/, 'CIERRE DE GESTIÓN', 'CLOSURE_RECOVERY', 'Registró un examen de recuperación'],
  ['POST', /\/annual-closure\/promotion-dictamen$/, 'CIERRE DE GESTIÓN', 'CLOSURE_DICTAMEN', 'Emitió dictámenes de promoción'],
  ['POST', /\/annual-closure\/wizard\/remind-teachers$/, 'CIERRE DE GESTIÓN', 'CLOSURE_REMIND', 'Avisó a docentes con notas pendientes'],
  ['PATCH', /\/annual-closure\/settings$/, 'CIERRE DE GESTIÓN', 'CLOSURE_SETTINGS', 'Cambió los ajustes del cierre'],
  ['PATCH', /\/annual-closure\/wizard\/continuity$/, 'CIERRE DE GESTIÓN', 'CLOSURE_CONTINUITY', 'Marcó quién continúa la gestión siguiente'],
  ['POST', /\/annual-closure\/wizard\/continuity\/confirm$/, 'CIERRE DE GESTIÓN', 'CLOSURE_CONTINUITY_CONFIRM', 'Confirmó la lista de continuidad'],
  ['POST', /\/annual-closure\/wizard\/projection\/apply$/, 'CIERRE DE GESTIÓN', 'CLOSURE_COURSES', 'Aprobó y creó los cursos de la gestión siguiente'],
  ['POST', /\/annual-closure\/wizard\/rollover\/undo$/, 'CIERRE DE GESTIÓN', 'CLOSURE_ROLLOVER_UNDO', 'Deshizo el paso de curso'],
  ['POST', /\/annual-closure\/wizard\/rollover$/, 'CIERRE DE GESTIÓN', 'CLOSURE_ROLLOVER', 'Pasó de curso a los estudiantes'],
  ['POST', /\/annual-closure\/wizard\/activate$/, 'CIERRE DE GESTIÓN', 'CLOSURE_ACTIVATE', 'Activó la gestión siguiente y cerró la actual'],

  // ── Infraestructura y horarios ────────────────────────
  ['POST', /\/classrooms\/bulk$/, 'INFRAESTRUCTURA', 'CLASSROOM_BULK', 'Creó cursos en lote'],
  ['POST', /\/classrooms$/, 'INFRAESTRUCTURA', 'CLASSROOM_CREATE', 'Creó un curso'],
  ['PATCH', /\/classrooms\//, 'INFRAESTRUCTURA', 'CLASSROOM_UPDATE', 'Modificó un curso'],
  ['DELETE', /\/classrooms\//, 'INFRAESTRUCTURA', 'CLASSROOM_DELETE', 'Eliminó un curso'],
  ['POST', /\/physical-spaces$/, 'INFRAESTRUCTURA', 'SPACE_CREATE', 'Registró un espacio físico'],
  ['PATCH', /\/physical-spaces\//, 'INFRAESTRUCTURA', 'SPACE_UPDATE', 'Modificó un espacio físico'],
  ['DELETE', /\/physical-spaces\//, 'INFRAESTRUCTURA', 'SPACE_DELETE', 'Eliminó un espacio físico'],
  ['POST', /\/class-periods$/, 'HORARIOS', 'PERIOD_CREATE', 'Agregó un bloque horario'],
  ['PATCH', /\/class-periods\//, 'HORARIOS', 'PERIOD_UPDATE', 'Modificó un bloque horario'],
  ['DELETE', /\/class-periods\//, 'HORARIOS', 'PERIOD_DELETE', 'Eliminó un bloque horario'],
  ['PATCH', /\/timetables\/slot\/[^/]+\/space$/, 'HORARIOS', 'SLOT_SPACE', 'Cambió el espacio de una clase'],
  ['POST', /\/timetables\/slot$/, 'HORARIOS', 'SLOT_CREATE', 'Programó una clase en el horario'],
  ['DELETE', /\/timetables\/slot\//, 'HORARIOS', 'SLOT_DELETE', 'Quitó una clase del horario'],
  ['POST', /\/timetables\/export/, 'HORARIOS', 'TIMETABLE_EXPORT', 'Exportó horarios'],

  // ── Plan docente ──────────────────────────────────────
  ['POST', /\/subjects$/, 'PLAN DOCENTE', 'SUBJECT_CREATE', 'Creó una materia'],
  ['PATCH', /\/subjects\/[^/]+\/status$/, 'PLAN DOCENTE', 'SUBJECT_STATUS', 'Cambió el estado de una materia'],
  ['PATCH', /\/subjects\//, 'PLAN DOCENTE', 'SUBJECT_UPDATE', 'Modificó una materia'],
  ['DELETE', /\/subjects\//, 'PLAN DOCENTE', 'SUBJECT_DELETE', 'Eliminó una materia'],
  ['POST', /\/teacher-assignments\/clone$/, 'PLAN DOCENTE', 'ASSIGN_CLONE', 'Clonó asignaciones docentes'],
  ['POST', /\/teacher-assignments$/, 'PLAN DOCENTE', 'ASSIGN_CREATE', 'Asignó una materia a un docente'],
  ['PATCH', /\/teacher-assignments\//, 'PLAN DOCENTE', 'ASSIGN_UPDATE', 'Modificó una asignación docente'],
  ['DELETE', /\/teacher-assignments\//, 'PLAN DOCENTE', 'ASSIGN_DELETE', 'Quitó una asignación docente'],
  ['POST', /\/teacher-substitutions$/, 'PLAN DOCENTE', 'SUBSTITUTION_CREATE', 'Registró una suplencia docente'],
  ['PATCH', /\/teacher-substitutions\/[^/]+\/cancel$/, 'PLAN DOCENTE', 'SUBSTITUTION_CANCEL', 'Canceló una suplencia docente'],

  // ── Calificaciones ────────────────────────────────────
  ['POST', /\/grades\/continuous\/items$/, 'CALIFICACIONES', 'CA_ITEM_CREATE', 'Creó una actividad de evaluación continua'],
  ['POST', /\/grades\/continuous\/items\/copy$/, 'CALIFICACIONES', 'CA_ITEM_COPY', 'Copió actividades a otros cursos'],
  ['DELETE', /\/grades\/continuous\/items\//, 'CALIFICACIONES', 'CA_ITEM_DELETE', 'Eliminó una actividad de evaluación continua'],
  ['PUT', /\/grades\/continuous\/items\/[^/]+\/scores$/, 'CALIFICACIONES', 'CA_SCORES', 'Registró notas de una actividad continua'],
  ['POST', /\/grades\/continuous\/sync$/, 'CALIFICACIONES', 'CA_SYNC', 'Sincronizó la evaluación continua al trimestre'],
  ['POST', /\/grades\/extensions$/, 'CALIFICACIONES', 'GRADE_EXTENSION', 'Otorgó una prórroga de carga de notas'],
  ['PATCH', /\/grades\/extensions\/[^/]+\/revoke$/, 'CALIFICACIONES', 'GRADE_EXTENSION_REVOKE', 'Revocó una prórroga de carga de notas'],
  ['POST', /\/grades\/extension-requests$/, 'CALIFICACIONES', 'GRADE_EXTENSION_REQUEST', 'Solicitó una prórroga de carga de notas'],
  ['PATCH', /\/grades\/extension-requests\/[^/]+\/approve$/, 'CALIFICACIONES', 'GRADE_EXTENSION_REQUEST_APPROVE', 'Aprobó una solicitud de prórroga'],
  ['PATCH', /\/grades\/extension-requests\/[^/]+\/reject$/, 'CALIFICACIONES', 'GRADE_EXTENSION_REQUEST_REJECT', 'Rechazó una solicitud de prórroga'],
  ['POST', /\/grades\/change-requests$/, 'CALIFICACIONES', 'GRADE_CHANGE_REQUEST', 'Solicitó una rectificación de nota'],
  ['DELETE', /\/grades\/change-requests\/[^/]+\/document$/, 'CALIFICACIONES', 'GRADE_CHANGE_DOCUMENT_DELETE', 'Eliminó el respaldo de un cambio de nota'],
  ['PATCH', /\/grades\/change-requests\/[^/]+\/resolve$/, 'CALIFICACIONES', 'GRADE_CHANGE_RESOLVE', 'Resolvió una rectificación de nota'],
  ['PUT|PATCH|POST', /\/grades(\/bulk)?$/, 'CALIFICACIONES', 'GRADE_SAVE', 'Registró calificaciones'],

  // ── Asistencia ────────────────────────────────────────
  ['POST', /\/attendance\/(bulk|manual)$/, 'ASISTENCIA', 'ATTENDANCE_MANUAL', 'Registró asistencia por lista'],
  ['POST', /\/attendance\/scan$/, 'ASISTENCIA', 'ATTENDANCE_SCAN', 'Registró asistencia por QR'],
  ['PATCH', /\/attendance\/justify\//, 'ASISTENCIA', 'ATTENDANCE_JUSTIFY', 'Justificó una inasistencia'],
  ['POST', /\/(attendance|guardians\/students\/[^/]+)\/justifications$/, 'ASISTENCIA', 'JUSTIFICATION_REQUEST', 'Envió una solicitud de justificación'],
  ['DELETE', /\/attendance\/justifications\/[^/]+\/document$/, 'ASISTENCIA', 'JUSTIFICATION_DOCUMENT_DELETE', 'Eliminó el certificado de una justificación'],
  ['PATCH', /\/attendance\/justifications\/[^/]+\/review$/, 'ASISTENCIA', 'JUSTIFICATION_REVIEW', 'Resolvió una solicitud de justificación'],
  ['PATCH', /\/daily-digest$/, 'ASISTENCIA', 'DAILY_DIGEST_SETTINGS', 'Cambió el resumen diario de Dirección'],
  ['PATCH', /\/whatsapp-messages\/templates\/[^/]+$/, 'COMUNICACIÓN', 'WHATSAPP_TEMPLATE', 'Cambió un mensaje de WhatsApp'],
  ['PATCH', /\/weekly-digest$/, 'COMUNICACIÓN', 'WEEKLY_DIGEST_SETTINGS', 'Cambió el resumen semanal para tutores'],
  ['PATCH', /\/weekly-digest\/mine$/, 'COMUNICACIÓN', 'WEEKLY_DIGEST_MINE', 'Encendió o apagó su resumen semanal'],

  // ── Seguimiento de estudiantes ────────────────────────
  ['PUT', /\/early-alerts\/rules$/, 'SECRETARÍA', 'ALERT_RULES', 'Cambió las reglas de las alertas tempranas'],
  ['POST', /\/early-alerts\/[^/]+\/follow-ups$/, 'SECRETARÍA', 'ALERT_FOLLOW_UP', 'Anotó el seguimiento de una alerta'],
  ['POST', /\/my-classroom\/students\/[^/]+\/notes$/, 'SECRETARÍA', 'ADVISOR_NOTE', 'Dejó una nota como asesor de curso'],
  ['POST', /\/agenda\/assignments\/[^/]+$/, 'CALIFICACIONES', 'AGENDA_CREATE', 'Anotó un examen o tarea en la agenda'],
  ['DELETE', /\/agenda\/[^/]+$/, 'CALIFICACIONES', 'AGENDA_DELETE', 'Quitó un examen o tarea de la agenda'],
  ['POST', /\/homework\/[^/]+\/submission$/, 'CALIFICACIONES', 'HOMEWORK_SUBMIT', 'Entregó una tarea por la app'],
  ['POST', /\/homework\/submissions\/[^/]+\/feedback$/, 'CALIFICACIONES', 'HOMEWORK_FEEDBACK', 'Comentó una tarea entregada'],
  ['DELETE', /\/homework\/submissions\/[^/]+\/document$/, 'CALIFICACIONES', 'HOMEWORK_DOCUMENT_DELETE', 'Eliminó el archivo de una tarea entregada'],
  ['POST', /\/student-observations\/[^/]+$/, 'SECRETARÍA', 'OBSERVATION_CREATE', 'Anotó una observación de un estudiante'],
  ['PATCH', /\/student-observations\/[^/]+$/, 'SECRETARÍA', 'OBSERVATION_UPDATE', 'Corrigió su observación de un estudiante'],
  ['DELETE', /\/student-observations\/[^/]+$/, 'SECRETARÍA', 'OBSERVATION_DELETE', 'Borró su observación de un estudiante'],

  // ── Secretaría ────────────────────────────────────────
  ['POST', /\/students\/import-excel\/[^/]+\/preview/, 'SECRETARÍA', 'STUDENT_IMPORT_PREVIEW', 'Revisó un Excel antes de importarlo'],
  ['POST', /\/students\/import-excel\//, 'SECRETARÍA', 'STUDENT_IMPORT', 'Importó estudiantes desde Excel'],
  ['POST', /\/students\/register-rude$/, 'SECRETARÍA', 'RUDE_REGISTER', 'Registró un estudiante con RUDE completo'],
  ['PATCH', /\/students\/fcm-token$/, 'SECRETARÍA', 'FCM_TOKEN', 'Registró dispositivo', true],
  ['POST', /\/enrollments$/, 'SECRETARÍA', 'ENROLL_CREATE', 'Matriculó a un estudiante'],
  ['PATCH', /\/enrollments\//, 'SECRETARÍA', 'ENROLL_UPDATE', 'Actualizó una matrícula'],
  ['DELETE', /\/enrollments\//, 'SECRETARÍA', 'ENROLL_DELETE', 'Eliminó una matrícula'],
  ['POST', /\/guardian-links\/student\//, 'SECRETARÍA', 'GUARDIAN_LINK', 'Vinculó un tutor a un estudiante'],
  ['PATCH', /\/guardian-links\//, 'SECRETARÍA', 'GUARDIAN_LINK_UPDATE', 'Modificó el vínculo de un tutor'],
  ['DELETE', /\/guardian-links\//, 'SECRETARÍA', 'GUARDIAN_UNLINK', 'Desvinculó a un tutor de un estudiante'],
  ['POST', /\/data-updates\/(broadcast|generate-link)/, 'SECRETARÍA', 'DATA_UPDATE_REQUEST', 'Solicitó actualización de datos a tutores'],
  ['POST', /\/data-updates\/public\/submit\//, 'SECRETARÍA', 'DATA_UPDATE_SUBMIT', 'Un tutor envió su actualización de datos'],
  ['POST', /\/data-updates\/[^/]+\/approve$/, 'SECRETARÍA', 'DATA_UPDATE_APPROVE', 'Aprobó una actualización de datos'],
  ['PATCH', /\/data-updates\/[^/]+\/reject$/, 'SECRETARÍA', 'DATA_UPDATE_REJECT', 'Rechazó una actualización de datos'],
  ['PATCH', /\/data-updates\/[^/]+\/mark-physical$/, 'SECRETARÍA', 'DATA_UPDATE_PHYSICAL', 'Marcó la entrega física de un RUDE'],
  ['POST', /\/identity\/generate\//, 'SECRETARÍA', 'QR_GENERATE', 'Generó una credencial QR'],
  ['POST', /\/identity\/revoke\//, 'SECRETARÍA', 'QR_REVOKE', 'Revocó una credencial QR'],
  ['POST', /\/identity\/export\//, 'SECRETARÍA', 'QR_EXPORT', 'Exportó credenciales en lote'],
  ['POST', /\/reports\/grade-sheet$/, 'CALIFICACIONES', 'GRADE_SHEET_EXPORT', 'Exportó una sábana de notas en PDF'],
  ['POST', /\/reports\/attendance-sheet$/, 'ASISTENCIA', 'ATTENDANCE_SHEET_EXPORT', 'Exportó una planilla de asistencia en PDF'],

  // ── Disciplina ────────────────────────────────────────
  ['POST', /\/discipline\/records$/, 'DISCIPLINA', 'DISCIPLINE_RECORD', 'Registró una falta disciplinaria'],
  ['PATCH', /\/discipline\/records\/[^/]+\/sanction$/, 'DISCIPLINA', 'DISCIPLINE_SANCTION', 'Actualizó el estado de una sanción'],
  ['POST', /\/discipline\/citations$/, 'DISCIPLINA', 'CITATION_CREATE', 'Emitió una citación a padres'],
  ['DELETE', /\/discipline\/citations\/[^/]+\/document$/, 'DISCIPLINA', 'CITATION_DOCUMENT_DELETE', 'Eliminó el documento de una citación'],
  ['PATCH', /\/discipline\/citations\/[^/]+\/confirm$/, 'DISCIPLINA', 'CITATION_CONFIRM', 'Confirmó una citación'],
  ['PATCH', /\/discipline\/citations\/[^/]+\/resolve$/, 'DISCIPLINA', 'CITATION_RESOLVE', 'Resolvió una citación'],

  // ── Portería / retiros ────────────────────────────────
  ['POST', /\/visitors$/, 'PORTERÍA', 'VISITOR_ENTRY', 'Registró el ingreso de un visitante'],
  ['PATCH', /\/visitors\/[^/]+\/exit$/, 'PORTERÍA', 'VISITOR_EXIT', 'Registró la salida de un visitante'],
  ['POST', /\/departures\/verify-scan$/, 'PORTERÍA', 'DEPARTURE_VERIFY', 'Verificó un QR de salida'],
  ['POST', /\/departures\/record$/, 'PORTERÍA', 'DEPARTURE_RECORD', 'Registró una salida de estudiante'],
  ['POST', /\/departures\/hallway-check$/, 'PORTERÍA', 'HALLWAY_CHECK', 'Registró un control de pasillo'],
  ['POST', /\/departures\/temporary-passes$/, 'PORTERÍA', 'PASS_CREATE', 'Generó un pase temporal de recojo'],
  ['PATCH', /\/departures\/temporary-passes\/[^/]+\/cancel$/, 'PORTERÍA', 'PASS_CANCEL', 'Canceló un pase temporal'],
  ['PATCH', /\/departures\/students\/[^/]+\/autonomous-departure$/, 'PORTERÍA', 'AUTONOMOUS_DEPARTURE', 'Cambió la autorización de retiro autónomo'],

  // ── Comunicación ──────────────────────────────────────
  ['POST', /\/notifications\/broadcast\/preview$/, 'COMUNICACIÓN', 'NOTICE_PREVIEW', 'Calculó la audiencia de un aviso', true],
  ['POST', /\/notifications\/broadcast$/, 'COMUNICACIÓN', 'NOTICE_SEND', 'Envió un aviso masivo'],
  ['PATCH', /\/notifications\/(read-all|status|[^/]+\/read)$/, 'COMUNICACIÓN', 'NOTIF_READ', 'Marcó notificaciones como leídas', true],
  ['POST', /\/key-moments\/seen$/, 'COMUNICACIÓN', 'KEY_MOMENT_SEEN', 'Vio un momento clave', true],
  ['POST', /\/notifications\/test$/, 'COMUNICACIÓN', 'NOTIF_TEST', 'Envió una notificación de prueba'],
];

const FALLBACK_CATEGORY = 'OTROS';

const FALLBACK_VERB: Record<string, string> = {
  POST: 'Creó un registro',
  PUT: 'Actualizó un registro',
  PATCH: 'Actualizó un registro',
  DELETE: 'Eliminó un registro',
};

export function classifyAudit(method: string, route: string): AuditClassification {
  const path = (route || '').split('?')[0].replace(/\/+$/, '');
  const m = (method || '').toUpperCase();

  for (const [methods, re, category, action, description, skip] of RULES) {
    if (methods.split('|').includes(m) && re.test(path)) {
      return { category, action, description, skip };
    }
  }

  return {
    category: FALLBACK_CATEGORY,
    action: `${m}_OTHER`,
    description: FALLBACK_VERB[m] ?? 'Ejecutó una acción',
  };
}

export const AUDIT_CATEGORIES: string[] = Array.from(
  new Set([...RULES.map((r) => r[2]), FALLBACK_CATEGORY]),
).sort();
