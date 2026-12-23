# 💡 Ideas futuras — UECG Monorepo

> **Estado:** banco de ideas (TODO futuro). Lo marcado con ✅ ya está hecho; el resto no está comprometido.
> Recopilado el 2026-12-16, después de la defensa. Cada idea lleva una **dificultad del 1 al 10**
> (1 = una tarde, 10 = un proyecto entero) pensada para el equipo actual.
>
> Algunas ideas **cambian decisiones vigentes** (fotos de menores prohibidas; avisos solo por push y
> WhatsApp manual). Están marcadas con ⚠️ y requieren decidirlo explícitamente antes de empezar.

---

## 📋 Resumen

| # | Idea | Área | Dificultad |
|---|---|---|---|
| 1 | ✅ Momentos clave con Kuntur (celebración a pantalla completa; hecho el 2026-12-20) | mobile + api | 6 |
| 2 | ✅ Mascota Kuntur (todas las poses, en la app; hecho el 2026-12-23) | diseño | 5 (8 con arte profesional) |
| 3 | Cuaderno de comunicados digital con autorizaciones firmadas | api + mobile + web | 6 |
| 4 | ⚠️ Chat propio por curso | api + mobile + web | 8 |
| 5 | ✅ Modo auditor: antes/después de cada dato (hecho el 2026-12-20; falta «revertir») | api + web | 6 |
| 6 | ✅ Archivos: base para los dos entornos y certificado en justificaciones (falta: landing y otros módulos) | api + mobile + web | 6 |
| 7 | ⚠️ RUDE desde una foto (lectura asistida) | mobile + api | 7 (9 si fuera 100 % automático) |
| 8 | Búsqueda y comandos por voz en el panel web | web | 3 (6 con comandos) |
| 9 | ✅ Alertas tempranas de estudiantes en riesgo (hecho el 2026-12-20) | api + web | 6 |
| 10 | ✅ Eventos de dominio en la API (ya se usan) | api | 4 |
| 11 | ✅ App móvil del director (resumen y aprobaciones; hecho el 2026-12-20) | mobile + api | 6 |
| 12 | ✅ Asesor de curso (docente con vista del curso completo; hecho el 2026-12-20) | api + web + mobile | 5 |
| 13 | Doble factor para Super Admin y Director | api + web | 5 |
| 14 | ✅ 🔑 **Delegación temporal de permisos** (observación de la defensa; hecha el 2026-12-19) | api + web + mobile | 5 (6 con padres) |
| 15 | ✅ 🎨 **Colores por nivel educativo** (observación de la defensa; hecho) | web + mobile + landing | 3 |
| 16 | ✅ 📱 **Recordar la última cuenta + huella** (observación de la defensa; hecho el 2026-12-19, falta el nivel B) | mobile (+ api en el nivel B) | 4 (6 con el nivel B) |
| 17 | ✅ 📄 **Visor de PDF antes de descargar + reportes sin leyendas de estado** (observación de la defensa; hecho) | web (+ api) | 3 |

El detalle de cada área está más abajo. Lo que se va a hacer, y en qué orden, está en el **plan cerrado** de aquí abajo.

---

## 🎯 Plan cerrado: 20 tareas en 5 fases (acordado el 2026-12-23)

Es el **límite**: se siguen en orden y no se agregan ideas nuevas. Los errores que aparezcan se corrigen aparte.
Al terminar cada fase se hace un resumen y se decide si se continúa. Con la tarea 20 termina el plan.

### Fase 1: Docentes y Dirección

| # | Tarea | Dificultad | Sección | Estado |
|---|---|---|---|---|
| 1 | ✅ Panel comparativo de notas por curso y materia | 5 | 3 | Hecho el 2026-12-23 |
| 2 | Observaciones de seguimiento por estudiante | 4 | 9.3.2 | ✅ Hecha (2026-12-23) |
| 3 | Copiar actividades evaluativas a otro paralelo (solo sirve en gestiones con cuaderno pedagógico) | 3 | 9.3.1 | ✅ Hecha (2026-12-23) |
| 4 | Sugerir suplentes con hora libre cuando falta un docente | 6 | 9.2 | ✅ Hecha (2026-12-23) |

### Fase 2: Estudiantes y familias (app)

| # | Tarea | Dificultad | Sección | Estado |
|---|---|---|---|---|
| 5 | Agenda de exámenes y actividades con recordatorio | 3 | 8 y 9.4 | ✅ Hecha (2026-12-23) |
| 6 | Boletín visual: evolución de notas por trimestre | 4 | 2 | ✅ Hecha (2026-12-23) |
| 7 | Racha de asistencia | 3 | 2 | ✅ Hecha (2026-12-23) |
| 8 | Horario, calendario y notas sin conexión | 5 | 2 | ✅ Hecha (2026-12-23) |

### Fase 3: Comunicación con las familias

| # | Tarea | Dificultad | Sección | Estado |
|---|---|---|---|---|
| 9 | Cuaderno de comunicados con autorizaciones (antes, Dirección confirma que el reglamento lo permite) | 6 | 6.1 | No se hace (decidido el 2026-12-23) |
| 10 | Reuniones de padres con confirmación de asistencia | 5 | 9.2 | ✅ Hecha (2026-12-23) |
| 11 | Plantillas de mensajes para WhatsApp manual | 3 | 3 | ✅ Hecha (2026-12-23) |
| 12 | Documentos adjuntos en citaciones y cambios de nota | 3 | 6.3 | ✅ Hecha (2026-12-23) |

### Fase 4: Secretaría, portería y datos

| # | Tarea | Dificultad | Sección | Estado |
|---|---|---|---|---|
| 13 | Constancia de inscripción en PDF, con QR que la valida | 5 | 9.4 | No se hace (decidido el 2026-12-23) |
| 14 | Registro de visitantes en portería | 3 | 9.4 | ✅ Hecha (2026-12-23) |
| 15 | Indicadores para la Distrital | 5 | 9.2 | ✅ Hecha (2026-12-23) |
| 16 | Respaldos programados de la base de datos | 5 | 9.1 | No se hace (decidido el 2026-12-23) |

### Fase 5: Cierre

| # | Tarea | Dificultad | Sección | Estado |
|---|---|---|---|---|
| 17 | Landing: preinscripción informativa y posición en Google | 3 | 4 | ✅ Hecha (2026-12-23) |
| 18 | Las demás poses de Kuntur | 5 | 1.2 | ✅ Hecha (2026-12-23) |
| 19 | Doble factor para Super Admin y Director | 5 | 9.1 | Pendiente |
| 20 | Certificaciones de QA y pruebas de los flujos críticos | 5 | 5.2 y `ROADMAP_FASES_SISTEMA.md` | ✅ Hecha (2026-12-23) |

### Ampliación pedida por el usuario (2026-12-23)

| # | Tarea | Dificultad | Sección | Estado |
|---|---|---|---|---|
| 21 | Letra más grande: ajuste de tamaño en la app | 3 | — | ✅ Hecha (2026-12-23) |
| 22 | Landing y código: animaciones, línea de tiempo y mejoras internas | 4 | 4 y 5 | ✅ Hecha (2026-12-23) |
| 23 | Encuestas rápidas a las familias | 4 | 8 | ✅ Hecha (2026-12-23) |
| 24 | Portería valida carnets sin internet | 5 | 9.4 | ✅ Hecha (2026-12-23) |
| 25 | Tareas en línea: el estudiante entrega desde la app | 6 | 8 | ✅ Hecha (2026-12-23) |
| 26 | Widget «Próxima clase» en la pantalla del celular | 6 | 2 | ✅ Hecha (2026-12-23) |
| 27 | App en quechua (preparada; faltan las traducciones de una persona: `docs/traduccion/`) | 5 | 8 | ✅ Hecha (2026-12-23) |

**Fuera del plan:** todo lo demás de este documento. Queda como registro y no se retoma salvo pedido expreso.

---

## 1. 🦅 Momentos clave y la mascota Kuntur

### 1.1 ✅ Momentos clave (dificultad 6; hecho el 2026-12-20)

**Cómo quedó** (donde difiere del plan de abajo, vale esto):

- Los momentos **se calculan, no se guardan**: si se corrige un dictamen, la celebración equivocada no llega
  a salir. La tabla `key_moments_seen` solo anota cuáles vio cada persona.
- `GET /key-moments` (los pendientes de quien inició sesión) y `POST /key-moments/seen`.
- Solo cuentan los últimos 30 días, y la subida de promedio se celebra desde 3 puntos y con promedio aprobado.
- El docente se celebra si publicó **todas** sus notas del trimestre cerrado sin pedir prórroga.
- Quien no promovió no ve ninguna pantalla: recibe la notificación normal del dictamen.
- Kuntur está dibujado por código en Flutter (`mobile/lib/core/widgets/kuntur.dart`), sin Rive ni paquetes nuevos.

