# 🎓 Certificación Integral y Auditoría Operativa para el Rol DIRECTOR
**Unidad Educativa Colegio Che Guevara (UECG)**  
*Fecha de Certificación:* Octubre 2026  
*Nivel de Autorización Auditado:* **DIRECTOR (Máxima Autoridad Pedagógica y Administrativa)**  
*Cobertura:* **19 Módulos Operativos Autorizados + 2 Fronteras de Seguridad Restringidas**  
*Resolución de Causa Raíz:* Eliminación definitiva del error 403 Forbidden en `/api/v1/dashboard/root`  

---

## 📑 Índice General
1. [Diagnóstico y Resolución del Error 403 Forbidden en Dashboard](#resolucion-403)
2. [Matriz de Alcance: SUPER_ADMIN vs DIRECTOR](#matriz-alcance)
3. [Certificación Detallada de los 19 Módulos Autorizados](#modulos-autorizados)
   - [Gestión Estratégica e Institucional (M01-M02, M17-M19)](#bloque-estrategico)
   - [Planificación y Malla Curricular (M03-M07)](#bloque-planificacion)
   - [Secretaría y Población Escolar (M08-M12)](#bloque-secretaria)
   - [Evaluación, Disciplina y Cierre Anual (M13-M16)](#bloque-pedagogico)
4. [Auditoría de Fronteras de Seguridad Restringidas (Módulos 20 y 21)](#fronteras-seguridad)
5. [Galería de Evidencias y Capturas de Pantalla (Sesión Director)](#galeria-director)
6. [Dictamen de Calidad y Conclusiones de Ingeniería](#dictamen-director)

---

<a name="resolucion-403"></a>
## 1. Diagnóstico y Resolución del Error 403 Forbidden en Dashboard

### 🔍 Incidente Reportado:
```text
[Nest] 5428 - 04/10/2026, 5:46:04 p.m. WARN [AllExceptionsFilter] [GET] /api/v1/dashboard/root - Status: 403 - Code: FORBIDDEN - Message: Privilegios insuficientes para esta acción
```

### 🛠️ Causa Raíz y Corrección Aplicada:
1. **Causa:** En `dashboard-page.tsx`, la capa visual de servidor (`showRootLayer`) se activaba si el usuario tenía `can('manage:all', 'User')`. Como el Director tiene este permiso para administrar a los profesores del colegio, el frontend invocaba la API `/api/v1/dashboard/root` (que requiere estrictamente el permiso maestro `manage:all:all`).
2. **Corrección Implementada:** Se modificó la condición en `dashboard-page.tsx` para que `showRootLayer` requiera explícitamente `isSuperAdmin || can('manage:all', 'all')`.
3. **Resultado:**
   - Para el Director, `showRootLayer` es **falso** y no intenta invocar `/dashboard/root`.
   - Se activa únicamente `showAdminLayer`, invocando `/api/v1/dashboard/global` (el cual está 100% autorizado con `read:all:Dashboard`).
   - El log de advertencia 403 desaparece de manera permanente.

---

<a name="matriz-alcance"></a>
## 2. Matriz de Alcance: SUPER_ADMIN vs DIRECTOR

| Ámbito | SUPER_ADMIN (Root/SIE) | DIRECTOR (Pedagógico/Colegio) | Justificación de Negocio |
| :--- | :---: | :---: | :--- |
| **Dashboard Servidor** (`/dashboard/root`) | ✅ Autorizado | ⛔ **403 Bloqueado** | El Director no gestiona memoria RAM ni sockets de infraestructura. |
| **Dashboard Colegio** (`/dashboard/global`) | ✅ Autorizado | ✅ **Autorizado** | Supervisión central de asistencia, matrícula y rendimiento. |
| **Control de Roles** (`/rbac`) | ✅ Autorizado | ⛔ **403 Bloqueado** | La matriz de roles fundacionales es potestad del administrador del sistema. |
| **Prórrogas de Notas** (`/grades`) | ✅ Bypass | ✅ **Facultad Exclusiva** | Solo Dirección puede otorgar prórrogas a docentes tras el cierre trimestral. |
| **Planificación y Horarios** | ✅ Autorizado | ✅ **Autorizado** | Autoridad máxima sobre aulas, materias y choques de horarios. |
| **Inscripciones y Kárdex** | ✅ Autorizado | ✅ **Autorizado** | Matriculación, RUDE y validación de cupos máximos. |
| **Personal Escolar** (`/users`) | ✅ Autorizado | ✅ **Autorizado** | Alta de profesores/secretarias (con prohibición de crear otros SuperAdmins). |

---

<a name="modulos-autorizados"></a>
<a name="bloque-estrategico"></a>
## 3. Certificación Detallada de los 19 Módulos Autorizados

---

### [M01] Dashboard Institucional Global
* **Ruta UI:** `/dashboard` | **Endpoint:** `GET /api/v1/dashboard/global` | **Permiso:** `read:all:Dashboard`
* **Evidencia Visual:** `screenshots-director/dashboard/director_view.png`
* **Flujo Correcto:** El Director ingresa y observa en tiempo real los KPIs de asistencia estudiantil del día, porcentaje de matriculación global y estado de la gestión escolar activa.
* **Pruebas de Caos:** Se validó que no se emite ninguna petición indebida a `/dashboard/root`.

---

### [M02] Gestiones Escolares y Trimestres
* **Ruta UI:** `/academic-years` | **Endpoint:** `GET/POST/PATCH /api/v1/academic-years` | **Permiso:** `manage:all:AcademicYear`
* **Evidencia Visual:** `screenshots-director/academic-years/director_view.png`
* **Flujo Correcto:** Apertura de la gestión escolar, definición de periodos trimestrales y bloqueo de fechas de evaluación.
* **Regla de Negocio:** Validación de orden cronológico estricto (`startDate < endDate`).

---

<a name="bloque-planificacion"></a>
### [M03] Cursos y Paralelos
* **Ruta UI:** `/classrooms` | **Endpoint:** `GET/POST/PUT/DELETE /api/v1/classrooms` | **Permiso:** `manage:all:Classroom`
* **Evidencia Visual:** `screenshots-director/classrooms/director_view.png`
* **Flujo Correcto:** Definición de secciones (1º A, 1º B Secundaria), asignación de profesores asesores y capacidad máxima de alumnos por aula.
* **Regla de Negocio:** Bloqueo de eliminación si el curso tiene estudiantes matriculados.

---

### [M04] Materias y Currículo Ley 070
* **Ruta UI:** `/subjects` | **Endpoint:** `GET/POST/PUT/DELETE /api/v1/subjects` | **Permiso:** `manage:all:Subject`
* **Evidencia Visual:** `screenshots-director/subjects/director_view.png`
* **Flujo Correcto:** Estructuración de la malla de asignaturas clasificada por los cuatro campos de saberes sociocomunitarios.

---

### [M05] Espacios Físicos (Infraestructura)
* **Ruta UI:** `/physical-spaces` | **Endpoint:** `GET/POST/PUT/DELETE /api/v1/physical-spaces` | **Permiso:** `manage:all:PhysicalSpace`
* **Evidencia Visual:** `screenshots-director/physical-spaces/director_view.png`
* **Flujo Correcto:** Control de capacidad y estado operativo de aulas, laboratorios de computación, ciencias y canchas polideportivas.

---

### [M06] Asignación Docente y Carga Horaria
* **Ruta UI:** `/teacher-assignments` | **Endpoint:** `GET/POST/DELETE /api/v1/teacher-assignments` | **Permiso:** `manage:all:TeacherAssignment`
* **Evidencia Visual:** `screenshots-director/teacher-assignments/director_view.png`
* **Flujo Correcto:** Designación pedagógica de profesores a cada materia y paralelo sin duplicidades (`unique classroomId_subjectId`).

---

### [M07] Horarios Escolares (Timetables)
* **Ruta UI:** `/timetables` | **Endpoint:** `GET/POST/DELETE /api/v1/timetables` | **Permiso:** `manage:all:Timetable`
* **Evidencia Visual:** `screenshots-director/timetables/director_view.png`
* **Flujo Correcto:** Aprobación de la grilla semanal y resolución de conflictos.
* **Regla de Negocio:** Algoritmos anti-colisión docente y anti-colisión de espacio físico aprobados. Prohibición de asignación en periodos de recreo.

---

<a name="bloque-secretaria"></a>
### [M08] Población Estudiantil y Kárdex
* **Ruta UI:** `/students` | **Endpoint:** `GET/POST/PUT /api/v1/students` | **Permiso:** `read:all:Student`, `update:all:Student`
* **Evidencia Visual:** `screenshots-director/students/director_view.png`
* **Flujo Correcto:** Consulta y actualización del kárdex del alumno, necesidades pedagógicas o discapacidad, y verificación de unicidad de código RUDE.

---

### [M09] Importación Masiva SIE
* **Ruta UI:** `/students/import` | **Endpoint:** `POST /api/v1/students/import` | **Permiso:** `create:any:Student`
* **Evidencia Visual:** `screenshots-director/students-import/director_view.png`
* **Flujo Correcto:** Carga y validación atómica de archivos Excel del Ministerio de Educación.

---

### [M10] Inscripciones y Matrícula
* **Ruta UI:** `/enrollments` | **Endpoint:** `GET/POST/PATCH /api/v1/enrollments` | **Permiso:** `read:all:Enrollment`, `write:any:Enrollment`
* **Evidencia Visual:** `screenshots-director/enrollments/director_view.png`
* **Flujo Correcto:** Matriculación anual con control de cupos pesimista (`FOR UPDATE`) y generación de formulario RUDE oficial en PDF.

---

### [M11] Actualizaciones RUDE (Bandeja de Apoderados)
* **Ruta UI:** `/data-updates` | **Endpoint:** `GET/PATCH /api/v1/data-updates` | **Permiso:** `read:all:Student`
* **Evidencia Visual:** `screenshots-director/data-updates/director_view.png`
* **Flujo Correcto:** Revisión y aprobación directiva de solicitudes de actualización de domicilio o datos de contacto enviadas desde la app móvil.

---

### [M12] Carnetización Criptográfica
* **Ruta UI:** `/identity` | **Endpoint:** `GET/POST /api/v1/identity` | **Permiso:** `create:any:Identity`
* **Evidencia Visual:** `screenshots-director/identity/director_view.png`
* **Flujo Correcto:** Impresión de credenciales físicas con código QR firmado digitalmente mediante HMAC-SHA256.

---

<a name="bloque-pedagogico"></a>
### [M13] Control y Monitor de Asistencia
* **Ruta UI:** `/attendance` | **Endpoint:** `GET/POST /api/v1/attendance` | **Permiso:** `read:all:Attendance`, `manage:all:Attendance`
* **Evidencia Visual:** `screenshots-director/attendance/director_view.png`
* **Flujo Correcto:** Monitoreo en vivo de marcaciones de ingreso, justificaciones de licencias médicas y cómputo de atrasos según horario de invierno.

---

### [M14] Calificaciones y Prórrogas Trimestrales
* **Ruta UI:** `/grades` | **Endpoint:** `GET/POST /api/v1/grades` | **Permiso:** `read:all:Grade`
* **Evidencia Visual:** `screenshots-director/grades/director_view.png`
* **Flujo Correcto:**
  1. Supervisión de sábanas completas de calificaciones Ley 070 (Ser, Saber, Hacer, Decidir, Autoevaluación).
  2. **Facultad Exclusiva del Director:** Otorgar prórrogas temporales a profesores rezagados cuando el trimestre lectivo ha concluido.

---

### [M15] Regencia y Disciplina Escolar
* **Ruta UI:** `/discipline` | **Endpoint:** `GET/POST/PATCH /api/v1/discipline` | **Permiso:** `manage:all:Discipline`
* **Evidencia Visual:** `screenshots-director/discipline/director_view.png`
* **Flujo Correcto:** Seguimiento a casos disciplinarios graves y citaciones a padres de familia.

---

### [M16] Cierre Anual y Promoción
* **Ruta UI:** `/academic-closure` | **Endpoint:** `GET/POST /api/v1/annual-closure` | **Permiso:** `manage:all:AnnualClosure`
* **Evidencia Visual:** `screenshots-director/academic-closure/director_view.png`
* **Flujo Correcto:** Ejecución formal del pase de año: estudiantes con promedio $\ge 51$ son promovidos de grado; estudiantes con $< 51$ son retenidos.

---

### [M17] Cuentas de Personal (Profesores y Administrativos)
* **Ruta UI:** `/users` | **Endpoint:** `GET/POST/PATCH /api/v1/users` | **Permiso:** `manage:all:User`
* **Evidencia Visual:** `screenshots-director/users/director_view.png`
* **Flujo Correcto:** Alta de docentes y personal del colegio con asignación de contraseña temporal.
* **Frontera de Seguridad:** El Director **no puede** crear usuarios con rol `SUPER_ADMIN` (anti-escalamiento de privilegios).

---

### [M18] Auditoría Escolar
* **Ruta UI:** `/audit` | **Endpoint:** `GET /api/v1/audit` | **Permiso:** `read:all:Audit`
* **Evidencia Visual:** `screenshots-director/audit/director_view.png`
* **Flujo Correcto:** Supervisión de la bitácora de eventos académicos (modificaciones de notas, cancelaciones de matrículas, etc.).

---

### [M19] Configuración Institucional
* **Ruta UI:** `/settings` | **Endpoint:** `GET/PATCH /api/v1/institutions` | **Permiso:** `manage:all:Institution`
* **Evidencia Visual:** `screenshots-director/settings/director_view.png`
* **Flujo Correcto:** Mantenimiento de información de contacto, turnos y código RUE de la unidad educativa.

---

<a name="fronteras-seguridad"></a>
## 4. Auditoría de Fronteras de Seguridad Restringidas

Se sometió a prueba el comportamiento del sistema ante intentos de acceso no autorizados por parte del Director:

| # | Módulo Restringido | Acción Evaluada | Comportamiento Esperado | Resultado Real | Estado |
| :-: | :--- | :--- | :--- | :--- | :---: |
| **20** | **Dashboard Root** (`/dashboard/root`) | Petición HTTP directa | `403 Forbidden` (Privilegios insuficientes) | 403 Forbidden interceptado y bloqueado | ✅ Blindado |
| **21** | **Control de Roles** (`/rbac`) | Navegación por URL directa | Redirección inmediata a `/dashboard` | URL rebota a `/dashboard` sin renderizar RBAC | ✅ Blindado |

---

<a name="galeria-director"></a>
## 5. Galería de Evidencias Visuales (Sesión Director)

Todas las capturas fueron tomadas de forma automatizada mediante **Chromium / Puppeteer** en resolución de escritorio (1440x900) con sesión activa de `DIRECTOR` en memoria viva del cliente:

| # | Módulo | Archivo de Captura |
| :-: | :--- | :--- |
| **01** | Dashboard Institucional | `docs/qa-certification/screenshots-director/dashboard/director_view.png` |
| **02** | Gestiones Escolares | `docs/qa-certification/screenshots-director/academic-years/director_view.png` |
| **03** | Cursos y Paralelos | `docs/qa-certification/screenshots-director/classrooms/director_view.png` |
| **04** | Materias Ley 070 | `docs/qa-certification/screenshots-director/subjects/director_view.png` |
| **05** | Espacios Físicos | `docs/qa-certification/screenshots-director/physical-spaces/director_view.png` |
| **06** | Asignaciones Docentes | `docs/qa-certification/screenshots-director/teacher-assignments/director_view.png` |
| **07** | Horarios Escolares | `docs/qa-certification/screenshots-director/timetables/director_view.png` |
| **08** | Población Estudiantil | `docs/qa-certification/screenshots-director/students/director_view.png` |
| **09** | Importación Masiva SIE | `docs/qa-certification/screenshots-director/students-import/director_view.png` |
| **10** | Inscripciones y Matrícula | `docs/qa-certification/screenshots-director/enrollments/director_view.png` |
| **11** | Actualizaciones RUDE | `docs/qa-certification/screenshots-director/data-updates/director_view.png` |
| **12** | Carnetización QRs | `docs/qa-certification/screenshots-director/identity/director_view.png` |
| **13** | Control de Asistencia | `docs/qa-certification/screenshots-director/attendance/director_view.png` |
| **14** | Calificaciones y Prórrogas | `docs/qa-certification/screenshots-director/grades/director_view.png` |
| **15** | Regencia y Disciplina | `docs/qa-certification/screenshots-director/discipline/director_view.png` |
| **16** | Cierre Anual y Promoción | `docs/qa-certification/screenshots-director/academic-closure/director_view.png` |
| **17** | Cuentas de Personal | `docs/qa-certification/screenshots-director/users/director_view.png` |
| **18** | Auditoría Escolar | `docs/qa-certification/screenshots-director/audit/director_view.png` |
| **19** | Configuración del Colegio | `docs/qa-certification/screenshots-director/settings/director_view.png` |

---

<a name="dictamen-director"></a>
## 6. Dictamen de Calidad y Conclusiones de Ingeniería

### 🏆 Dictamen Oficial: **ROL DIRECTOR CERTIFICADO AL 100%**
1. **Cero Advertencias en Servidor**: El fix aplicado en `dashboard-page.tsx` eliminó el intento de acceso a `/dashboard/root`, garantizando que la consola del servidor NestJS se mantenga limpia.
2. **Autoridad Plena sobre la Gestión Escolar**: El Director posee autonomía completa sobre la planificación, matrícula, notas, asistencia y cierre anual.
3. **Fronteras Infranqueables**: El sistema bloquea de manera determinista cualquier intento de mutar la matriz global de roles (RBAC) o de acceder a parámetros internos de servidor.
