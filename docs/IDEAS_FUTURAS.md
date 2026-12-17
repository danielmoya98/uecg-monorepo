# 💡 Ideas futuras — UECG Monorepo

> **Estado:** banco de ideas (TODO futuro). Nada de esto está implementado ni comprometido.
> Recopilado el 2026-12-16, después de la defensa. Cada idea lleva una **dificultad del 1 al 10**
> (1 = una tarde, 10 = un proyecto entero) pensada para el equipo actual.
>
> Algunas ideas **cambian decisiones vigentes** (sin subida de archivos; avisos solo por push y
> WhatsApp manual). Están marcadas con ⚠️ y requieren decidirlo explícitamente antes de empezar.

---

## 📋 Resumen

| # | Idea | Área | Dificultad |
|---|---|---|---|
| 1 | Momentos clave con Kuntur (celebración a pantalla completa) | mobile + api | 6 |
| 2 | Mascota Kuntur (arte + animación Rive) | diseño | 5 (8 con arte profesional) |
| 3 | Cuaderno de comunicados digital con autorizaciones firmadas | api + mobile + web | 6 |
| 4 | ⚠️ Chat propio por curso | api + mobile + web | 8 |
| 5 | Modo auditor: antes/después de cada dato | api + web | 6 |
| 6 | ⚠️ Subida de archivos (justificaciones con foto) | api + mobile | 5 |
| 7 | ⚠️ RUDE desde una foto (lectura asistida) | mobile + api | 7 (9 si fuera 100 % automático) |
| 8 | Búsqueda y comandos por voz en el panel web | web | 3 (6 con comandos) |
| 9 | Alertas tempranas de estudiantes en riesgo | api + web | 6 |
| 10 | Eventos de dominio en la API | api | 4 |

El detalle de cada área está más abajo. El **orden sugerido** está al final.

---

## 1. 🦅 Momentos clave y la mascota Kuntur

### 1.1 Momentos clave (dificultad 6)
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

### 1.2 Kuntur, la mascota del colegio (dificultad 5; 8 con arte profesional)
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
| Boletín visual (evolución de notas por trimestre) | 4 | Informativo; el oficial sigue siendo el del SIE |
| Lectura sin conexión (horario, calendario y notas en caché) | 5 | Complementa el offline-first de la Fase 5 |
| Widget de pantalla de inicio ("Próxima clase: Física, aula 3") | 6 | APIs distintas en Android e iOS |
| Justificación de faltas desde la app (texto) | 4 | Con foto: ver 6.1 |
| Recordatorio push el día antes de cada evento del calendario | 3 | Con `api/src/queues` |
| Modo oscuro y tamaño de letra accesible | 3 | Pensado para tutores mayores |
| Racha de asistencia ("15 días seguidos") | 3 | Alimenta los Momentos clave |
| Resumen semanal para tutores ("Ana: 0 faltas, 2 notas nuevas") | 4 | Un push por semana, desactivable |

---

## 3. 🖥️ Panel web (web-admin)

| Idea | Dificultad | Nota |
|---|---|---|
| Alertas tempranas: estudiantes en riesgo (notas que bajan + faltas) | 6 | Mayor valor académico. Reglas simples primero, sin IA |
| Panel comparativo por curso y materia (promedios, dispersión) | 5 | |
| Generador de mensajes de WhatsApp (plantilla → copiar → abrir `wa.me`) | 3 | Respeta el canal manual actual |
| Asistente de inicio de gestión (clonar cursos, materias y asignaciones) | 6 | Ahorra horas en febrero |
| Vista "mi día" del docente (horario + pendientes) | 4 | |
| Más acciones en la paleta de comandos y acciones masivas | 3 | `web-admin/src/features/command-palette` |
| Búsqueda y comandos por voz | 3 / 6 | Ver 8 |
| Modo auditor | 6 | Ver 5.1 |

---

## 4. 🌐 Landing (Astro)

| Idea | Dificultad | Nota |
|---|---|---|
| Animaciones al hacer scroll (View Transitions + CSS) | 3 | Sin JS pesado |
| Contadores ("+800 estudiantes", años de historia) | 2 | Números fijos o calculados al compilar |
| Línea de tiempo histórica del colegio | 3 | |
| Sección de preinscripción informativa (requisitos, fechas, botón de WhatsApp) | 2 | |
| Mapa o recorrido interactivo ampliado | 5 | Partiendo de `SchoolMap.astro` |
| Lighthouse alto + SEO local (schema.org `School`) | 3 | |
| Kuntur como guía de la página | 4 | SVG/Rive liviano |

---

## 5. ⚙️ API: calidad y mantenibilidad