**Plan original:**

Celebración a **pantalla completa** en la app móvil, **solo en hitos importantes**: se muestra una
sola vez y nunca interrumpe una acción a medias.

* **Backend (3/10):**
  - Modelo `Milestone`: `userId`, `type`, `academicYearId`, `payload Json` (datos del resumen), `seenAt?`, `createdAt`.
  - Se crea al emitirse un evento de dominio (ver 5.2). Primer caso: `StudentPromoted` dentro del dictamen anual en `api/src/annual-closure/annual-closure.service.ts`.
  - `GET /me/milestones/pending` (al abrir la app) y `PATCH /me/milestones/:id/seen`.
* **App (5/10):** pantalla en Flutter con Rive, precarga del archivo y confeti de pocas partículas. Hay que probarla en un celular de gama baja.
* **Momentos por rol** (máximo 1 o 2 por año):

| Rol | Momento | Resumen |
|---|---|---|
| Estudiante | Promovido | Promedio por trimestre, mejor materia, % de asistencia, racha sin faltas |
| Estudiante | Subió su promedio trimestral | "Subiste X puntos en Matemática" |
| Tutor | Su hijo/a fue promovido/a | Mismo resumen, redactado para el tutor |
| Docente | Cerró las notas del trimestre a tiempo | Cursos y estudiantes calificados, asistencias registradas |
| Director/Admin | Cerró la gestión | Cifras del colegio (promovidos, asistencia general) |

* **Reglas:**
  - **El aplazado nunca recibe celebración.** Como mucho, un mensaje de apoyo con la pose "ánimo".
  - Las tarjetas muestran solo datos positivos. Si un dato es malo (por ejemplo, poca asistencia), se cambia por otro ("Mejor trimestre").
  - El nombre de la persona va en el título.
* **Animación (~3 s):** fondo con fundido → Kuntur entra desde abajo con un rebote, abre las alas y aparece el birrete → título y tarjetas en cascada (cada una ~80 ms después de la anterior) → confeti breve. "Ver mi resumen" abre el detalle; tocar fuera cierra.
* **Boceto:** [pantalla "¡Promovido!"](ideas/kuntur/pantalla-promovido.svg)

### 1.2 ✅ Kuntur, la mascota del colegio (dificultad 5; hecho el 2026-12-23)

**Cómo quedó** (donde difiere del plan de abajo, vale esto):

- Seis poses dibujadas por código en `mobile/lib/core/widgets/kuntur.dart`, sin Rive. El gesto se hace una vez y queda quieto.
- **Saludar:** bienvenida, inicio de sesión y buenas noticias. **Descansar:** sin pendientes. **Señalar:** pantalla vacía que explica qué hacer.
  **Pensar:** algo que aún no está listo. **Ánimo:** errores y dictamen «Retenido», con un mensaje de apoyo. **Celebrar:** solo Momentos clave.
- Las pantallas vacías por falta de configuración (sin cursos, sin materias) conservan su ícono.
- En la landing no aparece.

**Plan original:**

Elegido entre tres conceptos: Kuntur (cóndor andino), Jucu (oso andino) y Lucero (estrella).
Ver [bocetos de conceptos](ideas/kuntur/conceptos.svg).

* **Por qué Kuntur:** es el ave nacional ("kuntur" significa cóndor en quechua). Transmite visión, altura y superación, y su silueta se reconoce aun en tamaño pequeño.
* **Diseño:** cabeza calva rosada con cresta roja, collar blanco, cuerpo oscuro y corbata azul marino `#000089` (color del escudo). Acentos: `#2a35e8` y dorado `#f5b301`.
* **Expresiones:** feliz (inicio, pantallas vacías), celebrando con birrete (Momentos clave), pensando (cargas, ayuda) y ánimo (aplazado, errores).
* **Poses:** saludar (login, onboarding), celebrar, señalar (tips y novedades) y descansar ("sin pendientes"). Ver [hoja de poses](ideas/kuntur/poses.svg).
* **Dónde aparece:** Momentos clave, onboarding, pantallas vacías y de error, y la landing.
* **Reglas:** un solo archivo Rive con máquina de estados, empaquetado en la app (sin descargas). Nada que represente al Che ni a otra persona real.
* **Siguientes pasos:** hoja de personaje final (frente y perfil) → archivo `.riv` → SVG para la landing.

---

## 2. 📱 App móvil

| Idea | Dificultad | Nota |
|---|---|---|
| ✅ Boletín visual (evolución de notas por trimestre) | 4 | Hecho el 2026-12-23 en la app, desde las notas del estudiante y del tutor. Informativo; el oficial sigue siendo el del SIE |
| ✅ Lectura sin conexión (horario, calendario y notas en caché) | 5 | Hecha el 2026-12-23: última copia cifrada por cuenta, con su fecha; se borra al cerrar sesión |
| ✅ Widget de pantalla de inicio ("Próxima clase: Física, aula 3") | 6 | Hecho el 2026-12-23 en Android, para estudiantes y docentes: clase actual y la que sigue, sin feriados ni suspensiones, con horario de invierno y suplencias; funciona sin internet hasta 14 días desde la última vez que se abrió la app y se vacía al cerrar sesión. En iPhone queda pendiente (necesita una Mac). Código: `NextClassWidget.kt`, `next_class_widget.dart` y `GET /timetables/upcoming` |
| ✅ Justificación de faltas desde la app (texto) | 4 | ✅ Con certificado adjunto: ver 6.3 |
| ✅ Recordatorio push el día antes de cada evento del calendario | 3 | Hecho el 2026-12-20: a las 18:00, con eventos del colegio, feriados, descansos, suspensiones y cierres de trimestre. Los eventos se anotan en Años Lectivos → «Eventos»; hora y encendido en Configuración → «Fichas RUDE y asistencia». Código: `api/src/school-events` |
| Modo oscuro y tamaño de letra accesible | 3 | ✅ Modo oscuro hecho. Pensado para tutores mayores |
| ✅ Racha de asistencia ("15 días seguidos") | 3 | Hecha el 2026-12-23: actual y mejor del año, en la app del estudiante y del tutor. La corta la falta sin justificar; licencias y días incompletos ni suman ni cortan. Misma cuenta que los Momentos clave |
| ✅ Resumen semanal para tutores ("Ana: 0 faltas, 2 notas nuevas") | 4 | Hecho el 2026-12-20: viernes a las 18:00. Dirección cambia el día y la hora en Configuración → «Fichas RUDE y asistencia»; cada tutor lo apaga en su perfil de la app. Lleva solo cantidades. Código: `api/src/weekly-digest` |

---

## 3. 🖥️ Panel web (web-admin)

| Idea | Dificultad | Nota |
|---|---|---|
| ✅ Alertas tempranas: estudiantes en riesgo (notas, faltas y conducta) | 6 | Hecho el 2026-12-20, en «Alertas Tempranas». Dirección ajusta las reglas; la familia no recibe avisos. No cuenta los días en que nadie tomó asistencia |
| ✅ Panel comparativo por curso y materia (promedios, dispersión) | 5 | Hecho el 2026-12-23, en «Comparar Notas» (solo Dirección): por curso, por materia y entre paralelos, por trimestre o promedio anual. Solo cuentan las notas publicadas. Código: `api/src/grade-comparison` |
| ✅ Generador de mensajes de WhatsApp (plantilla → copiar → abrir `wa.me`) | 3 | Hecho el 2026-12-23, en estudiantes, citaciones y reuniones; textos editables en Configuración |
| ✅ Asistente de inicio de gestión: copia cursos, aulas, materias con docente y horario de otra gestión (Gestión Escolar → «Copiar de otra gestión»; hecho el 2026-12-21) | 6 | Ahorra horas en febrero |
| ✅ Vista "mi día" del docente (horario + pendientes; hecho el 2026-12-21) | 4 | Clases por bloque con suplencias, feriados y asistencia; notas por publicar, estudiantes en riesgo y clases sin lista. Panel y app |
| Más acciones en la paleta de comandos y acciones masivas | 3 | `web-admin/src/features/command-palette` |
| Búsqueda y comandos por voz | 3 / 6 | Ver 8 |
| ✅ Modo auditor | 6 | Ver 5.1 |

---

## 4. 🌐 Landing (Astro)

