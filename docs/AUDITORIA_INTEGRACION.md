# Auditoría de integración — Web Admin · App móvil · API

Fecha: 2026-11-26 · Tipo: **solo análisis** (no se modificó código).
Método: lectura estática del repositorio y cruce automático de rutas (165 endpoints de la API contra las llamadas del web-admin y de la app). Nada se ejecutó contra un servidor, por lo que los hallazgos deben confirmarse con una prueba real antes de corregir.

---

## 1. Resumen ejecutivo

| Área | Estado |
|---|---|
| Móvil ↔ API | Consistente: las llamadas de la app coinciden con rutas existentes (0 desajustes) |
| Web-admin ↔ API | **10 llamadas apuntan a rutas que no existen** (evaluación continua, prórrogas, Pre-SIE, sanciones) |
| Seguridad por permisos | Módulo de salidas sin control de permisos; varios GET abiertos a cualquier sesión |
| Roles | Definidos, pero con huecos (Director sin disciplina ni cierre anual) y la app móvil enruta mal a 3 roles |
| Diseño | Paleta ya compartida (azul `#000089`, mismos grises); falta una fuente única y modo oscuro en móvil |
| Responsividad web | Sin menú móvil: el panel no es usable en teléfono |

---

## 2. Fallas encontradas (priorizadas)

### Críticas — rompen funciones hoy

**F1. Evaluación continua del web no coincide con la API (404).**
El web llama `/grades/continuous-assessment/...`; la API expone `/grades/continuous/...` con otra forma:

| Web llama | API tiene |
|---|---|
| `GET /grades/continuous-assessment/items?teacherAssignmentId&trimesterId` | `GET /grades/continuous/items/assignment/:a/trimester/:t` |
| `POST …/items/:id/scores` | `PUT /grades/continuous/items/:id/scores` |
| `POST …/sync-to-trimester` | `POST /grades/continuous/sync` |
| `GET …/summary` | `GET /grades/continuous/averages/assignment/:a/trimester/:t` |
| `GET …/items/:id/scores` | no existe |
Archivo: `web-admin/src/features/grades/api/grades.service.ts`.

**F2. Prórrogas:** el web llama `GET /grades/extensions/check-active`; la API ofrece `GET /grades/extensions/my-active`.

**F3. Matriz Pre-SIE:** el web llama `/grades/pre-sie/classrooms/:id/trimesters/:id`; la API tiene `/grades/pre-sie/classroom/:id/trimester/:id` (singular).

**F4. Sanciones disciplinarias:** el web llama `PATCH /discipline/records/:id/sanction`; esa ruta no existe en la API (solo hay creación de registros y citaciones).

> Nota: la documentación de certificación QA da estos módulos por aprobados. Es probable que las pruebas usen mocks (msw) y no la API real. Recomendado: agregar una prueba de contrato que falle si el web llama una ruta inexistente.

**F5. Módulo de salidas sin permisos.** `departures.controller` solo exige sesión. Cualquier usuario autenticado (incluido un estudiante o un padre) puede consultar `GET /departures/history`, registrar una salida (`/record`), verificar QR y usar `/hallway-check`. Solo el cambio de retiro autónomo y los pases temporales validan vínculo en el servicio.

**F6. Enrutamiento de roles en la app móvil.** Login y splash solo reconocen DOCENTE/DIRECTOR (→ panel docente), PADRE/TUTOR (→ panel tutor); **todo lo demás cae en el panel estudiante** (SECRETARIA, REGENTE, SUPER_ADMIN). Además DIRECTOR entra al panel docente, ve todos los cursos y no puede guardar notas (no tiene `UPDATE_OWN_GRADE`).

### Altas

**F7. Endpoints abiertos a cualquier sesión:** `GET /classrooms` y `/classrooms/:id`, `GET /timetables/classroom/:id` y su PDF, `GET /subjects/:id`, `GET /auth/security-logs` (revisar alcance) y **`POST /notifications/test`** (cualquiera puede generarse notificaciones; debería existir solo en desarrollo).

**F8. Permisos del DIRECTOR (valores por defecto):** no tiene permisos de disciplina ni citaciones, ni de cierre anual, ni `MANAGE_ALL`. Por eso solo SUPER_ADMIN puede crear prórrogas, revocarlas o resolver solicitudes de cambio de nota, aunque el código comenta "Para el Director". Los roles se editan en RBAC, así que hay que confirmar contra la base real; si el Director los tiene allí, la sincronización por defecto está desactualizada.

**F9. Web sin restricción por tipo de usuario.** No se evidencia un bloqueo para que PADRE o ESTUDIANTE inicien sesión en el web-admin (aterrizarían en un panel sin permisos).