### 5.1 Modo auditor: antes y después de cada dato (dificultad 6)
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
| Eventos de dominio (`@nestjs/event-emitter`): `StudentPromoted` → milestone + push + auditoría | 4 | Desacopla módulos; es la base de los Momentos clave |
| Repositorios por módulo en vez de Prisma directo en los services | 6 | Tests sin base de datos. Ir módulo por módulo, empezando por `grades` y `annual-closure` |
| Contrato tipado compartido (OpenAPI → tipos TS para web y modelos Dart para mobile) | 5 | Automatiza la verificación cruzada web/mobile |
| Errores con códigos de dominio (`GRADE_PERIOD_CLOSED`, …) | 3 | Mensajes iguales en web y mobile |
| Tests e2e de los flujos críticos (cierre anual, notas, ABAC) | 5 | |
| Caché Redis para dashboards y reportes | 4 | |
| Healthcheck y logs estructurados (pino) | 2 | Útil al desplegar |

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

### 6.3 ⚠️ Subida de archivos (dificultad 5)
Cambia la decisión vigente de no subir archivos.

* **Primer uso:** foto como respaldo de una justificación de falta. Después: adjuntos del cuaderno y del chat.
* **Requisitos:**
  - Almacenamiento compatible con S3 (MinIO en local, Cloudflare R2 en línea).
  - URLs firmadas que vencen.
  - Acceso con ABAC: solo el tutor, el docente del curso y la dirección.
  - Compresión en el celular antes de subir (por ejemplo, máximo 1600 px y JPEG al 80 %).
  - Validación de tipo y tamaño (imágenes y PDF; por ejemplo, máximo 5 MB).
  - Borrado al vencer la retención.
* **Privacidad:** son documentos de menores. Nunca se exponen con URLs públicas y todo acceso se registra en la auditoría.

### 6.4 ⚠️ RUDE desde una foto (dificultad 7; 9 si fuera 100 % automático)
* **Realidad:** el RUDE es un formulario largo, muchas veces escrito a mano. Ningún OCR gratuito lo llena solo con fiabilidad.
* **Propuesta realista ("lectura asistida"):**
  - Reconocimiento de texto **en el celular** con Google ML Kit: gratis, sin conexión y sin enviar la imagen a terceros.
  - Se extraen los campos claros (CI, nombres, fecha de nacimiento, códigos) y se **precarga el formulario** del sistema. Una persona revisa y confirma cada campo; los dudosos quedan resaltados.
  - La foto se guarda como respaldo (depende de 6.3).
* **Primero:** juntar 10 a 20 RUDE reales (anonimizados) para medir qué campos se leen bien.

---

## 7. 🎙️ Búsqueda por voz en el panel web (dificultad 3; 6 con comandos)
* **Etapa 1 (3/10):** un botón de micrófono en la búsqueda y en la paleta de comandos que dicta el texto, con la Web Speech API (gratis).
* **Etapa 2 (6/10):** comandos con intención: "ir a asistencia de 3.º B", "buscar a Juan Pérez", "notas de Matemática de 5.º A".
* **Limitaciones:**
  - Funciona en Chrome y Edge, no en Firefox.
  - En Chrome el audio se procesa en servidores de Google. Hay que avisarlo en la interfaz y no usarlo para dictar datos sensibles.

---

## 8. ➕ Otras ideas

| Idea | Dificultad | Nota |
|---|---|---|
| Encuestas rápidas a familias (sí/no, elegir horario de reunión) | 4 | Reutiliza el motor del cuaderno (6.1) |
| Reserva de citas con docentes (horarios de atención) | 5 | |
| Calendario de exámenes con recordatorio | 3 | |
| Modo emergencia: alerta masiva + "mi hijo/a está conmigo" | 6 | Para simulacros y evacuaciones; enlaza con la Fase 4 |
| Préstamo de biblioteca y materiales con el QR del carnet | 5 | Ya mencionado en la Fase 4 |
| App en quechua o aymara (i18n) | 5 | Hay que traducir con personas, no a máquina |
| Tareas con entrega en texto (con archivos después de 6.3) | 6 | |

---

## 🧭 Orden sugerido

1. **Eventos de dominio (4).** Es infraestructura que habilita lo demás.
2. **Modo auditor (6).** Da confianza y es la base de la trazabilidad del cuaderno.
3. **Cuaderno de comunicados con autorizaciones (6).** Mayor impacto diario para el colegio.
4. **Momentos clave + Kuntur (6 + 5).** Identidad y experiencia.
5. **Alertas tempranas (6).**
6. ⚠️ **Subida de archivos (5)**, luego **RUDE asistido (7)**.
7. ⚠️ **Canal de anuncios por curso (5)**, y el **chat bidireccional (8)** solo si hace falta.