| Idea | Dificultad | Nota |
|---|---|---|
| ✅ Fotos propias desde el panel, sin rostros | 4 | Ver 6.3 |
| Animaciones al hacer scroll | 3 | ✅ Hecha (2026-12-23), con GSAP: línea de tiempo que se dibuja, barra del año que se descubre y sección actual marcada en el menú |
| Contadores ("+800 estudiantes", años de historia) | 2 | Números fijos o calculados al compilar |
| Línea de tiempo histórica del colegio | 3 | ✅ Hecha (2026-12-23): se edita en Sitio web → Historia |
| Sección de preinscripción informativa (requisitos, fechas, botón de WhatsApp) | 2 | ✅ Hecha (2026-12-23) |
| Mapa o recorrido interactivo ampliado | 5 | Partiendo de `SchoolMap.astro` |
| Lighthouse alto + SEO local (schema.org `School`) | 3 | ✅ Hecha (2026-12-23). Lighthouse sin medir hasta que esté publicada |
| Kuntur como guía de la página | 4 | SVG/Rive liviano |

---

## 5. ⚙️ API: calidad y mantenibilidad

### 5.1 Modo auditor: antes y después de cada dato (dificultad 6)
> **Hecho el 2026-12-20**, salvo «revertir a esta versión».
> - **Captura:** `api/src/prisma/audit-capture.ts` envuelve el cliente de Prisma y anota `create`/`update`/`delete` de estudiantes, tutores, vínculos, inscripciones, ficha RUDE, notas, asistencia, faltas y citaciones de Regencia, y cuentas. Se envuelve el cliente en vez de usar `$extends` para leer el valor anterior dentro de la misma transacción; si esta se revierte, no se anota nada.
> - **Datos:** tabla `audit_changes` (uno por registro cambiado), unida a `audit_logs`.
> - **Protegidos (consta el cambio, no el valor):** carnet, contraseña, correo de recuperación, teléfono y dirección de la cuenta, datos de salud y discapacidad, y el motivo de las justificaciones.
> - **Conservación:** 730 días (`AUDIT_CHANGES_RETENTION_DAYS`); las acciones sin cambios, 180 (`AUDIT_RETENTION_DAYS`).
> - **Límite:** lo que cambie una tarea automática (cron) no se anota; hoy ninguna modifica estos datos, solo crean faltas.

* **Hoy:** `AuditLog` guarda método, ruta, código de estado, IP y user agent, pero **no qué datos cambiaron**.
* **Propuesta:**
  - Extensión de Prisma (`$extends`) que, en `update`/`delete` de modelos sensibles (notas, inscripciones, asistencia, estudiantes, tutores, disciplina), lea el registro antes del cambio y guarde un diff: `{ campo, antes, después }`.
  - Nueva tabla `AuditChange` (`auditLogId`, `entity`, `entityId`, `diff Json`) o columna `diff` en `AuditLog`.
  - **Enmascarar campos sensibles** (CI cifrado, blind index, hashes, tokens): se registra "cambió", nunca el valor.
  - **Web:** línea de tiempo por registro ("Juan Pérez cambió la nota de 45 a 51 el 12/10 a las 10:32"), filtros por usuario, módulo y fecha, y un botón "Ver historial" en la ficha de nota o estudiante.
* **Extra (8/10):** botón "revertir a esta versión", con su propio registro de auditoría.

### 5.2 Otras mejoras

| Mejora | Dificultad | Por qué |
|---|---|---|
| ✅ Eventos de dominio (`@nestjs/event-emitter`): `StudentPromoted` → milestone + push + auditoría | 4 | Desacopla módulos; es la base de los Momentos clave |
| Repositorios por módulo en vez de Prisma directo en los services | 6 | Tests sin base de datos. Ir módulo por módulo, empezando por `grades` y `annual-closure` |
| Contrato tipado compartido (OpenAPI → tipos TS para web y modelos Dart para mobile) | 5 | Automatiza la verificación cruzada web/mobile |
| Errores con códigos de dominio (`GRADE_PERIOD_CLOSED`, …) | 3 | Mensajes iguales en web y mobile |
| Tests e2e de los flujos críticos (cierre anual, notas, ABAC) | 5 | ✅ Hecha (2026-12-23): `npm run test:e2e` |
| Caché Redis para dashboards y reportes | 4 | |
| Healthcheck y logs estructurados | 2 | ✅ Hecha (2026-12-23): `GET /api/v1/health` revisa base y colas; en producción los logs salen en JSON, sin paquetes nuevos |

---

## 6. 💬 Comunicación con las familias

### 6.1 Cuaderno de comunicados digital (dificultad 6)
Reemplaza (o acompaña) al cuaderno físico obligatorio y deja **historial y trazabilidad**.
Es distinto de los avisos del panel (`NoticeBroadcast`), que son informativos y masivos: el cuaderno
es **por estudiante y requiere respuesta**.

* **Tipos de entrada:** comunicado, citación (enlaza con la Fase 5), **autorización** (salidas pedagógicas, actividades) y observación del docente.
* **Estados:** enviado → leído (con fecha y hora) → firmado o respondido → vencido (si pasa el plazo sin respuesta).
* **Autorizaciones:**
  - El docente o el director crea una solicitud para uno o varios cursos: descripción, fecha, lugar, costo opcional y plazo.
  - El tutor responde **"Autorizo" / "No autorizo"** desde la app y **confirma con su PIN rápido** (ya existe). Así queda una firma con usuario, fecha, hora y dispositivo.
  - El docente ve una lista consolidada (autorizados, no autorizados, pendientes) que puede imprimir o exportar a PDF para llevar a la salida.
  - Los pendientes reciben recordatorios push automáticos antes del plazo.
* **Trazabilidad:** las entradas **no se editan ni se borran**. Una corrección es una entrada nueva que referencia a la anterior. Todo queda en la auditoría (5.1).
* **Casos borde:**
  - Varios tutores: basta con la firma de uno, o la de todos (configurable por tipo).
  - Tutor sin smartphone: el docente registra "firmado en papel", con una observación.
  - Estudiante con dos cursos en el año (cambio de paralelo): el historial sigue al estudiante, no al curso.
* **Antes de empezar:** validar con la dirección que el reglamento interno permite el cuaderno digital. Durante la transición conviven el digital y el físico.

### 6.2 ⚠️ Chat propio por curso (dificultad 8)
Alternativa a los grupos de WhatsApp, **sin exponer los números de teléfono** de las familias ni de los docentes.
Cambia la decisión vigente de usar solo push y WhatsApp manual.

* **Recomendación:** hacerlo **en dos etapas**:
  1. **Canal de anuncios por curso (5/10):** solo docentes y dirección escriben; familias y estudiantes leen y reaccionan. Cubre la mayor parte del uso real de los grupos de WhatsApp, sin la carga de moderación.
  2. **Chat bidireccional (8/10):** se agrega después, solo si la etapa 1 funciona.
* **Grupos por curso y paralelo, por gestión** (`classroomId` + `academicYearId`):
  - *Curso — familias:* docentes asignados (`teacher-assignments`), director, regente y tutores de los inscritos.
  - *Curso — estudiantes* (solo Secundaria, moderado): docentes, director y estudiantes.
  - Primaria no tiene grupo de estudiantes.
* **Cierre de gestión:** los grupos **no se migran**. Al abrir la nueva gestión se crean grupos nuevos a partir de las inscripciones. Los anteriores quedan **archivados en solo lectura** para quien fue miembro. Así, un promovido o un aplazado termina en el grupo correcto sin lógica especial.
* **Casos borde:**
  - Retiro o baja del estudiante: él y sus tutores pierden el acceso de inmediato.
  - Cambio de paralelo a mitad de año: sale de un grupo y entra al otro, y no ve el historial del grupo nuevo anterior a su ingreso.
  - Tutor con varios hijos: está en varios grupos, con una vista agrupada por hijo.
  - Tutor desvinculado (custodia, relación vencida en `student_guardians`): pierde el acceso.
  - Docente reasignado o que deja el colegio: sale de los grupos y sus mensajes se conservan.
  - Mensajes borrados: borrado lógico ("mensaje eliminado") con registro en auditoría. La dirección puede revisar los reportes.
  - **Horario de silencio** (por ejemplo, de 21:00 a 07:00): no se envían push. Los docentes pueden activar "fuera de horario".
* **Moderación y protección de menores:** botón para reportar mensajes, silenciar a miembros, reglas de uso aceptadas al entrar, y un grupo de estudiantes donde un docente siempre está presente.
* **Técnico:**
  - Hoy el tiempo real es SSE (`api/src/realtime`): alcanza enviando con `POST` y recibiendo por SSE, más Redis pub/sub entre instancias.
  - Mensajes paginados por cursor, push con agrupación y confirmación de lectura opcional.
  - En planes gratis de hosting, las conexiones largas y los servicios que se duermen son un problema: hay que medirlo antes.
* **Adjuntos:** dependen de 6.3.

### 6.3 ✅ Archivos: base y certificado en justificaciones (dificultad 6)
Aplicado el 2026-12-20.

