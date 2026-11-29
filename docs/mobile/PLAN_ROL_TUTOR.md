# Plan del rol Tutor / Padre de familia (app móvil)

Documento de planificación. **Estado: implementado (2026-11-26)**. Las decisiones pendientes se aprobaron en bloque: incluye Salidas, retiro de la pestaña Mensajes de ejemplo, endurecimiento de seguridad y justificaciones desde la app.

## 1. Estado actual (hallazgos)

Panel `ParentDashboard` con 4 pestañas: Inicio, Notas, Mensajes, Perfil.

| Pestaña | Estado real |
|---|---|
| Inicio | Mixta. Nombre del hijo desde el perfil. Citaciones vía API (con modelo desalineado, ver pendientes). "Promedio actual" fijo en `S/N`; "Sin novedades hoy" estático. |
| Notas | **Conectada** (`GET /grades/student/:id` con validación de vínculo). Diseño anterior, sin el nuevo sistema de diseño. |
| Mensajes | **100 % de ejemplo** (texto fijo "Prof. Carlos", "Dirección General"). La API no tiene módulo de mensajería docente-padre. |
| Perfil | **Datos fijos** ("Juan Pérez", "Ana Pérez"); hijos no vienen de la API. Dispositivos/PIN/logout sí funcionan. |

## 2. Qué ofrece hoy la API para el tutor

| Capacidad | Endpoint | Estado |
|---|---|---|
| Perfil y lista de hijos (curso, CI) | `GET /guardians/me` (`READ_OWN_GUARDIAN`) | OK |
| Boletín de un hijo | `GET /grades/student/:studentId` | OK, valida vínculo |
| Citaciones | `GET /discipline/citations/my-citations`, `PATCH .../:id/confirm` | OK |
| Pases de retiro temporal | `POST/GET /departures/temporary-passes`, `PATCH .../:id/cancel` | OK, valida vínculo |
| Retiro autónomo (secundaria) | `PATCH /departures/students/:id/autonomous-departure` | **Sin validar permisos ni vínculo** |
| Notificaciones | `GET /notifications`, `PATCH :id/read`, `PATCH read-all` | OK (ya integrado en el rol estudiante) |
| Asistencia del hijo | — | **No existe** para tutor |
| Conducta/kárdex del hijo | `GET /discipline/records` | Existe pero **abierto a cualquier usuario autenticado** |
| Horario del hijo | `GET /timetables/classroom/:id` | Existe (lectura abierta); falta endpoint ligado al hijo |
| Feriados | `GET /attendance/holidays` | El rol PADRE **no** tiene el permiso requerido |
| Historial de salidas del hijo | `GET /departures/history` | Pensado para portería, no para el tutor |

**Clave de diseño:** el rol `PADRE` solo tiene el permiso `READ_OWN_GUARDIAN`. No se tocarán los roles (podría afectar web-admin).
Los endpoints nuevos irán bajo `/guardians/students/:studentId/...`, protegidos con `READ_OWN_GUARDIAN` y una verificación
`assertGuardianOfStudent(userId, studentId)` que consulta `StudentGuardian`.

## 3. Alcance propuesto (pantallas)

Navegación: **INICIO · SEGUIMIENTO · SALIDAS · AVISOS · PERFIL**

0. **Selector de hijo global** (chip superior, persistido): todo el panel se filtra por el hijo elegido.
1. **Inicio**: tarjetas del hijo — clases de hoy, promedio del trimestre, asistencia del mes, citaciones pendientes, sanciones activas.
2. **Seguimiento** (pestañas internas): Notas (boletín + evolución) · Asistencia (filtro por mes) · Conducta (kárdex) · Horario (día/semana).
3. **Salidas**: crear pase temporal (persona autorizada, CI, parentesco, fecha/hora → QR), listar, cancelar; interruptor de retiro autónomo (solo secundaria).
4. **Avisos**: notificaciones (campana ya existente) + citaciones (detalle y "confirmar asistencia"). Reemplaza la pestaña Mensajes de ejemplo.
5. **Perfil**: datos reales del tutor, hijos vinculados con su curso, dispositivos, PIN, cerrar sesión.

Fuera de alcance de esta etapa (requieren API/producto): chat docente-padre, justificación de inasistencias por el tutor, calendario de evaluaciones, pagos.

## 4. Cambios en la API (aditivos)

Todos en `api/src/guardians/` (controller + service + DTOs), sin modificar módulos existentes salvo reutilizar sus servicios:

| Endpoint nuevo | Devuelve |
|---|---|
| `GET /guardians/students/:studentId/attendance-summary?month=YYYY-MM` | Mismo contrato que `/attendance/my-summary` |
| `GET /guardians/students/:studentId/discipline` | Mismo contrato que `/discipline/my-records` |
| `GET /guardians/students/:studentId/schedule` | Horario semanal del hijo |
| `GET /guardians/students/:studentId/holidays` (opcional) | Feriados de la gestión activa |

