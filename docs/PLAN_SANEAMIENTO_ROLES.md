# Plan — Saneamiento de roles y permisos (RBAC/ABAC)

Estado: **planificación** (2026-11-26). No se modificó código.
Contexto: hoy la unidad educativa tiene **Super Admin, Dirección y Portería** (además de docentes, estudiantes y tutores). Secretaría y Regencia existen en el sistema pero no en la institución; podrán existir en el futuro y se crearán desde el módulo RBAC.

---

## 1. Diagnóstico (lo que encontré en el código)

| # | Hallazgo | Efecto |
|---|---|---|
| R1 | `PermissionsSyncService` **borra y vuelve a crear los permisos de los 7 roles en cada arranque** de la API (`deleteMany` + `createMany`). | Cualquier cambio hecho en RBAC a esos roles **se pierde al reiniciar**. Los roles creados a mano no se tocan. |
| R2 | Se siembran SECRETARIA y REGENTE como roles activos, con funciones que hoy nadie ocupa. | Funciones clave (inscripciones, RUDE, carnets, disciplina, justificaciones) no están en el Director. |
| R3 | **No existe el rol PORTERO** ni permisos de portería en el catálogo. El módulo de salidas solo exige sesión. | Cualquier usuario puede operar la portería. |
| R4 | Varias acciones del Director se protegen con `MANAGE_ALL` (solo Super Admin): prórrogas, revocar prórrogas, resolver cambios de nota, gestionar roles. | El Director no puede hacer lo que el código dice "para el Director". |
| R5 | El rol no tiene marca de "sistema" ni de "plantilla"; la lista de roles protegidos está escrita a mano en `roles.service.ts` (incluye `ADMINISTRATIVO`, que no existe). | No se puede distinguir un rol fundacional de uno futuro. |
| R6 | El catálogo no tiene permisos para: salidas/portería, feriados, revisión de justificaciones, gestión de roles, prórrogas/cambios de nota. | Se usan permisos genéricos o `MANAGE_ALL`. |
| R7 | `SUPERADMIN_PASSWORD` cae a `admin123` si falta la variable. | Riesgo en producción. |

---

## 2. Modelo propuesto

**Roles activos hoy:** `SUPER_ADMIN`, `DIRECTOR`, `PORTERO`, `DOCENTE`, `ESTUDIANTE`, `PADRE`.
**Plantillas para el futuro (no activos):** `SECRETARIA`, `REGENTE`. Quedan disponibles en RBAC como "crear desde plantilla"; si ya existen en la base con usuarios, **no se borran**.
**Roles personalizados:** los crea el administrador desde RBAC con cualquier combinación del catálogo; la sincronización nunca los toca.

### Capacidades por rol activo

| Área | SUPER_ADMIN | DIRECTOR | PORTERO | DOCENTE | ESTUDIANTE | PADRE |
|---|---|---|---|---|---|---|
| Sistema (usuarios, roles, auditoría, institución) | Todo | Usuarios, institución, auditoría; roles según decisión 4 | — | — | — | — |
| Gestión académica (gestión, aulas, materias, horarios, carga horaria) | Todo | Todo | — | Lee su horario | Lee su horario | Lee horario del hijo |
| Secretaría (estudiantes, inscripciones, RUDE, carnets, actualizaciones) | Todo | Todo | — | Lee sus estudiantes | Su carnet | — |
| Notas | Todo | Lee todo, prórrogas, resolver cambios | — | Escribe las suyas | Las suyas | Las del hijo |
| Asistencia y justificaciones | Todo | Gestiona y revisa justificaciones, feriados | Escaneo de ingreso (si aplica) | Toma asistencia de sus clases | La suya | La del hijo + solicita |
| Disciplina y citaciones | Todo | Gestiona | — | — (futuro: observaciones) | Lee las suyas | Lee/confirma citaciones |
| Salidas | Todo | Lee historial, configura retiro autónomo | Verifica QR, registra salida, historial del día | — | — | Pases temporales, retiro autónomo del hijo |
| Cierre anual y boletines | Todo | Todo | — | — | Su boletín | Boletín del hijo |

---

## 3. Fases

**S1 — Catálogo de permisos (aditivo)**
Agregar: `read:all:Departure`, `create:any:Departure` (verificar y registrar salida), `manage:all:Departure` (configuración), `manage:all:Holiday`, `manage:all:GradeExtension`, `resolve:all:GradeChangeRequest`, `manage:all:Role`. Mantener todos los existentes.

**S2 — Controladores**
- Departures: exigir permisos (hoy ninguno).
- Reemplazar las compuertas `MANAGE_ALL` que son del Director por los permisos específicos de S1.
- Restringir `POST /notifications/test` (solo desarrollo) y los GET abiertos (aulas, horarios por aula, materias) con permiso o validación de pertenencia.
- Cambios aditivos: el web-admin sigue funcionando porque Super Admin conserva todo.