**Reglas sobre fotos (ley de protección a menores):**
* **Prohibido:** fotos del rostro de estudiantes o de familiares, foto de perfil libre y foto de quien tiene un pase de recojo. Tampoco se sube el carnet de identidad escaneado, porque lleva foto: basta con marcarlo como recibido.
* **Permitido:** documentos y certificados, evidencias de Regencia sin rostros, y fotos de la fachada y los ambientes para la landing.
* La app muestra la regla antes de elegir el archivo. El sistema no detecta rostros: si llega uno, quien revisa lo elimina.

**Cómo funciona:**
* La app envía el archivo a la API, y la API decide dónde guardarlo con `FILES_DRIVER`: `local` (una carpeta de la PC, sin internet ni otros programas) o `neon` (Neon Object Storage, en línea). El resto del código es el mismo.
* **Tipos:** JPG, PNG, WebP y PDF, hasta 5 MB. La API mira el contenido, no el nombre. Las fotos se reducen a 1600 px y pierden la ubicación GPS; los PDF se guardan como llegan.
* **Cifrado:** la API cifra cada archivo con `ENCRYPTION_KEY` antes de guardarlo, en los dos entornos. La base solo guarda la clave interna, el tipo, el tamaño y quién lo subió. Las fotos de la landing también se guardan cifradas, pero la API las entrega a cualquiera porque son públicas.
* **Lectura:** los documentos no tienen enlace público. La API revisa el permiso (tutor del estudiante, o personal que gestiona asistencia) y registra cada apertura en Auditoría.
* **Conservación:** `FILES_RETENTION_DAYS` borra los documentos que superen ese plazo (no las fotos de la landing). Vacío = no se borra nada; el plazo lo define el colegio.
* **Código:** `api/src/files` (base) y `api/src/attendance/justification-documents.service.ts` (primer uso).

**Citaciones y cambios de nota (2026-12-23):**
* Un archivo por citación o solicitud, siempre opcional, con las mismas reglas que los certificados.
* **Citación:** se adjunta al emitirla en el panel. Lo abren en la app los tutores vinculados al estudiante, y en el panel el personal con permiso de disciplina.
* **Cambio de nota:** el docente lo adjunta en la app. Lo abren él y quien ve todas las notas o resuelve los cambios. La familia no lo ve.
* Si se subió por error, se elimina desde el panel; la citación o la solicitud se conserva.

**Fotos de la landing (2026-12-20):**
* Se suben en el panel, en «Sitio Web → Fotos»: JPG, PNG o WebP, hasta 5 MB y 60 fotos. Antes de subir hay que confirmar que no se reconoce el rostro de estudiantes ni familiares.
* Se eligen en los comunicados, en las actividades (con más fotos para el visor) y en nueve lugares fijos: foto ancha, Dirección, docentes, portería, niveles, recreo y aula.
* Al eliminar una foto se quita de donde se use: vuelve la de muestra o queda sin foto.
* La landing las descarga al compilar y las sirve ella misma: las visitas no gastan la transferencia de Neon.
* Se quitaron 10 fotos de muestra y 2 videos (el de la clase, en dos tamaños, y el de la salida) donde se reconocía a niños, y se recortaron otras 7. El retrato de Dirección y el de portería muestran a adultos y son provisionales.
* **Código:** `api/src/website/website-photos.service.ts`, `web-admin/src/features/website/components/photo-library.tsx` y `landing/src/lib/photos.ts`.

**Pendiente:**
1. Probar contra un bucket real de Neon. El adaptador solo se probó con un servidor S3 simulado.
2. ✅ Adjuntos en cambio de nota y citaciones. Fuera del plan: evidencias de Regencia, documentos de inscripción, cartas de retiro, custodia y avisos en PDF.

**Neon Object Storage, plan gratis:** 5 GB por proyecto y 5 GB al mes de transferencia **compartidos con la base de datos**; al pasarse, Neon suspende la base. Por eso se comprimen las fotos. La documentación no aclara si cifra los archivos al guardarlos: por eso los cifra la API.

### 6.4 ⚠️ RUDE desde una foto (dificultad 7; 9 si fuera 100 % automático)
* **Realidad:** el RUDE es un formulario largo, muchas veces escrito a mano. Ningún OCR gratuito lo llena solo con fiabilidad.
* **Propuesta realista ("lectura asistida"):**
  - Reconocimiento de texto **en el celular** con Google ML Kit: gratis, sin conexión y sin enviar la imagen a terceros.
  - Se extraen los campos claros (CI, nombres, fecha de nacimiento, códigos) y se **precarga el formulario** del sistema. Una persona revisa y confirma cada campo; los dudosos quedan resaltados.
  - La foto se guarda como respaldo (depende de 6.3).
* **Dos caminos para leer la imagen:**

| | ML Kit en el celular (recomendado) | AI Gateway de Neon (modelo que entiende imágenes) |
|---|---|---|
| Costo | Gratis | ⚠️ Saldo prepago con tarjeta, mínimo USD 5, al precio de lista del modelo. Claude Haiku 5.5: USD 0,10 / 0,50 por millón de tokens de entrada / salida. Menos de un centavo por RUDE |
| Sin internet | Sí | No |
| Privacidad | La foto no sale del celular | La foto sale del colegio. Databricks puede guardar entradas y salidas hasta 30 días para control de abusos (no se dice si se puede desactivar) |
| Calidad | Devuelve texto suelto: hay que programar qué es cada campo. Le cuesta la letra a mano | Entiende el formulario y devuelve los campos en JSON. Lee mejor la letra a mano |
| Dificultad | 7 | 5 |

* **Decisión sugerida:** empezar con ML Kit. Pasar al AI Gateway solo si la calidad no alcanza, y después de decidir dos cosas: pagar el saldo (hoy no se usan APIs de pago) y enviar fotos de menores a un tercero.
* **Primero:** juntar 10 a 20 RUDE reales (anonimizados) para medir qué campos se leen bien con cada camino.

---

## 7. 🎙️ Búsqueda por voz en el panel web (dificultad 3; 6 con comandos)
* **Etapa 1 (3/10):** un botón de micrófono en la búsqueda y en la paleta de comandos que dicta el texto, con la Web Speech API (gratis).
* **Etapa 2 (6/10):** comandos con intención: "ir a asistencia de 3.º B", "buscar a Juan Pérez", "notas de Matemática de 5.º A".
* **Opciones de reconocimiento:**

| Opción | Costo | Privacidad | Dificultad |
|---|---|---|---|
| Web Speech API (incluida en el navegador) | Gratis | En Chrome el audio va a servidores de Google. No funciona en Firefox | 3 |
| Whisper dentro del navegador (`transformers.js`, modelo pequeño) | Gratis | El audio no sale de la PC | 5 (la primera vez descarga unos 40 a 150 MB; después queda en caché) |

* **Neon no sirve para esto:** el AI Gateway no tiene ningún modelo de transcripción en su catálogo (revisado el 2026-12-17).
* **Recomendación:** Web Speech API para buscar y navegar, avisando en la interfaz que el audio pasa por Google. Si la privacidad pesa más, Whisper en el navegador. En ningún caso se usa para dictar datos sensibles.

---

## 8. ➕ Otras ideas

| Idea | Dificultad | Nota |
|---|---|---|
| ✅ Encuestas rápidas a familias (sí/no, elegir horario de reunión) | 4 | Hecha el 2026-12-23, sin depender del cuaderno (6.1): panel → Encuestas; el tutor responde en «Avisos» de la app, una vez y en anónimo. Se guarda quién ya respondió y el total de cada opción, nunca juntos; los votos se ven desde 3 respuestas. Migración `20270103000000_family_surveys` |
| Reserva de citas con docentes (horarios de atención) | 5 | |
| ✅ Calendario de exámenes con recordatorio | 3 | Hecho el 2026-12-23: es la agenda de 9.4 |
| Modo emergencia: alerta masiva + "mi hijo/a está conmigo" | 6 | Para simulacros y evacuaciones; enlaza con la Fase 4 |
| Préstamo de biblioteca y materiales con el QR del carnet | 5 | Ya mencionado en la Fase 4 |
| ✅ App en quechua (i18n) | 5 | Preparada (2026-12-23): 661 textos de las familias listos para traducir en `docs/traduccion/quechua.csv`. El selector aparece cuando se carguen las traducciones revisadas por una persona |
| ✅ Tareas con entrega en texto o documento | 6 | Hecha el 2026-12-23: se crean desde «Exámenes y tareas»; hora límite y entregas tardías por tarea; el docente comenta y la nota se registra aparte |

---

## 9. 👥 Ideas por rol

Basado en lo que cada rol puede hacer hoy (`api/src/auth/constants/role-defaults.constant.ts`, los
dashboards de `web-admin/src/features/dashboard` y las vistas de `mobile/lib/features/dashboard`).

### 9.1 Super Admin
**Hoy:** todos los permisos, panel de seguridad (acciones por día, Firebase, clave PII), métricas del sistema y roles.