Para no duplicar lógica, se extraerán métodos internos por `studentId` en los servicios (`getMyAttendanceSummary` → núcleo por estudiante).
Con pruebas unitarias del helper de vínculo.
Endurecimiento recomendado (decisión pendiente, ver `PENDIENTES_ROL_ESTUDIANTE.md`): guard + vínculo en `autonomous-departure` y `GET /discipline/records`.

## 5. Arquitectura móvil

- Misma estructura que estudiante: `data/models`, `data/repositories`, `presentation/providers` (StateNotifier + `legacy.dart`), vistas en `views/parent/`.
- `selectedChildProvider` (id del hijo) + providers por hijo (`family`) que se reinician al cambiar de hijo o de usuario.
- Reutilizar `core/widgets` (Reveal, SwissCard, ScoreRing, AnimatedBar, Skeleton, estados vacío/error) y `AppMotion`.
- Extraer a widgets compartidos lo visual ya hecho para estudiante (selector de periodo, hero de promedio, selector de mes, tarjeta de conducta)
  para no copiar código entre roles.
- Corregir `ParentCitationModel` (`citationNumber`, `scheduledDate`, `student.names/lastName*`) y `disciplineMobileRepository`.

## 6. Fases propuestas

| Fase | Contenido | Toca API |
|---|---|---|
| F0 | Fundaciones: selector de hijo, providers por hijo, modelo de citaciones corregido, `/guardians/me` real | No |
| F1 | API: helper de vínculo + endpoints de asistencia, conducta y horario del hijo + tests | Sí (aditivo) |
| F2 | Inicio y Seguimiento (notas, asistencia, conducta, horario) con el nuevo diseño | No |
| F3 | Avisos: notificaciones + citaciones (detalle/confirmar) | No |
| F4 | Salidas: pases temporales con QR y retiro autónomo (+ endurecimiento) | Opcional |
| F5 | Perfil real + pulido, estados offline, verificación | No |

## 7. Decisiones pendientes

1. ¿Incluir **Salidas / pases temporales** en esta etapa? (recomendado: sí, es lo más valioso para el tutor).
2. **Mensajes**: ¿quitar la pestaña de ejemplo ahora y dejar el chat para una etapa futura con API propia? (recomendado: sí).
3. ¿Aprobar el **endurecimiento de seguridad** de `autonomous-departure` y `discipline/records`? (recomendado: sí, antes de exponerlos).
4. ¿El tutor puede **justificar inasistencias** desde la app? Requiere flujo de aprobación nuevo en la API.

## 8. Implementación (resumen real)

**API (aditivo):**
- `GET /guardians/students/:studentId/attendance-summary?month=`, `.../discipline`, `.../justifications`, `POST .../justifications`, `GET /guardians/holidays`.
- Horario del hijo: no hizo falta endpoint nuevo; `GET /timetables/my-schedule` ya devuelve `children[]` para tutores.
- Helper `assertGuardianOfStudent` + `common/helpers/student-access.helper.ts`; pruebas en `guardians/__tests__`.
- Revisión de justificaciones por personal: `GET /attendance/justifications/pending` y `PATCH /attendance/justifications/:id/review` (`MANAGE_ALL_ATTENDANCE`).
  **Web-admin no tiene aún pantalla para revisarlas**; hasta entonces las solicitudes quedan en estado PENDING.
- Endurecimiento: `GET /discipline/records` (estudiantes y tutores solo ven lo suyo) y `PATCH /departures/students/:id/autonomous-departure` (personal con gestión o tutor vinculado).
  Se hizo por propiedad y no con un guard global para no bloquear al personal del web-admin.
- `GET /guardians/me` ahora incluye `level` y `allowsAutonomousDeparture` por hijo.

**Móvil:** panel de 5 pestañas (Inicio, Seguimiento, Salidas, Avisos, Perfil) con selector global de hijo.
Se corrigió `ParentCitationModel` y el campo `responseNotes` al confirmar una citación.
Los widgets de asistencia, conducta y horario semanal se compartieron con el rol estudiante.

## 9. Extras posteriores (2026-11-26)

Implementados sin cambios de API (solo `GET /institutions/current`, ya abierto a usuarios con sesión):

- Estado por materia (APROBADA / REPROBADA) y aviso "N materias en riesgo" en Notas.
- Tarjeta "Próxima clase" en Inicio (hoy o el siguiente día con clases).
- Alerta en Inicio con 3 o más faltas sin justificar en el mes.
- Botón "JUSTIFICAR" en cada falta o atraso; abre el formulario con la fecha precargada.
- Perfil: tarjeta "Unidad educativa" con llamar y escribir (requiere `queries` de `tel` y `mailto` en AndroidManifest, ya agregados).

Pendiente para el futuro:

- Compartir el carnet del hijo (requiere endpoint nuevo para el tutor).
- Pantalla de web-admin para revisar justificaciones.
- Umbral de la alerta de faltas configurable por la institución (hoy fijo en 3).