**F10. Nombres de rol inconsistentes:** `ADMINISTRATIVO` (retrocompatibilidad), `ADMIN`, `TUTOR`, `REGENCIA` aparecen en código pero no son roles definidos (`SUPER_ADMIN, DIRECTOR, SECRETARIA, REGENTE, DOCENTE, ESTUDIANTE, PADRE`).

### Medias

**F11. Flujos a medias:**
- Solicitudes de justificación del tutor (nuevas): sin pantalla de revisión en el web; los endpoints existen. El panel actual del web (`justifications-panel`) trabaja con faltas ya registradas, no con solicitudes.
- Feriados: `GET/POST /attendance/holidays` sin pantalla en el web; el móvil los muestra pero nadie puede cargarlos desde la interfaz.
- `PATCH /students/fcm-token` duplica a `/auth/fcm-token` (sin uso).
- `GET /annual-closure/my-report` y `student-report/:id`: sin uso en ninguna app (boletín anual del estudiante/tutor).

**F12. Higiene del repositorio:** `api/dump.rdb` versionado; `web-admin/scratch` (3 archivos) y 21 capturas en `docs/qa-certification` versionadas; móvil con una sola prueba (`widget_test.dart`, probablemente la plantilla). `GET /departures/history` acepta `limit` sin tope.

---

## 3. Alcance por rol (hoy)

| Rol | Web-admin | App móvil | Observaciones |
|---|---|---|---|
| SUPER_ADMIN | Todo (21 módulos) | Cae en panel estudiante (F6) | Debería no usar móvil o tener panel propio |
| DIRECTOR | Gestión académica, usuarios, institución, auditoría, lectura de notas, asistencia | Entra al panel docente | Sin disciplina ni cierre anual por defecto (F8) |
| SECRETARIA | Inscripciones, RUDE, estudiantes, carnets, lectura de notas | Cae en panel estudiante | Bien acotada |
| REGENTE | Asistencia, licencias, disciplina, citaciones | Cae en panel estudiante | Falta pantalla de revisión de solicitudes de justificación y feriados |
| DOCENTE | Notas propias, asistencia, horario | Panel docente (notas trimestrales, asistencia QR/manual, horario) | Falta evaluación continua en móvil |
| ESTUDIANTE | No debería usarlo | Panel estudiante completo | Falta bloquear web |
| PADRE | No debería usarlo | Panel tutor completo | Falta bloquear web |

**Roles/funciones sin dueño claro:** Portería (escaneo de salidas) no tiene rol propio: hoy lo puede ejecutar cualquier sesión. Recomendado crear `PORTERO` con permisos de salidas únicamente.

---

## 4. Vistas y flujos que faltan

**Web-admin**
1. Bandeja de **solicitudes de justificación** de tutores (aprobar/rechazar con motivo; el endpoint ya existe).
2. **Calendario de feriados** y actividades (alimenta a las apps).
3. **Comunicados/avisos** a cursos o a todos (hoy "Avisos" del tutor solo muestra citaciones).
4. Gestión de **tutores y vínculos** (ver, vincular, desvincular hijos; hoy solo se ve desde estudiantes).
5. Consulta de **boletín anual** por estudiante (endpoints `annual-closure/*-report` sin uso).
6. Panel de **sesiones/dispositivos** para administradores (revocar) y de **errores de sincronización** de las apps.

**Móvil**
1. Docente: evaluación continua, recuperación, solicitud de cambio de nota, disciplina.
2. Estudiante y tutor: boletín anual, feriados/calendario, notificaciones con navegación, foto de perfil.
3. Directivos (Director/Regente): panel ligero de consulta (asistencia del día, citaciones pendientes, aprobar justificaciones).

**Flujos a diseñar de punta a punta**
- Justificación: tutor solicita → regente revisa → falta pasa a justificada → notificación al tutor.
- Cambio de nota con trimestre cerrado: docente solicita → director resuelve → notificación.
- Prórroga: director otorga → docente ve banner y puede editar (hoy el móvil solo lee el estado del trimestre).
- Salida escolar: tutor autoriza/pase temporal → portero verifica → registro → notificación al tutor (definir rol portero).
- Alta de cuenta: auto-registro público (`register-guardian/student`) vs. alta desde la institución; definir verificación para que un desconocido no se vincule a un estudiante.

---

## 5. Sistema de diseño unificado

**Lo que ya coincide:** azul institucional `#000089`, texto `#111827`, gris `#6B7280`, línea `#E5E7EB`, estilo suizo (microetiquetas en mayúsculas, bordes finos).