| Idea | Dificultad | Nota |
|---|---|---|
| Doble factor (TOTP) obligatorio para Super Admin y Director | 5 | Con apps gratuitas como Google Authenticator. Son las cuentas con más poder |
| Alertas de seguridad: intentos fallidos repetidos, inicio de sesión desde un dispositivo nuevo | 4 | Push al Super Admin |
| Estado de las colas (`api/src/queues`): trabajos fallidos, reintentar, vaciar | 4 | Hoy un push que falla no se ve desde el panel |
| Respaldos programados de la base de datos con historial y descarga | 5 | La restauración se queda por consola, sin subir archivos |
| Modo mantenimiento: aviso en web y app, solo lectura | 3 | Útil para el cierre de gestión |
| Activar o desactivar módulos (cuaderno, chat, Momentos clave) | 4 | Permite estrenar funciones de a poco |
| "Ver como" otro usuario (solo lectura y auditado) | 6 | Para soporte: ver lo mismo que ve un padre o un docente |
| Rotación guiada de claves (JWT, clave PII) | 7 | Con el re-cifrado de los datos protegidos |
| ⚠️ Varias instituciones en la misma instalación | 9 | Solo si el sistema se ofrece a otros colegios |

### 9.2 Director
**Hoy:** casi todo el panel, incluidas Secretaría y Regencia. Tiene un panel de pendientes (inscripciones, actualizaciones de datos, cambios de nota, citaciones y justificaciones). **En la app móvil solo ve la pantalla "usar la web".**

| Idea | Dificultad | Nota |
|---|---|---|
| ✅ **App móvil del director**: resumen del día y aprobación de pendientes (cambios de nota, prórrogas, justificaciones) | 6 | Hecho el 2026-12-20: también muestra las alertas tempranas y permite anotar el seguimiento. Inscripciones, datos de familias y citaciones se resuelven en el panel web |
| ✅ Resumen diario por push: asistencia del día, docentes sin registrar asistencia, citaciones | 4 | Hecho el 2026-12-20: de lunes a viernes con clases, a las 14:30. Hora y encendido en Configuración → «Fichas RUDE y asistencia». El aviso lleva solo cantidades. Código: `api/src/daily-digest` |
| ✅ Cumplimiento docente: quién no tomó asistencia hoy, quién está atrasado con las notas del trimestre | 4 | Hecho el 2026-12-20, en «Cumplimiento Docente» (solo Dirección). Revisa 14 días de asistencia (una toma por bloque de periodos seguidos de la misma materia) y las notas publicadas del trimestre. No cuenta feriados, suspensiones ni los días en que nadie del turno tomó asistencia; durante una suplencia responde el suplente. Código: `api/src/teacher-compliance` |
| ✅ Suplencias: docente ausente → sugerir suplentes con hora libre en ese bloque | 6 | Hecho el 2026-12-23, en el cajón «Relevo Temporal y Suplencias» de Asignaciones (solo Dirección). Ordena por horas libres, misma materia, mismo curso, si ya tiene clases ese día y carga. Solo sugiere: Dirección elige |
| Fichas de acompañamiento pedagógico (visita al aula, solo texto) | 5 | Historial por docente |
| ✅ Indicadores para la Distrital: matrícula por sexo, grado y nivel, aprobación, abandono | 5 | Hecha el 2026-12-23. Excel y PDF con firma; solo cantidades. El abandono sale del motivo de la baja y la aprobación, del dictamen de cierre |
| **Delegación temporal de permisos** a un docente o un padre puntual, con vencimiento | 5-6 | ✅ Hecha (2026-12-19). Ver sección 10 |
| ✅ Reuniones de padres con confirmación de asistencia | 5 | Hecha el 2026-12-23, sin depender del cuaderno (6.1): convoca Dirección o el asesor, el tutor confirma en la app y el panel marca quién asistió |

### 9.3 Docente
**Hoy:** panel del día, notas pendientes, vista anual, asistencia (manual y QR), evaluación continua, solicitudes de prórroga y de cambio de nota, y suplencias, en la web y en la app.

| Idea | Dificultad | Nota |
|---|---|---|
| ✅ **Asesor de curso**: un docente ve su curso completo (todas las materias, faltas y conducta) | 5 | Hecho el 2026-12-20: «Mi Curso» en el panel y en la app, solo para quien Dirección asignó como asesor. Es de consulta; puede dejar notas de seguimiento |
| Plan de desarrollo curricular (PDC) por semana, en texto | 6 | Requisito del Ministerio; con plantillas y copia entre paralelos |
| ✅ Copiar actividades evaluativas a otro paralelo de la misma materia | 3 | Hecha el 2026-12-23: ver 9.3.1 |
| Banco de actividades reutilizables de un año para otro | 4 | |
| ✅ Observaciones de seguimiento por estudiante (registro anecdótico) | 4 | Hecha el 2026-12-23: ver 9.3.2 |
| ✅ **"¿Cuánto le falta para aprobar?"** por estudiante y trimestre | 3 | Hecho el 2026-12-20: en la planilla de notas del panel y de la app, los puntos que faltan para 51 en el trimestre y en el promedio anual, con el mismo redondeo que el cierre de gestión |
| ✅ **Estudiantes en riesgo de sus cursos** | 3 | Hecho el 2026-12-21: «Estudiantes en Riesgo» en el panel y en la app, solo con las notas y faltas de las materias del docente; usa los límites de Alertas Tempranas |
| Horario de atención a padres con reservas | 5 | |
| Comunicados y autorizaciones a su curso | — | Ver 6.1 |

#### 9.3.1 Copiar actividades evaluativas a otro paralelo (dificultad 3; ✅ hecha el 2026-12-23)
> **Cómo quedó:** panel → Libreta de Notas → Cuaderno Pedagógico → «Copiar a otro curso» (solo panel, sin migración).
> Ofrece todos los cursos donde el docente da esa materia, con los paralelos del mismo grado primero. Cada curso tiene sus propias fechas.
> API: `GET /grades/continuous/copy-targets/...` y `POST /grades/continuous/items/copy`.

**Para qué:** quien da la misma materia en 3.º A y 3.º B crea las actividades una vez y las copia al otro paralelo.

> **Condición:** solo sirve en gestiones con **cuaderno pedagógico**. La gestión 2026 usa planilla directa, así que se aprovecha desde la próxima gestión que se cree con cuaderno.

* **Uso:** Libreta de Notas → Cuaderno Pedagógico → «Copiar a otro paralelo» → elegir las actividades y uno o más paralelos → revisar las fechas → confirmar.
* **Se copia:** título, descripción, dimensión, tipo, puntaje máximo y fechas. **Nunca** las notas ni quién entregó.
* **Destinos:** solo otras asignaciones del mismo docente, de la misma materia y gestión (o las que suple ese día).
* **Fechas:** se proponen las mismas y se pueden cambiar antes de copiar, porque cada paralelo tiene la clase otro día.
* **Reglas:**
  - El trimestre debe estar abierto en el destino, o tener prórroga (la misma regla que al crear una actividad).
  - Una actividad con el mismo título, dimensión y fecha en el destino se marca «Ya existe» y no se copia.
  - Se copian todas o ninguna, en una sola transacción.
* **Avisos:** al crear una actividad con entrega se avisa a los estudiantes. Al copiar varias debe salir **un solo aviso por curso**, no uno por actividad.
* **Trabajo:** un endpoint en `api/src/grades/continuous-assessment.service.ts` (junto a `createItem`) y un cajón en `continuous-assessment-tab.tsx`. No necesita migración. En la app se puede dejar para después.
* **Se relaciona con:** el banco de actividades de un año para otro (4), que usaría la misma copia.

#### 9.3.2 Observaciones de seguimiento por estudiante (dificultad 4; ✅ hecha el 2026-12-23)
> **Cómo quedó:**
> * **Panel:** botón «Observaciones» en Estudiantes en Riesgo, la planilla de notas y Estudiantes; sección propia en el cajón de «Mi Curso» y en el de Alertas Tempranas.
> * **App:** pantalla «Observaciones» desde Estudiantes en Riesgo, la planilla (⋮), Mi Curso y las alertas del director.
> * **API:** `/student-observations` (tabla `student_observations`, migración `20261228000000_student_observations`).
> * **Decidido:** los demás docentes no las ven; se conservan entre gestiones para Dirección y el asesor actual. Dirección solo lee. El asesor también escribe, con o sin materia. No es configurable.
> * **Auditoría:** consta quién y cuándo, nunca el tipo ni el texto (tampoco en los datos de la petición).

**Para qué:** que el docente anote qué observó o qué hizo con un estudiante. Completa «Estudiantes en Riesgo»: se ve quién va mal y queda escrito qué se intentó.