**S3 — Política de sincronización**
- Los roles fundacionales se **crean con sus permisos por defecto una sola vez**; en arranques posteriores solo se **agregan** permisos nuevos del catálogo que correspondan (no se quitan los que el administrador haya dado).
- Acción explícita "Restablecer a valores de fábrica" para volver al estado por defecto.
- Columnas nuevas en `Role` (migración aditiva): `isSystem` y `isTemplate`. La lista de roles protegidos deja de estar escrita en el código.
- SECRETARIA y REGENTE pasan a plantillas (`isTemplate = true`); sin usuarios se pueden ocultar de los selectores de asignación.

**S4 — Datos existentes**
- Informe previo: qué usuarios tienen SECRETARIA/REGENTE/ADMINISTRATIVO y qué permisos reales tiene hoy cada rol en la base.
- Sin borrados. Los usuarios con esos roles conservan acceso.
- Normalizar alias (`ADMINISTRATIVO`, `ADMIN`, `TUTOR`, `REGENCIA`).

**S5 — Web y móvil**
- Web: el menú ya se arma por permisos; revisar guardas de ruta de Salidas/Asistencia para PORTERO; bloquear inicio de sesión web de PADRE/ESTUDIANTE.
- RBAC (web-admin, requiere tu visto bueno): botón "Crear desde plantilla", insignia "Sistema/Plantilla", restablecer roles.
- Móvil: enrutar por rol (DIRECTOR y PORTERO ya no caen en panel docente/estudiante); definir pantalla según decisión 3.

**S6 — Pruebas**
- Prueba automática de la matriz rol × endpoint generada desde el código (falla si una ruta queda sin permiso o si un rol activo pierde algo que necesita).
- Prueba de contrato web↔API (de la auditoría).

**S7 — Seguridad**
- En producción exigir `SUPERADMIN_PASSWORD` (sin valor por defecto) y forzar cambio al primer ingreso.

---

## 4. Riesgos

- Cambiar la política de sincronización modifica el comportamiento al arrancar: probar primero en una copia de la base.
- Quitar SECRETARIA/REGENTE de los activos no debe dejar usuarios sin rol: por eso no se borran.
- Todas las compuertas nuevas deben dejar a SUPER_ADMIN con acceso total para no romper el web-admin.

## 5. Decisiones tomadas e implementación

1. SECRETARIA y REGENTE → **plantillas** (`isTemplate`): no se asignan hoy, se conservan en RBAC para crear roles a partir de ellas. Filas/usuarios existentes no se borran.
2. Permisos de roles fundacionales → **se conservan entre reinicios** (la sincronización solo agrega permisos faltantes cuando sube `ROLE_DEFAULTS_VERSION`); botón/endpoint **restablecer** (`POST /roles/:id/reset-defaults`).
3. PORTERO → **solo móvil** (verificar QR de salida, registrar retiro, historial del día). Escaneo de ingreso/asistencia: futuro.
4. Gestión de roles → **solo Super Admin** (`MANAGE_ALL` en `/roles`).

### Hecho
- API: `Role.isSystem/isTemplate/seedVersion` + migración `20261126000000_roles_system_and_templates`; `role-defaults.constant.ts`; sync no destructiva; `createRole` real (nombre normalizado, `permissionIds`, `templateName`); `reset-defaults`; `activate`; SUPER_ADMIN no editable; borrado protegido por `isSystem`; `SUPERADMIN_PASSWORD` obligatoria en producción.
- Permisos nuevos: `read/create/manage Departure`, `manage GradeExtension`, `manage GradeChangeRequest`; `departures.controller` ahora usa `PermissionsGuard`; `POST /system-notifications/test` oculto en producción.
- Móvil: panel PORTERO (`/dashboard/portero`), pantalla `/dashboard/web-only` para DIRECTOR/SUPER_ADMIN/SECRETARIA/REGENTE, ruteo en login y splash.

### Pendiente (requiere tu aprobación / fuera de alcance)
- Web-admin: UI «crear rol desde plantilla», botón restablecer/activar; corregir rutas F1–F4 de la auditoría; bloquear login web a PADRE/ESTUDIANTE; shell responsivo; tokens de diseño unificados.
- GETs abiertos (classrooms, timetables/classroom, subjects/:id).
- Portero: escaneo de ingreso/asistencia.

## Pantallas nuevas (web-admin)
- **Feriados**: menú de cada gestión en Años Académicos (`manage:all:Attendance`). API: `DELETE attendance/holidays/:id`, duplicados → 409.
- **Avisos y Comunicados** (`/notices`, `manage:all:Notice`; Dirección y Super Admin): redacta aviso, elige roles o cursos (+ padres/estudiantes/docentes), confirma con conteo de destinatarios y dispositivos. Cada aviso crea notificación en la bandeja de la app y envía push FCM (`data.type = SYSTEM_NOTICE`). Historial en `notice_broadcasts`.
- **Vínculos de tutores** (`manage:all:GuardianLink`): acción "Tutores vinculados" en Estudiantes. API `guardian-links/*` (listar, buscar, vincular, editar parentesco/recojo, desvincular; no permite dejar al estudiante sin tutor).
- Tras desplegar: `npx prisma migrate deploy && npx prisma generate`; subir `ROLE_DEFAULTS_VERSION` ya aplicado (3) añade los permisos nuevos a Dirección.