**Brechas**
- Tres fuentes de verdad: variables CSS del web, `AppTheme` del móvil y estilos de la landing.
- Móvil sin modo oscuro (el web sí, con azul `#3B82F6`).
- Estados (éxito/alerta/peligro) definidos en el móvil; en el web se usan clases ad hoc.
- Componentes equivalentes con distinto nombre: `SwissCard`/`SwissTableContainer`, `StatusPill`/badges, `AppEmptyState`/`SwissEmptyState`.

**Propuesta**
1. Archivo único `design/tokens.json` (colores claro/oscuro, radios, espaciados, tipografía Jost, duraciones de movimiento).
2. Script que genere `tokens.css` (web y landing) y `app_tokens.dart` (móvil). Cambio de color = un solo commit.
3. Catálogo mínimo de componentes con el mismo nombre en ambos lados: Card, Pill, EmptyState, ErrorState, Skeleton, Stat tile, Selector de mes/trimestre, Hoja inferior/Drawer.
4. Modo oscuro en móvil a partir de los mismos tokens.
5. Reglas de movimiento compartidas (ya existen en móvil: easeOutQuart, escalonado, respeto a "reducir movimiento"; falta en el web).

---

## 6. Responsividad del web-admin

Hallazgos:
- `PrivateDashboardLayout` es `flex h-screen` con el menú lateral fijo de 270 px (o 80 px colapsado): **no hay menú tipo cajón en pantallas pequeñas**; el área útil en un teléfono queda casi vacía.
- `main` usa `p-8` fijo.
- 2 tablas sin contenedor con scroll (`attendance-monitor`, `PreviewExcelDrawer`); ~19 usos de `min-w-[...]` fijos; ~11 grillas con 3+ columnas sin variantes `sm/md/lg`.
- Aun así hay base: 352 usos de prefijos responsivos y viewport correcto.

Plan sugerido
1. **Shell responsivo:** menú lateral como cajón con botón hamburguesa bajo `lg`; barra superior compacta; `p-4 md:p-6 lg:p-8`.
2. **Tablas:** bajo `md`, mostrar tarjetas (una por fila) usando un componente `ResponsiveTable` que reciba columnas y definición de tarjeta; mantener `SwissTableContainer` solo para escritorio.
3. **Drawers:** pantalla completa bajo `sm`.
4. **Formularios y filtros:** apilar en una columna; botones de acción fijos abajo.
5. **Criterio de calidad:** capturas automáticas (ya existe `qa:screenshots`) a 360, 768 y 1280 px por módulo.

---

## 7. Recomendaciones, en orden

**P0 (esta semana)**
1. Alinear F1–F4 (preferible cambiar el web a las rutas de la API, que ya usa la app móvil). Agregar prueba de contrato web↔API.
2. Proteger `departures` con permisos (rol/permiso de portería y de lectura de historial) y quitar o restringir `POST /notifications/test`.
3. Enrutamiento móvil por rol: Director/Regente/Secretaría/Super admin → pantalla "usa el panel web" o panel de consulta; evitar que caigan al panel estudiante.

**P1 (próximo sprint)**
4. Confirmar y corregir permisos del Director (disciplina, citaciones, cierre anual, prórrogas, resolución de cambios de nota).
5. Restringir los GET abiertos (F7) con permisos o validación de pertenencia.
6. Bloquear login web para PADRE/ESTUDIANTE (o redirigir con mensaje).
7. Bandeja de justificaciones y calendario de feriados en el web.
8. Shell y tablas responsivas del web.

**P2**
9. Tokens de diseño compartidos y modo oscuro móvil.
10. Evaluación continua y solicitud de cambio de nota en móvil.
11. Rol PORTERO; normalizar nombres de rol (retirar ADMINISTRATIVO/ADMIN/TUTOR/REGENCIA o documentarlos como alias).
12. Comunicados y boletín anual.

**P3**
13. Pruebas: contrato web↔API, unitarias móvil (cola de notas), e2e de los flujos de la sección 4.
14. Limpieza: `dump.rdb`, `scratch`, capturas fuera de git; tope al `limit` de paginación.

---

## 8. Límites de esta auditoría

- Análisis estático: no se ejecutó la API, el web ni la app; los desajustes de ruta salen de comparar texto y deben confirmarse.
- Los permisos por defecto se leyeron del servicio de sincronización; la base real puede haberse editado desde RBAC.
- La responsividad se evaluó por el código (clases y estructura), no con capturas por tamaño.

## Correcciones posteriores

- La sincronización de arranque sobrescribía los permisos de los roles cada vez (ahora es no destructiva).
- `createRole` siempre fallaba (ahora crea roles personalizados).
- `PermissionsGuard` no es global: se aplica por controlador; `departures` no lo tenía (corregido).
- Detalle en `PLAN_SANEAMIENTO_ROLES.md`.