* **Uso:** desde «Estudiantes en Riesgo», la planilla o «Mi Curso» → estudiante → «Observaciones» → escribir y guardar. En el panel y en la app.
* **Datos:** estudiante (su inscripción), autor, materia, fecha, tipo (académica, actitud, apoyo dado, conversación con la familia) y texto de hasta 500 letras.
* **Quién la ve:**

| Persona | Ve |
|---|---|
| Docente | Las que escribió |
| Asesor del curso | Todas las de su curso |
| Dirección | Todas |
| Familia y estudiante | Ninguna |

* **Reglas:**
  - El docente solo anota sobre estudiantes de sus materias (o de las que suple ese día).
  - El autor puede corregir o borrar la suya durante 24 horas; después queda fija. Todo pasa por Auditoría.
  - **No es una falta de conducta:** no cuenta en Regencia ni en las alertas. Lo grave se sigue reportando con «Reportar incidente».
  - Sin fotos ni archivos.
* **Qué ya existe:** `AlertFollowUp` guarda las notas de Dirección y del asesor ante una alerta. **Conviene una tabla propia:** esas notas van atadas a una alerta y deciden si está atendida; mezclar ambas cambiaría ese cálculo.
* **Privacidad:** el texto puede tocar temas de salud o familia de un menor. En Auditoría debe constar el cambio, no el contenido, y el formulario debe pedir que se escriban solo hechos observados.

### 9.4 Otros roles (en corto)

| Rol | Idea | Dificultad |
|---|---|---|
| Secretaría | Constancias de inscripción en PDF con un QR que las valida | 5 |
| Secretaría | Lista de espera de inscripciones cuando el curso llega al cupo | 4 |
| Portero | ✅ Validar QR sin conexión: la app guarda, cifradas, las huellas SHA-256 de los carnets vigentes (`GET /departures/offline-cards`) y las renueva cada media hora. Solo reconoce carnets: pases y salidas siguen necesitando internet | 5 |
| Portero | ✅ Registro de visitantes (nombre, CI, a quién visita, hora de entrada y salida). Sin fotos; el C.I. es opcional y se guarda cifrado | 3 |
| Padre | Autorizaciones y cuaderno (6.1), ✅ resumen semanal (sección 2) | — |
| Estudiante | ✅ Agenda de exámenes y actividades con recordatorios (hecha el 2026-12-23). El docente anota en «Exámenes y tareas» (panel y app); la familia la ve en el inicio de la app, junto a eventos y feriados. El recordatorio va en el aviso de la víspera | 3 |
| Estudiante | Momentos clave (1.1) | — |

---

## 10. 🔑 Delegación temporal de permisos (observación de la defensa)

> ✅ **Implementada el 2026-12-19.** Observación del tribunal en la defensa (2026-12-17).
>
> **Cómo quedó:**
> * **Dónde:** panel web → Usuarios → pestaña **Tareas delegadas**, o «Delegar tarea» en el menú ⋮ de cada cuenta.
> * **Modelo:** `permission_grants` guarda el nombre de la tarea, no los permisos. El catálogo está en `api/src/auth/constants/delegation-tasks.constant.ts`: para agregar una tarea o cambiar el máximo de 30 días se edita ese archivo.
> * **Sin caché de delegaciones:** se consultan en cada petición junto con la sesión, así que dar, quitar y vencer es inmediato.
> * **Dejan de regir solas** si vencen, si quien las dio está de baja o perdió el permiso, o si quien las recibió pasó a solo consulta. Lo recibido no se puede volver a delegar.
> * **Docente con la asistencia o las inscripciones delegadas:** en la app y en su libreta sigue viendo solo sus cursos; las pantallas del panel piden todos con `?scope=all`.
> * **Padre delegado:** entra al panel solo mientras dura la tarea, y su inicio son sus tareas. Al terminar, se cierra su sesión del panel.
> * **Avisos** (campana y push): al recibirla, a las 8:00 del día anterior al último, y al quitarla.
> * **Pendiente:** la tarea «Apoyo en reuniones de padres». El módulo de reuniones ya existe (2026-12-23), pero todavía no se delega.

### 10.1 Qué se pide
La dirección da a **una persona puntual** permiso para una tarea, **por un tiempo limitado**, y se lo quita después:
* **Docente:** por ejemplo, revisar inscripciones o publicar avisos durante una semana, sin dar ese permiso a todos los docentes ni cambiarle el rol. Al terminar vuelve a ser un docente normal.
* **Padre o madre:** a veces ayudan en reuniones o actividades. La cuenta de padre ya existe, pero hoy no entra al panel web. Con la delegación, la directora le abre el panel solo para esa tarea y solo esos días.

### 10.2 Estado actual del código (revisado el 2026-12-17)
**A favor:**
* `api/src/auth/strategies` (JWT) **calcula los permisos en cada petición** a partir del rol, con caché en memoria (`rolePermissionsCacheKey`). Si ahí se suman los permisos delegados, se aplican y se quitan **al instante**, sin volver a iniciar sesión.
* `api/src/auth/guards/permissions.guard.ts` decide **por permiso, no por rol**: no hay que cambiarlo.
* Varios services ya filtran por permiso (`read:all` frente a `read:own`): asistencia, cursos, disciplina, inscripciones, notas y asignaciones docentes.

**En contra:**
* El usuario tiene **un solo rol** (`User.roleId`). No existen permisos por usuario.
* Hay **13 lugares de la API que preguntan por el nombre del rol** en vez del permiso. Hay que revisarlos para cada tarea delegable:
  - `api/src/common/account-standing.ts` (líneas 19, 20, 33 y 49)
  - `api/src/institutions/institutions.service.ts` (43)
  - `api/src/timetables/timetables.service.ts` (385, 501, 525 y 559)
  - `api/src/users/users.service.ts` (280, 294, 359 y 415)
* **El panel web bloquea a los padres por rol:** `web-admin/src/features/auth/hooks/use-login.ts` tiene `MOBILE_ONLY_ROLES = ['PADRE', 'ESTUDIANTE', 'PORTERO']`.
* **El dashboard web se elige por rol** (`web-admin/src/features/dashboard/components/dashboard-page.tsx`): un padre delegado no tendría pantalla de inicio.

### 10.3 Diseño propuesto
**Modelo (Prisma):** `PermissionGrant` con:
* `userId` (quién recibe) y `grantedById` (quién delega);
* los permisos de la tarea (tabla puente con `Permission`, o el nombre de un paquete);
* `startsAt`, `expiresAt` y `reason`;
* `revokedAt` y `revokedById` (si se quita antes de tiempo).

**Permisos efectivos** = permisos del rol + permisos de las delegaciones vigentes (`startsAt ≤ ahora < expiresAt` y sin `revokedAt`).
* Se calculan en la estrategia JWT, con una caché por usuario que se borra al dar o quitar una delegación.
* **El vencimiento es automático:** se filtra por fecha en cada petición. No depende de un cron ni de que alguien lo quite. La caché debe vencer antes que el permiso.

**Tareas en lenguaje simple:** la directora no elige permisos técnicos, sino paquetes predefinidos:

| Tarea | Permisos | ¿Para padres? |
|---|---|---|
| Revisar inscripciones | `read:all:Enrollment`, `write:any:Enrollment` | No |
| Publicar avisos | `manage:all:Notice` | No |
| Editar el sitio web | `manage:all:Website` | Sí |
| Asistencia general / justificaciones | `read:all:Attendance`, `manage:all:Attendance` | No |
| Apoyo en reuniones de padres | Permiso nuevo y acotado (por ejemplo, registrar la asistencia de la reunión) | Sí |

**Reglas de seguridad:**
1. **Nadie delega lo que no tiene.** Así no se pueden escalar privilegios.
2. **Lo que nunca se delega:** `manage:all:all`, roles, usuarios, instituciones y auditoría.
3. **Duración máxima de 30 días**, renovable con una delegación nueva.
4. **Padres:** solo tareas que no muestran notas, faltas ni datos personales de otros estudiantes (están marcadas en la tabla de arriba).
5. **Auditoría:** se registra quién delegó, a quién, qué, desde y hasta cuándo, y quién lo quitó. Lo que hace el delegado ya queda con su propio usuario.
6. **Si quien delegó pierde el permiso o deja el cargo**, sus delegaciones se cancelan.
7. **Las cuentas suspendidas** (`account-standing.ts`) no usan delegaciones.

### 10.4 Pantallas
* **Web, dirección:** en Usuarios, el botón **"Delegar tarea"** (persona → tarea → desde y hasta → motivo), una lista de **delegaciones activas** con el botón **"Quitar"** y un historial de vencidas.
* **Web, delegado:** un aviso fijo ("Tienes acceso a *Publicar avisos* hasta el 20/03") y un menú que solo muestra lo delegado.
* **Web, padre delegado:** se cambia `MOBILE_ONLY_ROLES` por "entra quien tenga al menos un permiso del panel", y se le da una pantalla de inicio simple con sus tareas delegadas.
* **App:** push al recibir la delegación, el día antes de que venza y al quitarse. Si la tarea es solo del panel, se aclara que se hace en la web.

