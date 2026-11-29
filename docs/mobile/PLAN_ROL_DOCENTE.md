# Plan — Rol DOCENTE (app móvil)

Estado: **solo planificación**, sin código. Fecha: 2026-11-25.

## 1. Estado actual (móvil, `features/dashboard`)

| Pestaña | Estado | Detalle |
|---|---|---|
| Inicio | Parcial | Horario de hoy real (`todayScheduleProvider`); "ALERTAS ACADÉMICAS" hardcodeado; sin campana, sin banner offline |
| Cursos | Parcial | Lista real (`/teacher-assignments` + `/classrooms`); el tap abre `course_detail_screen.dart` |
| Detalle de curso | **100% mock** | Estudiantes, promedio y "GUARDAR CALIFICACIONES" son datos fijos |
| Asistencia | Real | QR + manual + sync offline (`/attendance/schedule|classroom|bulk|scan`) |
| Perfil | Real | Pendiente de rediseño |
| Dashboard | Estilo antiguo | `StatefulWidget`, 4 tabs, sin el sistema de diseño nuevo |

## 2. Lo que la API ya ofrece (sin cambios)

- `GET /teacher-assignments` → filtrado por ABAC al docente logueado.
- Notas trimestrales: `GET /grades/assignment/:id/trimester/:id` (planilla: matrícula + estudiante + nota), `PUT /grades`, `PATCH /grades/bulk`. Rangos: SER 0-10, SABER 0-45, HACER 0-40, AUTO 0-5.
- Evaluación continua: `POST /continuous-assessment/items`, `GET items/assignment/:id/trimester/:id`, `PUT items/:id/scores`, `DELETE items/:id`, promedios y `POST sync` (consolida a libreta).
- Trimestre cerrado → 403 salvo prórroga (`isOpen` + `GradeSubmissionExtension`).
- Solicitudes de cambio de nota: `POST /grades/change-requests`.
- `GET /trimesters/year/:academicYearId` (lectura abierta).
- Notificaciones del usuario (ya usadas en estudiante/tutor).

## 3. Brechas

1. Detalle de curso sin conexión (la mayor).
2. No hay API de "alertas" para el docente (notas sin cargar, trimestre por cerrar).
3. Docente sin permisos de disciplina → no puede registrar incidentes desde la app (decisión).
4. Falta una vista de lista de estudiantes del curso con resumen (asistencia/nota) — requiere endpoint aditivo.
5. Rediseño visual y shell pendientes.

## 4. Pantallas propuestas

**Shell**: 5 pestañas (INICIO, CURSOS, ASISTENCIA, NOTAS?, PERFIL) o mantener 4 con Notas dentro de Curso (recomendado: 4). Campana de notificaciones, banner offline, animaciones del sistema de diseño.

1. **Inicio**: saludo, próxima clase, horario de hoy, alertas reales (trimestre abierto/cierra en N días, cursos sin notas cargadas, asistencia de hoy sin tomar).
2. **Cursos**: tarjetas materia+curso con nº estudiantes y estado del trimestre.
3. **Detalle de curso** (3 pestañas):
   - *Estudiantes*: lista real con búsqueda.
   - *Notas*: selector de trimestre; planilla SER/SABER/HACER/AUTO con validación de rangos, total calculado, guardado masivo (`PATCH /grades/bulk`), bloqueo visual si trimestre cerrado.
   - *Evaluación continua*: actividades por dimensión, crear/eliminar, cargar puntajes, promedios, "consolidar a libreta".
4. **Asistencia**: conservar lógica; solo rediseño visual y selector de fecha/mes.
5. **Perfil**: rediseño + carga horaria + cerrar sesión.

## 5. Endpoints aditivos (opcionales)

- `GET /teacher-assignments/my-overview` → cursos con conteo de estudiantes, trimestre activo y % de notas cargadas (para alertas e Inicio).
- `GET /attendance/teacher/today-status` → clases de hoy con asistencia tomada / pendiente.
Ambos solo lectura, filtrados por `req.user.userId`.

## 6. Seguridad

- Toda escritura ya valida propiedad (`verifyAssignmentOwnership`); no se toca.
- Trimestre cerrado: la app deshabilita edición y muestra el motivo; el servidor sigue siendo la autoridad.
- No exponer CI ni datos innecesarios de estudiantes en la lista móvil.
- Web-admin no se modifica; todo cambio de API es aditivo.

## 7. Fases

- **F0** Shell + diseño + Inicio con alertas reales (+ `my-overview`).
- **F1** Detalle de curso: estudiantes + planilla de notas.
- **F2** Evaluación continua.
- **F3** Rediseño de Asistencia y Perfil, notificaciones.
- **F4** (opcional) Solicitud de cambio de nota, disciplina, observaciones.

## 8. Decisiones abiertas

1. ¿Evaluación continua en móvil (F2) o solo notas trimestrales?
2. ¿El docente podrá registrar incidentes de disciplina desde la app?
3. ¿Alertas calculadas en la app o con endpoint `my-overview`?
4. ¿Edición de notas offline (con cola de sincronización) o solo en línea?
5. ¿Incluir solicitud de cambio de nota (trimestre cerrado) en esta etapa?
