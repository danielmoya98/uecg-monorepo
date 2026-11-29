# Pendientes del rol Estudiante (app móvil)

Estado al 2026-11-25. El rol estudiante quedó funcional y conectado a la API; esto es lo que se dejó fuera a propósito
o se detectó en el camino. Nada de esto rompe lo ya entregado.

## 1. Funcionalidad no implementada

| Ítem | Estado | Qué hace falta |
|---|---|---|
| Calendario de feriados | **Hecho para el tutor (pestaña Seguimiento → Horario). Falta la vista del estudiante** | `GET /attendance/holidays` y el modelo `Holiday` ya existen. El rol ESTUDIANTE tiene `READ_OWN_TIMETABLE`, que el endpoint acepta. Solo falta la pantalla (lista/mes de feriados y días no lectivos). *(Nota: en un informe previo se dijo por error que la API no tenía feriados; sí los tiene.)* |
| Fechas de evaluación / calendario académico | Requiere API nueva | No existe modelo de eventos o evaluaciones. Haría falta tabla + endpoint + pantalla de gestión en web-admin. Decisión de producto pendiente. |
| Notificaciones: navegación al tocar | Pendiente | `AppNotificationModel.link` llega de la API pero se desconoce el formato (ruta web, id, deep link). Definir un contrato (p. ej. `type` + `entityId`) y mapearlo a rutas de GoRouter. |
| Notificaciones push en primer plano | Pendiente | Existe `push_notification_service.dart` (FCM); falta mostrar aviso local y refrescar el contador de la campana al recibir. |
| Foto de perfil | Pendiente | No hay endpoint de subida de foto de estudiante utilizable desde la app. Definir almacenamiento (Cloudinary/S3/local) antes. |
| Historial de gestiones anteriores | Pendiente | `buildStudentGradesReport` solo devuelve la gestión ACTIVA. Para ver años pasados hay que añadir `?academicYearId=`. |

## 2. Deuda técnica detectada (no tocada)

- ~~Citaciones del tutor~~: **resuelto** en el rol Tutor (ruta, modelo y campo `responseNotes` corregidos).
- `api_client` envía el refresh token en todas las peticiones (debería ir solo al endpoint de refresh).
- `api/dump.rdb` está versionado en git (debería estar en `.gitignore`).
- Login/registro y vistas de Docente no están rediseñados con el nuevo sistema de diseño.
- Los archivos nuevos del móvil quedaron con saltos de línea LF; el resto del repo usa CRLF
  (`git diff --ignore-cr-at-eol` muestra solo los cambios reales). Conviene un `.gitattributes`.

## 3. Riesgos de seguridad detectados en la API (no tocados, requieren decisión)

- ~~`GET /discipline/records` y `PATCH /departures/.../autonomous-departure`~~: **endurecidos** (ver `PLAN_ROL_TUTOR.md`, sección 8).
- Los demás endpoints de `/departures` y `/discipline/citations*` solo usan `AuthGuard('jwt')`; la validación de vínculo existe en algunos
  servicios (`createTemporaryPass`, `getMyTemporaryPasses`) pero no en todos.
- Recomendación: endurecer con `PermissionsGuard` + `@RequirePermissions` y verificación de vínculo antes de exponerlos en la app del tutor.

## 4. Endpoints nuevos agregados para el rol Estudiante (desplegar API)

- `GET /attendance/my-summary?month=YYYY-MM`
- `GET /discipline/my-records`
- `GET /identity/my-card`