### 10.5 Trabajo y dificultad

| Parte | Dificultad |
|---|---|
| API: modelo, endpoints para dar, quitar y listar, permisos efectivos en la estrategia JWT y caché por usuario | 3 |
| API: revisar los 13 chequeos por nombre de rol en las tareas delegables, más tests (escalada, vencimiento, revocación) | 2 |
| Web: pantalla de delegaciones y aviso para el delegado | 2 |
| Web: acceso de padres delegados y su pantalla de inicio | 2 |
| Móvil: avisos push y mensaje "se hace en la web" | 1 |
| **Total** | **5/10 solo docentes · 6/10 con padres** |

* **Verificación cruzada:** el cambio toca la autenticación, así que hay que probarlo en web-admin **y** en mobile (regla del monorepo).
* **Pruebas mínimas:**
  - el docente delegado puede hacer la tarea y, al vencer, recibe 403 sin cerrar sesión;
  - nadie puede delegar un permiso que no tiene;
  - el padre delegado no ve datos de otros estudiantes.

---

## 11. 🎨 Colores por nivel educativo (observación de la defensa)

> **Hecho.** Observación del tribunal en la defensa (2026-12-17). Lo que sigue describe el problema original.

### 11.1 Qué se pide
Que el color ayude a leer la interfaz. Hoy, en la población escolar, el color distingue el género, pero no el nivel. Debería haber un color para Primaria, otro para Secundaria (y otro para Inicial), aplicado **igual en todas las pantallas** donde sirva.

### 11.2 Estado actual (revisado el 2026-12-17, solo leyendo el código)

| Lugar | Inicial | Primaria | Secundaria |
|---|---|---|---|
| `web-admin/src/features/classrooms/components/classrooms-table.tsx:15` y `classrooms-grid.tsx:16` | amarillo | azul | morado |
| `web-admin/src/features/teacher-assignments/components/classroom-selector.tsx:7` | **verde** | azul de la marca | **azul oscuro** |
| Población escolar (`StudentsTable.tsx:19`, `StudentsGrid.tsx:36`) | sin color de nivel | sin color de nivel | sin color de nivel |
| App móvil | sin color de nivel | sin color de nivel | sin color de nivel |

**Problemas:**
1. **Un mismo nivel con colores distintos** según la pantalla.
2. **Choque con los colores de estado:** `web-admin/src/index.css` redefine el amarillo de Tailwind como *advertencia* y el verde como *éxito*. Inicial se ve como "advertencia" en una pantalla y como "aprobado" en otra.
3. **El azul significa tres cosas:** la marca (botones y acciones), "masculino" en los avatares y "Primaria" en los cursos.
4. **En población escolar, el único color es el del género** (rosa = F, azul = M). Usa un estereotipo y gasta el color en el dato menos útil para gestionar.

### 11.3 Propuesta

| Nivel | Color (modo claro) | Fondo / texto del chip | Modo oscuro |
|---|---|---|---|
| Inicial | magenta `#db2777` | `#fdf2f8` / `#9d174d` | `#ec4899` |
| Primaria | celeste `#0284c7` | `#f0f9ff` / `#075985` | `#0ea5e9` |
| Secundaria | violeta `#7c3aed` | `#f5f3ff` / `#5b21b6` | `#8b5cf6` |

* **Validación** con un script de color (separación con visión normal y con daltonismo, contraste ≥ 3:1):
  - Los tres pasan en modo claro (fondo blanco) y en modo oscuro (`#0b0f1a`). El par más cercano es Primaria y Secundaria (ΔE 19,8 con visión normal y 9,2 con deuteranopía), dentro de lo aceptable.
  - Se descartaron el verde azulado y el naranja porque se confundían con el verde de *éxito* y el ámbar de *advertencia*.
  - **Riesgo aceptado:** el magenta de Inicial se parece un poco al rojo de *peligro* con visión normal (ΔE 13,1). Se acepta porque Inicial siempre lleva su etiqueta escrita y los estados siempre llevan ícono.
* **Reglas:**
  1. **Un solo origen.** Tokens `uecg-level-inicial`, `uecg-level-primaria` y `uecg-level-secundaria` (más sus variantes `-soft` y `-ink`) en `web-admin/src/index.css` y en `mobile/lib/core/theme/app_theme.dart`. Un componente `<LevelBadge level>` en web (y su equivalente en Flutter) reemplaza los mapas copiados en cada pantalla.
  2. **El color nunca va solo:** siempre acompaña al texto ("Primaria") o al código del curso ("3B").
  3. **Colores reservados:** el azul `#000089` solo para marca y acciones. Verde, ámbar y rojo solo para estados (siempre con ícono).
  4. **Género sin rosa y azul:** el avatar del estudiante toma el **color de su nivel**, y el género se muestra como texto ("F" o "M") o en una columna con filtro.
* **Dónde aplicarlo:**
  - **Panel web:** población escolar (avatar y columna de curso), cursos, asignación docente, inscripciones, notas, asistencia, cierre de gestión, filtros por nivel y dashboards con conteos por nivel.
  - **App móvil:** chips de curso (docente y padre).
  - **Landing:** `landing/src/components/Levels.astro`.
* **Dificultad: 3/10.** Tokens y componente, más reemplazar unos 10 a 15 lugares. Hay que verlo en el navegador en modo claro y oscuro, y en la app en un celular chico y uno grande.

---

## 12. 📱 Recordar la última cuenta e iniciar sesión con huella (observación de la defensa)

> **Prioridad alta.** Observación y recomendación del tribunal en la defensa (2026-12-17). **Hecho el 2026-12-19** (tokens solo cifrados, recordar cuenta y huella nivel A). Falta solo el nivel B. Si se registra otra huella en el celular, la app desactiva la opción y pide el PIN (se detecta en Android).

### 12.1 Qué se pide
1. **Recordar la última cuenta:** la app muestra la cuenta con la que se entró la última vez. La persona la toca y **solo escribe la contraseña**.
2. **Huella:** poder activar el inicio de sesión con huella (o Face ID).

### 12.2 Estado actual (revisado el 2026-12-17)
* **Login:** `mobile/lib/features/auth/presentation/screens/login_screen.dart` siempre pide usuario y contraseña desde cero.
* **Mientras no se cierre sesión, la sesión ya queda guardada:** el refresh token la mantiene viva y el PIN rápido (`mobile/lib/features/auth/presentation/widgets/pin_lock_gate.dart`) bloquea la app al abrirla o después de 2 minutos en segundo plano.
* **Al cerrar sesión se borra todo:** `SecureStorageService.deleteToken()` (`mobile/lib/core/services/secure_storage_service.dart`) elimina los tokens, el perfil guardado (`uecg_cached_user_profile`) y el PIN. Por eso la app no recuerda a nadie.
* **No hay huella:** falta el paquete `local_auth`. El `enableBiometricAttendance` de `institution_model.dart` es un ajuste de asistencia de la institución, no tiene que ver con el login.
* **Android:** `MainActivity` extiende `FlutterActivity`, pero `local_auth` exige `FlutterFragmentActivity`. `minSdk = 24` alcanza.

### 12.3 Recordar la última cuenta (dificultad 2)
* **Al cerrar sesión** se guarda una **tarjeta de cuenta sin nada secreto**: nombre, rol, iniciales y el usuario. Va en el almacenamiento cifrado, con una clave propia que `deleteToken()` no borra.
* **En el login** aparece **"Continuar como María P. · Docente"**. Al tocarla, el usuario ya viene cargado y solo se pide la contraseña.
* **Opciones:** "Usar otra cuenta" y "Olvidar esta cuenta".
* **Hasta 3 cuentas recordadas**, porque en las familias es común compartir el celular (padre e hijo). Se ordenan por el último uso.
* **Privacidad:**
  - El usuario se muestra parcialmente oculto (`ma•••@…`, o el CI con los dígitos ocultos).
  - **Nunca se guarda la contraseña.**
  - Al borrar los datos de la app desaparecen las tarjetas.
* **No toca la API**, así que web-admin no se ve afectado.

### 12.4 Huella

| Nivel | Qué hace | Dificultad | ¿Toca la API? |
|---|---|---|---|
| **A. Huella en vez del PIN** (recomendado primero) | Desbloquea la sesión guardada; el PIN queda como respaldo | 3 | No |
| **B. Volver a entrar con huella** | Después de cerrar sesión o de que venza, la tarjeta "Continuar como…" entra con huella, sin contraseña | 5 | Sí |

**Nivel A:**
* Agregar `local_auth`.
* **Android:** cambiar `MainActivity` a `FlutterFragmentActivity` y agregar el permiso `USE_BIOMETRIC`.
* **iOS:** agregar `NSFaceIDUsageDescription` en `Info.plist`.
* En `PinLockGate`: primero se intenta con huella y, si falla o se cancela, se pide el PIN. Se mantiene el límite actual de 5 intentos del PIN.
* **Solo si la persona quiere:** se ofrece después del primer login (o al configurar el PIN) y se puede apagar en el perfil.
* En celulares sin sensor, la opción no se muestra.

**Nivel B:**
* La API emite un **token propio del dispositivo** (de larga duración, revocable, ligado al equipo).
* Ese token se guarda protegido por biometría en el almacenamiento cifrado.
* Se revoca desde "Dispositivos conectados" (`connected_devices_modal.dart`, que ya existe) y al cambiar la contraseña.
* **La contraseña nunca se guarda.**
* Como toca la autenticación de la API, hay que **verificarlo también en web-admin** (regla del monorepo).

**Riesgos y reglas:**
* **Prerrequisito:** resolver `TODO(token-storage)` (los tokens también se copian sin cifrar en `shared_preferences`). Si no, la huella protege la puerta, pero la llave queda copiada afuera.
* **Celular compartido:** cualquier huella registrada en el equipo desbloquea la app. Hay que avisarlo al activarla.
* **Huella nueva en el celular:** si se agrega una huella nueva, la app vuelve a pedir la contraseña (cambia el conjunto biométrico del equipo).
* **Pruebas:** en un celular con sensor y en uno sin sensor, con la huella cancelada, con huellas fallidas, al volver de segundo plano y al cerrar sesión (la tarjeta queda y la huella se desactiva).

### 12.5 Resumen

| Función | Dificultad |
|---|---|
| Prerrequisito: tokens solo cifrados (`TODO(token-storage)`) | 3 |
| Recordar la última cuenta (hasta 3) | 2 |
| Huella, nivel A (desbloqueo) | 3 |
| Huella, nivel B (volver a entrar) | 5 |
| **Recomendado: recordar cuenta + huella A** | **4** |

---

## 13. 📄 Visor de PDF y reportes sin leyendas de estado (observación de la defensa)

> **Hecho.** Corrección pedida por el tribunal en la defensa (2026-12-17). Lo que sigue describe el problema original.

### 13.1 Qué se pide
1. **Ver antes de descargar:** al pedir un reporte, primero se abre un **visor de PDF dentro del sistema**. Descargarlo es opcional.
2. **Sin estado del documento:** el reporte no dice si es "oficial", "informativo" ni "sin valor oficial". Solo muestra el contenido.

### 13.2 Estado actual (revisado el 2026-12-17)
**Todo se descarga directo** (se crea un enlace con `download` y se hace clic automáticamente). La app móvil no genera PDF.

| Documento | Se genera en | Se descarga en |
|---|---|---|
| Boletín de notas | Navegador (`web-admin/src/features/reports/components/BolivianLibreta.tsx`) | `web-admin/src/features/students/components/students-page.tsx:143` |
| Sábana de notas | API (`api/src/reports/templates/GradeSheetPdf.tsx`) | `web-admin/src/features/grades/hooks/use-grade-sheet-export.ts:45` |
| Planilla de asistencia | API (`api/src/reports/templates/AttendanceSheetPdf.tsx`) | `web-admin/src/features/attendance/hooks/use-attendance-sheet-export.ts:57` |
| Horario por aula | API | `web-admin/src/features/timetables/hooks/use-timetable-export.ts:61` |
| RUDE | Navegador (`RudePdfTemplate`) | `web-admin/src/features/enrollments/hooks/use-enrollment-actions.tsx:58` |
| Credencial de usuario | Navegador | `web-admin/src/features/users/components/user-drawer.tsx` y el asistente de configuración |
| Carnet | Navegador | **Ya tiene visor** (`web-admin/src/features/identity/components/student-carnet-pdf.tsx`, con `PDFViewer`) |

* **La API** responde con `Content-Disposition: attachment` en `api/src/reports/reports.controller.ts` (líneas 62 y 111).
* **Leyendas de estado que hay que quitar:**
  - Boletín: "Documento informativo · Educación…" (`BolivianLibreta.tsx:150`) y el recuadro "DOCUMENTO INFORMATIVO — SIN VALOR OFICIAL / No reemplaza a la Libreta… del SIE" (`BolivianLibreta.tsx:303-307`).
  - Sábana de notas: el sello "DOCUMENTO OFICIAL" / "BORRADOR" (`GradeSheetPdf.tsx:317`) y la marca de agua "BORRADOR" (`GradeSheetPdf.tsx:530`).
  - Credenciales: el sello "Documento Oficial" (`web-admin/src/features/users/components/credential-template.tsx:323` y `web-admin/src/features/institutions/components/setup-wizard/setup-credential-template.tsx:329`).
* **Textos de la interfaz:**
  - "Compilando Documento Oficial…" (`ApproveEnrollmentDrawer.tsx:96`).
  - "Generando documento oficial…" (`use-enrollment-actions.tsx:52`).
  - "(informativos)" en `StudentsHeader.tsx:37` y en el `@ApiTags` de `reports.controller.ts`.

### 13.3 Propuesta
* **Un visor único:** `web-admin/src/shared/ui/pdf-preview-dialog.tsx`, que recibe un `Blob` (generado en el navegador o traído de la API).
  - Lo muestra con el visor del navegador (un `iframe` con la URL del archivo). No hace falta otra librería.
  - Arriba: **Descargar** (opcional, con el nombre de archivo actual), **Imprimir** y **Cerrar**.
  - Al cerrar se libera la URL (`URL.revokeObjectURL`).
* **Botones:** "Descargar" pasa a decir **"Ver"** en los 6 lugares de la tabla. El carnet se adapta al mismo visor, para que todo se vea igual.
* **API:** `Content-Disposition` pasa a `inline`, y se mantiene el nombre de archivo para cuando se descarga.
* **En lugar de las leyendas:** una línea neutra al pie, por ejemplo "Generado por el sistema UECG el 17/12/2026 a las 10:32". No dice nada sobre si es oficial, pero mantiene el registro de cuándo salió.
* **Sábana con el trimestre abierto:** en vez de "BORRADOR", un dato neutro, por ejemplo "Notas al 17/12/2026 · 3.er trimestre en curso". Así nadie imprime notas provisorias creyendo que son definitivas.
* **Se queda como descarga directa:** la exportación masiva de horarios en ZIP, porque un ZIP no se puede previsualizar.
* **Cambio de decisión:** antes el boletín se presentaba como "informativo" porque la libreta oficial la emite el SIE. Con esta corrección pasa a ser un reporte sin estado. La línea de fecha ayuda a que no se confunda con la libreta oficial.

### 13.4 Trabajo y dificultad

| Parte | Esfuerzo |
|---|---|
| Componente `PdfPreviewDialog` | 1 |
| Conectar los 6 lugares que hoy descargan directo, y el carnet | 1,5 |
| Quitar leyendas y sellos, agregar la línea de fecha y ajustar los textos | 0,5 |
| **Total** | **3/10** |

* **Pruebas:**
  - El visor abre cada reporte, y los botones Descargar e Imprimir funcionan.
  - Nada se descarga solo.
  - Ningún PDF contiene "oficial", "informativo" ni "borrador".
  - Probar en Chrome, Edge y Firefox, porque el visor depende del navegador.
* Al 2026-12-17 ninguna prueba busca esos textos. Agregar una que confirme que no aparecen.

---

## 🧭 Orden sugerido

> Reemplazado por el **plan cerrado** del inicio (2026-12-23). Se conserva como registro.

0. **Observaciones de la defensa:** ✅ delegación temporal de permisos (hecha, sección 10), ✅ colores por nivel (sección 11), ✅ recordar cuenta + huella (sección 12, falta el nivel B) y ✅ visor de PDF sin leyendas de estado (sección 13).
1. ✅ **Eventos de dominio (4).** Es infraestructura que habilita lo demás.
2. ✅ **Modo auditor (6).** Da confianza y es la base de la trazabilidad del cuaderno.
3. **Cuaderno de comunicados con autorizaciones (6).** Mayor impacto diario para el colegio.
4. ✅ **App móvil del director (6)** y ✅ **asesor de curso (5)**. Cubren los vacíos más grandes por rol.
5. ✅ **Momentos clave + Kuntur (6 + 5; hecho el 2026-12-20).** Identidad y experiencia.
6. ✅ **Alertas tempranas (6).**
7. ✅ **Subida de archivos (6)**: base, justificaciones y fotos de la landing hechas (6.3); luego **RUDE asistido (7)**.
8. ⚠️ **Canal de anuncios por curso (5)**, y el **chat bidireccional (8)** solo si hace falta.
