# Decisiones UX del panel web: selección en tablas, deshacer, atajos, sidebar, Regencia, tipografía, exportación de asistencia, Actualizaciones RUDE, encabezados, Carga horaria, migración al sistema de diseño y patrones de interacción

> Estado: **propuesta aprobada** (16-dic-2026). Lo ya implementado se marca como **Hecho** en cada sección y en el §14.
> Alcance: `web-admin`. No afecta la API salvo donde se marca «requiere API».

---

## 1. Casillas de selección en tablas (acciones en lote)

### 1.1 Situación antes del cambio

| Tabla | Casillas | Acción en lote hoy |
|---|---|---|
| Población escolar | Sí | **Exportar RUDE** (un PDF con el RUDE de cada seleccionado, tope 60) |
| Usuarios | Sí | **Ninguna**: se puede seleccionar, la barra muestra el contador y solo ESC limpia |
| Otras 27 tablas | No | — |

La barra (`SwissBatchActionBar`) ya acepta `onDelete` / `onExport`, pero ninguna tabla los usa.

### 1.2 Decisión

- **No se ponen casillas en todas las tablas.** Se estandariza el componente (`useBatchSelection` + `SwissBatchActionBar`) y la columna solo aparece **si la tabla tiene al menos una acción en lote real** para el rol actual.
- Una casilla sin acción es un adorno que confunde; si una tabla queda sin acciones, se retira la columna (caso Usuarios hasta que tenga las suyas).
- Las acciones en lote respetan los mismos permisos que la acción individual.

### 1.3 Acciones en lote propuestas (por prioridad)

> **Hecho el 2026-12-19** en las siete tablas de abajo (`shared/lib/batch.ts`, `use-batch-selection.ts`, `swiss-batch-action-bar.tsx`). Cómo quedó:
> - Sin endpoints nuevos: se usa la acción individual, 4 a la vez, con sus mismos permisos y auditoría. Lo que falla queda seleccionado para reintentar.
> - La selección se conserva al cambiar de página o filtro; la barra dice cuántos están fuera de la vista.
> - Con «Deshacer»: folder y sanciones cumplidas. Con confirmación: credenciales, cerrar sesiones, carnets nuevos, aprobar RUDE y justificaciones.
> - Usuarios: no se desactiva en lote a quien tiene cursos a cargo. Imprimir credenciales genera contraseñas nuevas.
> - Actualizaciones RUDE: solo se aprueba lo que se abrió con «Auditar»; si el tutor lo reenvió después, se salta.
> - Aviso a tutores: lista con un botón de WhatsApp por persona, además del push.
> - Topes por PDF: 60 boletines, 90 carnets (9 por hoja, doble cara), 40 credenciales, 100 citaciones (2 por hoja).

| Prioridad | Tabla | Acciones | Notas |
|---|---|---|---|
| 1 | Población escolar | Exportar RUDE (hecho) · Boletines en un PDF · Carnets QR para imprimir · Marcar folder físico entregado · Aviso push a tutores | Lo que Secretaría hace por curso. WhatsApp sigue siendo manual (uno por uno). |
| 2 | Usuarios | Desactivar / reactivar (con deshacer) · Cerrar sesiones · Imprimir credenciales | Útil a fin de gestión. |
| 3 | Actualizaciones RUDE | Marcar folder físico recibido · Aprobar solicitudes ya revisadas | |
| 4 | Justificaciones | Aprobar / rechazar varias | Casos colectivos (paseo, enfermedad general). |
| 5 | Kárdex / Citaciones | Marcar sanciones cumplidas · Imprimir citaciones del día | |
| 6 | Sesiones (admin) | Cerrar varias sesiones | Seguridad. |
| — | Bandeja de inscripciones | Solo «marcar folder recibido» | **Aprobar en lote no**: cada inscripción requiere revisar documentos. |
| — | Cursos, materias, espacios, periodos, roles | No | Catálogos chicos (12–20 filas); no compensa. |
| — | Planillas, sábanas, Pre-SIE, asistencia, auditoría | No | Son grillas o consultas. |

---

## 2. Deshacer optimista (Optimistic UI with Undo)

### 2.1 Situación actual

Helper `shared/lib/optimistic.ts` (`patchRowOptimistically` + `toastWithUndo`). Se usa solo en:

- Materias: activar / desactivar.
- Usuarios: desactivar / reactivar.

Funcionamiento: la fila cambia al instante; la acción **se guarda de inmediato**; el aviso ofrece «Deshacer» 6 s y, si se pulsa, se ejecuta la **acción inversa**. Si el servidor falla, la fila vuelve sola a su estado.

### 2.2 Regla (decisión)

| Tipo de acción | Patrón |
|---|---|
| Reversible y **sin efectos externos** (no notifica, no genera documentos/códigos, no borra físicamente) | **Deshacer, sin confirmación previa** |
| Irreversible, borra datos, o **notifica / genera algo** (push, WhatsApp, PDF, código RUDE) | **Confirmación previa, sin deshacer** |

Hoy el panel mezcla ambos (ej.: el folder físico es reversible pero pide confirmación con un drawer).

### 2.3 Candidatas a deshacer

| Acción | Hoy | Requisito |
|---|---|---|
| Folder físico entregado (Población escolar y Actualizaciones RUDE) | Drawer de confirmación | **Requiere API**: ruta para desmarcar. Mejor candidata. |
| Salida autónoma del estudiante | Interruptor directo | Ninguno |
| Sanción vigente / cumplida (Regencia) | Directo | Ninguno |
| Continuidad en cierre de gestión (sigue / se va) | Directo | Ninguno |
| Activar / desactivar curso y espacio físico | Curso: borrado físico | **Requiere API**: desactivar en vez de borrar |
| Quitar vínculo tutor–estudiante | Confirmación | Recrear el vínculo al deshacer |
| Quitar franja de horario / asignación docente / feriado | Directo o confirmación | Recrear con los mismos datos (nuevo ID) |
| Asistencia manual (P / F / atraso) | Directo | Con cuidado: si avisa al tutor de la falta, demorar el aviso unos segundos o no ofrecer deshacer |

### 2.4 Se quedan con confirmación (sin deshacer)

Anular pase de salida (notifica) · revocar sesión o QR · aprobar / rechazar inscripción (genera RUDE y PDF) · aprobar / rechazar actualización RUDE (aplica cambios y avisa) · enviar avisos y difusiones · eliminar gestión o rol · borrar actividad con notas · cerrar gestión.

---

## 3. Atajos de teclado

### 3.1 Situación actual (tras `feature/fix-web-admin-hotkeys`)

- `SwissKbd` con `tone="default" | "inverse"`: se ve bien en tema claro y oscuro.
- `useHotkey` (`shared/hooks/use-hotkey.ts`): no se dispara al escribir en un campo ni con un drawer/diálogo abierto.
- Funcionan: **N** (nuevo, en encabezados y en Población escolar / Inscripciones), **?** (guía de importación), **Ctrl+S** (guardar planilla), **ESC** (limpiar selección), **← →** (paginación), **Ctrl+K** (buscador).
- En Windows se muestra «Ctrl K»; en Mac «⌘K».

Pendientes detectados:

- Población escolar e Inscripciones usan un `Link` propio con la tecla pintada a mano, no `PageHeaderButton`.
- **Ctrl+K está escuchado dos veces**: el buscador global (topbar) y los buscadores de página (`SwissSearchInput`, barra de Actualizaciones RUDE). Hay que decidir uno.

### 3.2 Decisión: mostrar u ocultar las teclas es preferencia de cada persona

- A unas personas les ayuda ver las teclas y a otras les estorba. Es una **preferencia personal**, no institucional.
- **Dónde va:** en el panel de **Preferencias** del usuario (el menú de tema de la barra superior, junto a «Sonidos de avisos»), porque `Configuración` (`/settings`) es institucional y solo la ve Dirección.
  - Opcional: en `Configuración → Operación`, un **valor por defecto institucional** que cada persona puede cambiar.
- **Dos interruptores separados:**
  1. **Mostrar teclas en los botones**: oculta o muestra las insignias (`SwissKbd`). Por defecto: activado en escritorio.
  2. **Activar atajos de teclado**: apaga o enciende los atajos. Por defecto: activado.
  Ocultar las insignias **no** desactiva los atajos (quien ya los conoce sigue usándolos).
- Se guarda por usuario en el navegador (como el tema y los sonidos). Si más adelante se quiere que siga a la persona entre equipos, se agrega a su perfil en la API.
- En celular las insignias no se muestran nunca (ya ocurre: `hidden sm:inline-flex`).
- Debe existir una ayuda «Atajos de teclado» (tecla **?** global, o un enlace en Preferencias) que liste todos.

### 3.3 Estándar de atajos (una sola tabla para todo el panel)

| Tecla | Significado único | Dónde |
|---|---|---|
| **N** | Nuevo / Registrar (acción principal de crear de la página) | Todos los encabezados con botón de crear |
| **I** | Importar (Excel) | Páginas con importación |
| **E** | Exportar (PDF / Excel de la vista) | Páginas con exportación |
| **F** | Enfocar el buscador de la página | Tablas con buscador |
| **?** | Ayuda / atajos de la página | Global |
| **Ctrl+K** (⌘K) | Buscador global del sistema | Global (solo la topbar) |
| **Ctrl+S** (⌘S) | Guardar | Planillas y formularios largos |
| **ESC** | Cerrar drawer / limpiar selección | Global |
| **← →** | Página anterior / siguiente | Tablas paginadas |

Reglas:

1. **Una tecla = un significado** en todo el panel.
2. Los atajos se declaran en un **registro central** (`shared/config/hotkeys.ts`) y los botones los toman de ahí con `PageHeaderButton hotkey=...`; nada de teclas pintadas a mano.
3. Sin modificador solo letras simples; con Ctrl/⌘ solo los estándar del sistema operativo (K, S).
4. Nunca un atajo que salga de un formulario a medio llenar (por eso se quitó «ESC» en «Volver a bandeja»).
5. Todo botón con atajo muestra la tecla (si la preferencia lo permite) y su tooltip la menciona.

---

## 4. Encabezado y pie del sidebar

> **Hecho el 2026-12-20: propuesta A.** Componentes `shared/ui/school-crest.tsx` (el mismo `logo.svg`, pintado con el color del texto) y `shared/ui/layout/sidebar-footer.tsx`. Se usa el escudo completo también en chico; la variante simplificada no se hizo. Lo que sigue describe el problema original.

### 4.1 Situación actual (`shared/ui/layout/sidebar.tsx`)

- **Encabezado:** solo texto «PANEL OPERATIVO / U.E.C.G.» (o «Sistema Raíz» para SUPER_ADMIN). Colapsado muestra una «U» con un cuadrito: no se reconoce.
- **Pie:** insignia «BO» **fija para todo rol que no sea admin** (no significa nada para el usuario) + «Nivel de acceso» con el código interno del rol (`DIRECTOR`, sin traducir).
- El nombre del usuario y «Cerrar sesión» ya están en el menú de usuario de la barra superior; el pie no debe repetirlos.

### 4.2 Uso del escudo (`web-admin/src/assets/logo.svg`)

- Ya se usa en login, pantalla de carga, asistente inicial y configuración: llevarlo al sidebar unifica la identidad.
- Hoy viene con relleno negro fijo (`fill="#000000"`). Para el sidebar azul se necesita una versión con `fill="currentColor"`, incrustada como componente React (pesa 14 KB; no duplicarla), que funcione en tema claro y oscuro sin filtros CSS.
- A 32 px (sidebar colapsado) el rostro pierde detalle. Se propone una **variante simplificada** (p. ej. solo la antorcha) para tamaños chicos. **Decisión de identidad institucional:** validar con Dirección.

### 4.3 Propuestas

| | Encabezado | Pie | Colapsado |
|---|---|---|---|
| **A (recomendada)** | Escudo 40 px + «U.E.C.G.» y «Che Guevara» en fila | **Gestión activa y trimestre** (p. ej. «2026 · 3er trimestre») + rol traducido como etiqueta (Director, Secretaría, Docente) | Solo el escudo |
| **B** | Escudo centrado 56–64 px, «U.E.C.G.» y «Panel operativo» debajo | Estado de conexión + gestión + versión del sistema (sobrio) | Solo el escudo |

Motivo de A: la gestión y el trimestre activos importan a diario (sobre todo en el cierre de gestión) y hoy no siempre están a la vista.

Reglas comunes:

- Quitar la insignia «BO» y mostrar el rol con su nombre en español.
- SUPER_ADMIN conserva su distintivo «Sistema Raíz» y el selector de ámbito.
- El pie no repite nombre ni cierre de sesión (ya están en la barra superior).
- Verificar en ambos temas y con el sidebar expandido y colapsado.

## 5. Regencia y Disciplina: controles estándar y reglas de citación

> **Hecho el 2026-12-19** (paso 22). Controles estándar, «Citar al tutor» solo en faltas vigentes (web y API: `assertRecordCanBeCited`) y, al anular una falta con citas abiertas, se pregunta si también se cancelan.

### 5.1 Buscador y filtros fuera del estándar

`features/discipline/components/discipline-page.tsx` arma sus controles a mano, a diferencia de Población escolar, Inscripciones, Cursos, Espacios, Materias, Roles, Sesiones y Auditoría:

| Elemento | Hoy | Decisión |
|---|---|---|
| Buscador | `<input>` con la lupa superpuesta al texto (se ve «Ǫscar»), sin Ctrl K | `SwissSearchInput` |
| Filtro de falta (kárdex) y de estado (citaciones) | `<select>` nativo con embudo suelto, tipografía mono y formato de título | `SwissSelect` |
| Columna «Cumplimiento» | `<select>` nativo dentro de la fila (la lista la dibuja el sistema operativo) | Selector compacto estandarizado o menú de acción del panel |

Regla general: **ninguna pantalla del panel usa `<input>` ni `<select>` nativos para buscar o filtrar**; se usan `SwissSearchInput` y `SwissSelect`.

### 5.2 «Citar al tutor» según el estado de la falta

Hoy el botón aparece en toda fila y la API (`discipline.service.ts`, creación de citación) no valida el estado de la falta ni que pertenezca al mismo estudiante.

| Estado de la falta | ¿Citar desde la fila? | Motivo |
|---|---|---|
| Vigente | **Sí** | Caso normal |
| Cumplida | **No** | La sanción terminó. Un seguimiento se cita desde el botón general de citación, sin ligarla a la falta |
| Anulada | **No** | La falta quedó sin efecto; la citación llega como push al tutor y no se puede retirar |

Decisiones:

1. **Web:** «Citar al tutor» solo en faltas **vigentes**; en las demás se oculta o se deshabilita con su motivo.
2. **API:** rechazar una citación ligada a una falta cumplida o anulada, o a una falta de otro estudiante (protege también a la app móvil).
3. **Cambio de estado** (vigente / cumplida / anulada): es reversible y no notifica → **con «Deshacer», sin confirmación** (regla de la sección 2.2).
4. **Al anular una falta con citaciones pendientes:** preguntar si también se cancelan.

## 6. Tipografía única (Jost)

### 6.1 Situación actual (revisada el 16-dic-2026)

- La única fuente del proyecto es **Jost** (`--font-sans` en `web-admin/src/index.css`, paquete `@fontsource-variable/jost`; ver `DESIGN_TOKENS.md`).
- Aun así hay **123 usos de `font-mono` en 53 archivos**. Como el tema no define una fuente mono, el navegador usa la del sistema (Consolas en Windows).
- Medición de la fuente que se ve realmente en pantalla:

| Pantalla | Textos fuera de Jost | Ejemplos |
|---|---|---|
| Regencia | 38 | Buscador, filtro de faltas, fechas, curso + RUDE, etiqueta de falta, selector de cumplimiento |
| Auditoría | 43 | Fechas y horas, rutas de la API, código de respuesta, IP |
| Panel principal | 3 | «28 por resolver», «Reglamento 070», «Gestión activa» |
| Asistencia | 0 | — |

Archivos con más usos: `root-metrics-widget` (14), `setup-wizard-page` (12), `discipline-page` (11, incluye toda la tabla, el buscador y los filtros), `gatekeeper-terminal` (5); `AnnualReportDrawer`, `security-logs-table`, `audit-table`, `departures-history` (4 c/u).

Tipos de uso:

1. **Datos técnicos** (RUDE, CI, IP, rutas, fechas y horas): el más común, para alinear cifras.
2. **Teclas de atajo** (`SwissKbd`, tooltip, drawer).
3. **Pantallas enteras** (Regencia).
4. **Etiquetas decorativas** (pantalla de carga, contadores del panel principal).
5. **Detalle técnico** del `<pre>` en la pantalla de error.

### 6.2 Decisiones

1. **Todo el panel usa Jost.** No se usa `font-mono` en las pantallas.
2. **Cifras que deben alinearse** (fechas, horas, códigos, montos): `tabular-nums` sin cambiar de fuente. **Pendiente:** confirmar que Jost tenga cifras tabulares; si no las tiene, aceptar la alineación proporcional.
3. **Teclas de atajo** en Jost, para que coincidan con los botones.
4. **Regencia:** el mono desaparece al migrar a `SwissSearchInput` y `SwissSelect` (sección 5.1).
5. **Excepción aceptada:** el bloque `<pre>` con el detalle técnico de la pantalla de error, dirigido a soporte.
6. **Evitar regresiones:** redefinir `--font-mono` en `@theme` para que apunte a Jost, o una regla de lint que rechace `font-mono`.

### 6.3 Documentos PDF (decisión aparte)

- RUDE, boletín, carnet y credenciales usan Helvetica y Courier, que `@react-pdf/renderer` trae incluidas.
- Usar Jost requiere registrar el archivo de la fuente y revisar cada documento: Jost es más ancha y algunos textos podrían no caber.
- **Recomendación:** dejar el **RUDE** en Helvetica (imita un formulario oficial) y evaluar Jost para carnet, boletín y credenciales.

## 7. Selector de período del PDF de asistencia

> **Hecho el 2026-12-20** según §7.2. Los controles compartidos son `WeekNav` y `MonthGrid` (`shared/ui/period-pickers.tsx`) y las fechas, `shared/lib/periods.ts`. La línea de resumen dice «días de lunes a viernes» y no «días hábiles», porque no descuenta los feriados.

Componente: `web-admin/src/features/attendance/components/attendance-export-dialog.tsx`. Lógica del período: `api/src/reports/attendance-sheet.service.ts`.

### 7.1 Situación actual

La API toma una **fecha de referencia** y calcula el período:

| Modo | Qué se pide | Qué se exporta |
|---|---|---|
| Un día | Una fecha | Ese día |
| Semana | «Cualquier día de la semana» | Lunes a viernes de la semana que contiene ese día |
| Mes | «Cualquier día del mes» | El mes completo de ese día |
| Rango | Desde / hasta | Esas fechas (máximo 42 días) |

El PDF sale bien, pero la pantalla confunde:

- En Semana y Mes se elige **un día**, cuando lo que se quiere elegir es una semana o un mes.
- La pantalla **no muestra qué período se exportará**.
- Las fechas **no tienen tope**: se pueden pedir días futuros o fuera de la gestión y el PDF sale vacío (solo «Hasta» tiene mínimo = «Desde»).
- No existe en el sistema un selector de mes ni de semana; todo usa `DateField`.

### 7.2 Decisiones

| Modo | Control |
|---|---|
| Un día | Se mantiene `DateField`, con tope en hoy y en el inicio de la gestión activa |
| Semana | **Navegador de semanas**: `◀ Semana del 14 al 18 de dic. 2026 ▶`. Abre en la semana actual; las flechas cambian de semana sin calendario |
| Mes | **Cuadrícula de meses de la gestión** (feb … dic). Se elige un mes completo; meses futuros deshabilitados; abre en el mes actual |
| Rango | Se mantiene, con tope en hoy |

En todos los modos, bajo el selector, una **línea de resumen** antes de exportar:
«Se exportará: lunes 14 al viernes 18 de diciembre de 2026 · 5 días hábiles».

**Sin cambios en la API:** se sigue enviando la fecha de referencia (para Semana, el lunes; para Mes, el día 1).

El navegador de semanas y la cuadrícula de meses se crean como componentes compartidos (`shared/ui`) para reutilizarlos en otros reportes por período.

## 8. Rediseño de Actualizaciones RUDE (`/data-updates`)

> **Hecho el 2026-12-19** (paso 22). Pestañas En revisión · Aprobadas · Falta folder físico y la campaña en el botón «Pedir actualización» (`request-update-drawer.tsx`). API nueva de solo lectura: `GET /data-updates/approved`. Los componentes de campaña, indicadores y barra propia se eliminaron.

Componentes: `web-admin/src/features/data-updates/components/` (`data-updates-page`, `broadcast-command-center`, `data-updates-kpis`, `data-updates-toolbar`, `data-updates-table`).

### 8.1 Diagnóstico (comparada con Población escolar)

1. **Lo ocasional tapa lo diario:** el bloque «Motor de difusión omnicanal» (campaña para pedir a los tutores que actualicen la ficha, se usa pocas veces al año) ocupa media pantalla arriba; la bandeja de solicitudes, que es el trabajo diario, queda abajo.
2. **Vocabulario técnico** que no usa el resto del sistema: «Motor de difusión omnicanal», «Alerta institucional (nuclear)», «Ejecutar difusión masiva», «Expedientes fusionados». La tarjeta «Requieren físico» tiene de subtítulo «Límite de actualizaciones», que no le corresponde.
3. **Componentes propios:** buscador con `<input>` y tecla «Ctrl+K» dibujados a mano (no `SwissSearchInput`); botón «Refrescar» que no existe en otras secciones (los datos se actualizan solos); `PageHeader` sin acciones.
4. **Tarjetas de cifras propias** (borde de color a la izquierda, cifras grandes), solo aquí y en el resumen de asistencia; son decorativas: no filtran la tabla.
5. **Bloque rojo con degradado** en «Alerta institucional», único en el panel.

### 8.2 Decisiones

| Hoy | Nuevo diseño |
|---|---|
| Bloque de difusión arriba | Botón **«Pedir actualización»** en el encabezado, que abre un drawer con dos opciones: por curso, o a toda la institución (con confirmación fuerte) |
| 3 tarjetas decorativas | **Pestañas con contador** (`Tabs` con insignia, como Regencia): En revisión · Aprobadas · Falta folder físico; filtran la tabla |
| Buscador propio + «Refrescar» | `SwissSearchInput` + `SwissSelect` por curso, como Población escolar; sin «Refrescar» |
| Textos técnicos | Lenguaje de Secretaría: «Pedir actualización a un curso», «Pedir a todos los tutores», «Aprobadas hoy», «Falta el folder físico» |
| Tabla de 4 columnas | Tabla estándar con estado, curso y acciones por fila, y acciones en lote (sección 1.3: marcar folder físico, aprobar las revisadas) |

Se mantienen sin cambios: las reglas de la campaña (control contra envíos repetidos) y la API.

Resultado esperado: la página empieza como Población escolar o Inscripciones (encabezado con acción, filtros, tabla).

## 9. Botones del encabezado de página (`PageHeader`)

### 9.1 Problema (reproducido a 1366 px con el sidebar expandido)

En `web-admin/src/shared/ui/page-header.tsx` el título y el bloque de acciones comparten la fila. En Población escolar:

- Título y descripción: 579 px. Bloque de acciones: le quedan **422 px**.
- Los dos botones necesitan **466 px** en una fila (203 + 251 + 12 de separación), así que bajan a una segunda fila (`sm:flex-wrap`).
- Al bajar quedan **alineados a la izquierda** de su bloque (se ven corridos al centro) y cada uno con su propio ancho (los bordes derechos no coinciden).
- Con el sidebar colapsado hay unos 200 px más, los botones caben en una fila y se ven bien.

Pantallas afectadas o en riesgo: Población escolar, Cursos y paralelos (también tiene dos botones) y cualquier página con título o descripción largos. Además, Población escolar usa enlaces hechos a mano en lugar de `PageHeaderButton` (ver sección 3.1).

### 9.2 Decisiones (en `PageHeader`, aplican a todas las páginas)

1. El bloque de acciones **no se encoge** (`shrink-0`); lo que se ajusta es el título y la descripción (`min-w-0`, la descripción pasa a dos líneas).
2. Si aun así no caben (pantallas más angostas), los botones bajan **alineados a la derecha** y **del mismo ancho**, uno sobre otro.
3. Población escolar (y toda página) usa `PageHeaderButton`; nada de botones de encabezado hechos a mano.
4. Verificación: sidebar expandido y colapsado, a 1366 y 1280 px, en Población escolar, Cursos y una página con un solo botón.

## 10. Rediseño de Carga horaria (`/teacher-assignments`)

> **Hecho el 2026-12-19** (paso 22). Lista por nivel con avance, curso y nivel en la URL, formulario simple y períodos por semana contados del horario (`lib/workload.ts`). El avance solo aparece para roles que ven todos los cursos.

Componentes: `web-admin/src/features/teacher-assignments/components/` (`classroom-selector`, `assignment-panel`, `assignments-table`).

### 10.1 Diagnóstico (comparada con el resto del panel)

**Lista de cursos (izquierda)**

1. El cuadro de color muestra **solo el paralelo** («A»): con un paralelo por curso, todos dicen «A» y no ayuda a distinguir.
2. El título dice solo el grado («SEGUNDO»); el nivel va en gris abajo y el paralelo en el cuadro. Primaria y Secundaria aparecen **mezcladas** sin agrupación.
3. Se repite el nombre del aula física («Aula Segundo A - Secundaria») en azul, que ocupa dos líneas y no aporta al asignar materias.
4. **No hay buscador ni filtro por nivel**; con 12 cursos o más hay que hacer scroll.
5. **Scroll dentro de la página** (lista limitada a `65vh`): dos barras de desplazamiento a la vez.

**Panel del curso (derecha)**

6. Bloque azul oscuro con una **línea diagonal decorativa**, único en el panel; un «·» suelto entre «Tutor asignado» y «Aula».
7. El formulario «Nueva asignación» usa selectores propios con marcador «-- SELECCIONAR --» (en otras pantallas no hay guiones) y el texto se corta («-- SELECCIONAR MATERI…»).
8. **La tabla no muestra la carga horaria**: solo Materia, Docente y Acciones. El nombre de la sección promete horas y no las muestra (se pueden calcular de las franjas del horario, `ScheduleSlot`, sin cambiar la base de datos).
9. Los íconos de acción (suplencias, reasignar, eliminar) no tienen etiqueta visible; solo tooltip.

**Lo que sí está alineado:** `PageHeader`, `SwissTableContainer`, `SwissEmptyState`, `IconButton` y los drawers (`DrawerShell`).

### 10.2 Decisiones

| Hoy | Nuevo diseño |
|---|---|
| Lista sin búsqueda, niveles mezclados | `SwissSearchInput` + filtro por nivel, y lista **agrupada por nivel** (Primaria / Secundaria) |
| Cuadro con solo «A» | Etiqueta corta con grado y paralelo (p. ej. «2A»), con color por nivel |
| Grado / nivel / aula en tres líneas | Una línea: «Segundo "A"» + turno; el aula física solo en el panel del curso |
| Indicador de avance ausente | En cada curso, **materias con docente / total** (p. ej. «8/8», «5/8» en ámbar) |
| Lista con scroll propio | Lista a la altura de la ventana, fija al hacer scroll (`sticky`); una sola barra de scroll |
| Bloque azul con línea diagonal | Encabezado del curso con el estilo de los demás paneles (sin decoración), con tutor, aula y turno |
| «Nueva asignación» en línea con «-- SELECCIONAR --» | `SwissSelect` con marcador normal («Materia», «Docente»); materias ya asignadas no aparecen en la lista |
| Tabla Materia / Docente / Acciones | Agregar **períodos por semana** (de `ScheduleSlot`) y un total del curso; acciones en el menú de fila estándar (`ActionMenu`) |

Se mantienen sin cambios: reglas de asignación, clonación de malla, suplencias y la API (el total de períodos se calcula con datos que ya existen).

## 11. Migración al sistema de diseño (inventario del 16-dic-2026)

> **Hecho el 2026-12-19** (pasos anteriores y 22). Las tablas de §11.4 usan `SwissTableContainer` (opciones nuevas: `compact` para tablas cortas y `flush` dentro de una tarjeta); se eliminaron las cinco copias de `CustomSelect`. Las grillas de notas y horarios mantienen su estructura.

Caso que lo originó: **Sábana por curso** (`academic-closure/components/annual-sheet-page.tsx`) usa `<select>` nativos para «Gestión» y «Curso»; la lista desplegable la dibuja el navegador (fondo blanco, selección azul de Windows) y no se parece al resto del panel.

### 11.1 Componentes del sistema (`web-admin/src/shared/ui`)

`PageHeader` / `PageHeaderButton`, `SwissSearchInput`, `SwissSelect`, `SwissInput`, `DateField`, `SwissTableContainer`, `SwissPagination`, `SwissEmptyState`, `SwissBatchActionBar`, `SwissKbd`, `SwissCopyButton`, `Button`, `IconButton`, `ActionMenu`, `Tabs`, `Badge`, `Tooltip`, `Dialog`, `ConfirmDialog`, `DrawerShell` / `DrawerActions`, `Spinner`, `Skeleton`.

**Hueco detectado:** `SwissSelect` de `shared/ui` es un **filtro** (marcador «Todos…», estado activo); **no existe un desplegable para formularios**. Por eso hay copias propias:

- `features/institutions/components/swiss-select.tsx` (usado en configuración, asistencia y asistente inicial).
- `features/subjects/components/swiss-select.tsx` (formulario de materias).

### 11.2 Desplegables nativos `<select>` (24 archivos)

| Área | Archivos |
|---|---|
| Cierre y promoción | `annual-sheet-page` (2: gestión y curso), `closure-rollover-steps`, `closure-wizard`, `december-exams-step` |
| Gestiones escolares | `academic-year-drawer`, `calendar-seasons-drawer` |
| Regencia | `discipline-page` (7) |
| Notas | `grade-extension-request-drawer`, `grade-extensions-drawer` (2) |
| Estudiantes | `GuardianLinksDrawer` (2), `WithdrawStudentDrawer` |
| Formulario público RUDE (tutores, en celular) | `StepAcademic` (2), `StepAddressSocio` (7), `StepGuardians` (4), `StepIdentity` (7) |
| Usuarios y roles | `user-form`, `staff-handover`, `role-drawer`, `profile-form` |
| Otros | `institution-form`, `subject-form`, `create-substitution-drawer`, `timetable-variant-select`, `website/list-editor` |

(`shared/ui/date-field.tsx` usa `<select>` internamente: es parte del sistema, no se migra.)

### 11.3 Buscadores hechos a mano (no `SwissSearchInput`)

`annual-sheet-page`, `closure-rollover-steps`, `gatekeeper-terminal`, `hallway-inspector`, `teacher-roll-call`, `data-updates-toolbar`, `discipline-page`, `student-picker`, `GuardianLinksDrawer`. (`command-palette` es el buscador global: tiene diseño propio a propósito.)

### 11.4 Otros controles fuera del sistema

- **Fechas y horas nativas** (`type="date"` / `"time"`, no `DateField`): `closure-wizard`, `calendar-seasons-drawer`, `class-period-form`, `discipline-page`, `grade-extension-request-drawer`, `grade-extensions-drawer`.
- **Áreas de texto `<textarea>`** sin componente común (13 archivos): no hay `SwissTextarea`; cada una copia la clase `uecg-field`.
- **Teclas `<kbd>` a mano** (no `SwissKbd`): `data-updates-toolbar`, `drawer-shell`, `tooltip`, `command-palette`.
- **Tablas sin `SwissTableContainer`** (15): `class-periods-table`, `security-logs-table`, `departures-history`, `attendance-monitor`, `today-overview`, `closure-rollover-steps`, `AnnualReportDrawer`, `TeachingSummaryPanel`, `root-metrics-widget`, `teacher-year-view`. Las grillas de notas y horarios (`grades-page`, `pre-sie-matrix-tab`, `continuous-assessment-tab`, `record-continuous-scores-modal`, `grid-table`) son matrices editables: se revisan, pero pueden mantener su estructura con el borde y encabezado del sistema.
- **Botones `<button>` con estilos propios:** 141 en 78 archivos. Muchos son legítimos (ítems de lista, celdas, pestañas internas); revisar los que son acciones (primaria, secundaria, peligro) y pasarlos a `Button` / `IconButton`.

### 11.5 Decisiones

1. **Nuevo componente `SwissFormSelect`** en `shared/ui` para formularios (etiqueta, marcador, error, deshabilitado, búsqueda si hay más de ~10 opciones). Reemplaza las copias de `institutions` y `subjects`, que se eliminan.
2. **Filtros de página** (Sábana por curso, Regencia, etc.): `SwissSelect` de `shared/ui`.
3. **Sin `<select>` nativo en el panel.** Excepción: el **formulario público RUDE** para tutores, que se usa en celular, donde el selector nativo del teléfono es más cómodo y accesible; ahí se mantiene nativo pero con la clase `uecg-field` y la tipografía Jost.
4. **Buscadores:** todos con `SwissSearchInput` (salvo el buscador global).
5. **Fechas:** todas con `DateField`; agregar variante de hora si falta.
6. **Nuevo `SwissTextarea`** con el mismo estilo, contador de caracteres opcional y estado de error.
7. **Teclas:** siempre `SwissKbd` (también dentro de `drawer-shell` y `tooltip`).
8. **Tablas:** siempre dentro de `SwissTableContainer`.
9. **Regla para evitar regresiones:** lint que rechace `<select>`, `<textarea>`, `<kbd>` y `type="date"` fuera de `shared/ui` (con lista de excepciones: formulario público RUDE).

### 11.6 Orden de migración sugerido

1. Crear `SwissFormSelect` y `SwissTextarea`; unificar las copias de `SwissSelect`.
2. Pantallas que se ven en la demo: Sábana por curso, Regencia, Cierre y promoción.
3. Drawers de estudiantes, usuarios, roles, notas y gestiones.
4. Buscadores, fechas, teclas y tablas restantes.
5. Activar la regla de lint.

## 12. Configuración → pestaña «Bóveda RUDE & Asistencia»

> **Hecho el 2026-12-19** (paso 22). `shared/ui/swiss-switch.tsx` guarda al tocar y ofrece «Deshacer»; cada interruptor envía solo su campo, así que no borra lo escrito en el resto del formulario. El reloj biométrico está oculto y su valor guardado no se toca. La pestaña se llama «Fichas RUDE y asistencia».

Componentes: `web-admin/src/features/institutions/components/campaign-settings-panel.tsx` y `attendance-settings-panel.tsx` (montados en `settings-page.tsx`).

### 12.1 Diagnóstico

**Panel de campaña RUDE («Motor de actualización RUDE»)**

1. **Interruptor gigante hecho a mano** (`<button>` de 256 × 80 px, verde intenso «EN LÍNEA (ACTIVO)» / «SISTEMA APAGADO»). Parece aplicarse al instante, pero **solo cambia el formulario**: no se guarda hasta pulsar «Guardar políticas de campaña». Riesgo real de creer que se apagó la campaña sin guardar.
2. **Número con `<input type="number">` propio** («2 envíos máximos»), no `SwissInput`.
3. **Canales (App móvil / WhatsApp) como tarjetas-botón propias**, con verde de WhatsApp fuera de la paleta.
4. Encabezado de panel azul oscuro propio, distinto de los paneles de las otras pestañas.

**Panel de asistencia («Motor de asistencia y hardware»)**

5. **Tres tarjetas de modo** hechas a mano (Toma manual / Estación de escáner / Reloj biométrico), con barra verde a la izquierda y etiqueta «Activo por defecto». La de toma manual no se puede tocar y no lo dice.
6. **«Reloj biométrico (ZKTeco)» se puede activar, pero no hace nada:** la bandera `enableBiometricAttendance` solo se guarda; la API no tiene integración con hardware. Es una opción que promete algo que no existe (riesgo en la defensa).
7. **Tolerancias con `<input type="number">` propios**, con números en ámbar y rojo (colores puestos a mano).
8. **Desplegable de la copia local** `institutions/components/swiss-select.tsx` (no el de `shared/ui`) con marcador «-- CONFIGURACIÓN --».
9. Vocabulario técnico: «Motor de…», «Bóveda», «Nivel de intrusión (push)», «Extremo (cada clase)».

**Lo que sí está alineado:** `Button` (guardar) y `Spinner`.

### 12.2 Decisiones

| Hoy | Nuevo diseño |
|---|---|
| Interruptor gigante que no guarda | **`SwissSwitch`** (nuevo, en `shared/ui`) con etiqueta y estado; el cambio **se guarda al tocarlo** con «Deshacer» (sección 2.2) **o** el panel muestra «Cambios sin guardar» y bloquea salir sin guardar. Recomendado: guardar al tocar, porque es una sola opción |
| `<input type="number">` propios | `SwissInput type="number"` con sufijo de unidad («envíos», «min») y colores del sistema |
| Tarjetas-botón de canales | Lista de **casillas** con el componente del sistema (App móvil / WhatsApp manual), con su descripción debajo |
| Tarjetas de modo de asistencia | Lista de `SwissSwitch` con descripción. «Toma manual» se muestra como **siempre activa** (sin interruptor) |
| Reloj biométrico | **Se oculta** hasta que exista la integración (o se muestra deshabilitado con «Próximamente»). No se ofrece una opción que no funciona |
| Copia local de `SwissSelect` | `SwissFormSelect` de la sección 11.5, con marcador normal |
| Encabezados de panel propios | El mismo encabezado de sección que las otras pestañas de Configuración |
| Vocabulario técnico | «Actualización de fichas RUDE por los tutores», «Asistencia», «Avisos al celular de los tutores»: «Solo alertas importantes» / «Ingreso y salida» / «En cada clase» |

Se mantienen sin cambios: las reglas (límite anual, canales, tolerancias, nivel de avisos) y la API.

## 13. Dashboards, textos del sistema y pantalla de inicio de sesión

### 13.1 Separación excesiva en los dashboards (todos los roles)

Estructura actual (`features/dashboard/components/dashboard-page.tsx` y widgets):

- Contenedor de página `gap-8` (32 px) → contenedor de widgets `gap-10` (40 px) → cada widget `gap-6`/`gap-8` y su título con `mt-4` (16 px).
- **Dos encabezados seguidos, cada uno con su línea divisoria:** «HOLA, JULIETA / fecha» y, debajo, «RESUMEN GLOBAL / ESTADO DEL COLEGIO». Entre ambos hay **unos 65 px de aire (16 + 32 + 16) y dos líneas**, y el primer dato aparece casi a mitad de pantalla en un portátil.
- El patrón se repite en Director, Secretaría, Regencia, Docente y administrador del sistema (`director-metrics-widget`, `administrative-metrics-widget`, `global-metrics-widget`, `root-metrics-widget`).

Decisiones:

1. **Un solo encabezado** por dashboard: «Hola, Julieta» con la fecha; el título del bloque («Estado del colegio») pasa a ser un subtítulo chico sin línea propia, o se elimina cuando solo hay un bloque.
2. **Escala de espaciado única:** 24 px entre bloques (`gap-6`), 16 px dentro de cada tarjeta, sin `mt-*` sueltos en los títulos.
3. Sin línea divisoria bajo el saludo cuando lo siguiente ya es una tarjeta con borde.
4. Meta: en 1366 × 768 las primeras cifras se ven sin hacer scroll.

### 13.2 Widget «Seguridad» (dashboard del administrador del sistema)

`root-security-panel.tsx` muestra dos cifras sin explicar:

- «0 · FALLIDOS 24 H» = **intentos de inicio de sesión fallidos en las últimas 24 horas**.
- «7 · 7 WEB · 0 MÓVIL» = **sesiones abiertas ahora**; el número grande no tiene etiqueta y el desglose está como subtítulo.

Decisión: etiquetas completas y una línea de ayuda:

| Hoy | Nuevo |
|---|---|
| 0 · Fallidos 24 h | **0 · Intentos fallidos** — «últimas 24 horas» (en rojo desde 10) |
| 7 · 7 web · 0 móvil | **7 · Sesiones abiertas** — «7 en el panel · 0 en la app» |

Cada cifra enlaza a su detalle (Auditoría filtrada por fallos / Sesiones).

### 13.3 Textos confusos o técnicos (todos los roles)

Regla: **el sistema habla como habla el colegio.** Nada de jerga técnica, metáforas («bóveda», «motor», «nuclear») ni nombres internos (`ROOT`, `SUPER_ADMIN`, `GUEST`). Se mantienen los términos oficiales del Ministerio (**SIE, RUDE, RUE, Ley 070**), porque el personal los usa.

| Dónde | Texto actual | Propuesta |
|---|---|---|
| Sidebar (`sidebar.tsx`) | «Sistema Raíz» / «Panel Operativo» | «Administración del sistema» / quitar (el escudo identifica, sección 4) |
| Sidebar | «Nivel de acceso: ROOT / ADMIN», insignia «BO» | Rol en español («Administrador del sistema», «Director») |
| Barra superior (`user-profile-dropdown.tsx`) | «Credencial activa» | Nombre del usuario + rol |
| Dashboard admin (`root-metrics-widget.tsx`) | «Centro de Mando Root», «Monitor en Vivo • Bolivia UTC-4» | «Estado del sistema», «Actualizado hace 1 min · hora de Bolivia» |
| Dashboard admin | «Estado Servidor», «Salud de Infraestructura y Servicios» | «Servidor», «Servicios conectados» |
| Dashboard Director | «Despacho Directivo: Notas y Plazos» | «Pendientes de Dirección» |
| Configuración | «Central de configuraciones modulares…», «Bóveda RUDE & Asistencia» | «Datos del colegio que salen en boletines y reportes», «Fichas RUDE y asistencia» |
| Configuración | «EN LÍNEA (ACTIVO)» / «SISTEMA APAGADO», «Extremo (cada clase)», «Nivel de intrusión» | Ver sección 12 |
| Actualizaciones RUDE | «Motor de difusión…», «Motor Multicanal», «Guía del Motor», «Expediente fusionado», «Bandeja limpia» | «Pedir actualización», «Vista previa del aviso», «Cómo funciona», «Datos actualizados en la ficha», «No hay solicitudes pendientes» |
| Auditoría | «Auditoría Global», «Sincronizando logs…» | «Auditoría», «Cargando registros…» |
| Permisos (`rbac-*`) | «Matriz de Permisos Global», «Compilando Matriz de Políticas…», «Catálogo inmutable de roles protegidos…», «Módulo técnico: X», «Matriz de seguridad de perfiles actualizada» | «Permisos por rol», «Guardando permisos…», «Roles del colegio y qué puede hacer cada uno», nombre del módulo en español, «Permisos guardados» |
| Horarios | «Matriz de Horarios» | «Horarios» |
| Notas | «Matriz Espejo Pre-SIE (Auditoría Ministerial)» | «Revisión antes del SIE» |
| Importación Excel | «Advertencias del Motor Excel», «Sincronización en Vivo» | «Revisar antes de importar», «Se guarda al confirmar» |
| Regencia | «Módulo de Regencia & Convivencia Escolar» | «Regencia y convivencia» |
| Carga | «Cargando módulo…» | «Cargando…» |
| Registro | «Ocurrió un error al registrar en ventanilla», «Revisa la consola (F12)» | «No se pudo registrar la inscripción», sin mencionar la consola |
| Formulario de usuario (`user-form.tsx`) | Opciones del rol con la **descripción completa** («PLANTILLA: SECRETARÍA ACADÉMICA Y KÁRDEX (INSCRIPCIONES, RUDE, …)») | Opción = nombre del rol («Secretaría»); la descripción va **debajo** del desplegable al elegirlo. Quitar «Plantilla:» de las descripciones (`api/src/auth/constants/role-defaults.constant.ts`) |
| Inicio de sesión | «Portal de acceso / Identificación», «Autorizar ingreso» | «Iniciar sesión» (título y botón) |

**Afirmaciones que hay que verificar o quitar** (riesgo en la defensa, porque prometen algo que el sistema no hace):

- `setup-layout.tsx`: «Cifrado de extremo a extremo…»: el sistema usa HTTPS y contraseñas con hash, no cifrado de extremo a extremo.
- `credential-template.tsx`: «@uecg.edu.bo (Google Workspace & SSO Integrado)»: no hay inicio de sesión con Google.
- Configuración: «Reloj biométrico (ZKTeco)», sin integración (sección 12).

### 13.4 Scroll en la pantalla de inicio de sesión

Causa (`features/auth/layouts/auth-layout.tsx` y `components/auth-visual-panel.tsx`):

- La página usa `min-h-screen` y luego suma rellenos grandes: columna del formulario `lg:p-16` (64 px arriba y abajo), tarjeta `md:p-10` (40 px), panel azul `lg:p-20` (80 px) más el título gigante «U.E.C.G.» y el carrusel.
- En un portátil de 1366 × 768, el navegador deja unos 600 px de alto: el contenido mide más y aparece el scroll.

Decisiones:

1. Alto exacto de la ventana (`h-dvh`) en escritorio, con scroll **solo** si la ventana es más baja que el contenido real.
2. Rellenos verticales proporcionales a la altura (p. ej. `lg:py-8`, tarjeta `p-8`) y título del panel azul más chico en pantallas bajas.
3. Verificar a 1366 × 768, 1280 × 720 y 1920 × 1080 sin scroll.
4. Botón **«Iniciar sesión»** (en lugar de «Autorizar ingreso»); título de la tarjeta «Iniciar sesión».

## 14. Orden de implementación propuesto

1. Preferencias de atajos (mostrar teclas / activar atajos) + registro central + ayuda «?».
2. Unificar Ctrl+K y migrar Población escolar / Inscripciones a `PageHeaderButton`.
3. ~~Acciones en lote de Población escolar (boletines, carnets) y de Usuarios~~ **Hecho** (§1.3).
4. Deshacer en salida autónoma, sanciones y continuidad (sin cambios de API).
5. Deshacer en folder físico y cursos/espacios (requiere API).
6. ~~Rediseño del encabezado y pie del sidebar.~~ **Hecho** (§4, propuesta A).
7. ~~Regencia: controles estándar, «Citar al tutor» solo en faltas vigentes (web + API), deshacer en el cambio de estado y cancelación de citaciones al anular.~~ **Hecho** (paso 22).
8. Tipografía: quitar `font-mono` del panel (`tabular-nums` donde haga falta), teclas en Jost y bloqueo contra regresiones; PDF por separado.
9. ~~PDF de asistencia: navegador de semanas, cuadrícula de meses de la gestión, topes de fecha y línea de resumen del período.~~ **Hecho** (§7).
10. ~~Actualizaciones RUDE: campaña como botón «Pedir actualización» con drawer, pestañas con contador, buscador y filtros estándar, textos de Secretaría y tabla estándar.~~ **Hecho** (paso 22).
11. `PageHeader`: acciones sin encogerse, alineadas a la derecha al bajar, y Población escolar con `PageHeaderButton`.
12. ~~Carga horaria: lista de cursos con buscador, agrupada por nivel y con avance, panel sin decoración, `SwissSelect` y períodos por semana en la tabla.~~ **Hecho** (paso 22).
13. ~~Migración al sistema de diseño (sección 11.6): `SwissFormSelect`, `SwissTextarea`, pantallas de la demo, drawers, resto y regla de lint.~~ **Hecho** (paso 22).
14. ~~Configuración → Bóveda RUDE & Asistencia: `SwissSwitch` que guarda al tocar, `SwissInput`/`SwissFormSelect`, casillas de canales, ocultar el reloj biométrico y textos claros.~~ **Hecho** (paso 22).
15. Dashboards con un solo encabezado y espaciado único; widget de seguridad con etiquetas; glosario de textos (13.3) y quitar afirmaciones falsas; login sin scroll y con «Iniciar sesión».
16. Patrones de interacción (sección 15), en el orden de las tandas de la sección 15.6.

---

## 15. Patrones de interacción en todo el panel (inventario del 17-dic-2026)

> Estado: **análisis para documentar**, sin implementar. Para cada patrón se indica qué existe hoy, dónde ubicarlo, qué funciones darle y su dificultad (1 a 10).
> Tres patrones ya estaban decididos: acciones en lote (§1), deshacer (§2) y atajos (§3). Aquí solo se agrega lo que falta.
> Idea general: la mayoría de los componentes **ya existen en `shared/ui` pero casi no se usan**; el trabajo es aplicarlos en todo el panel.

### 15.1 Retroalimentación al usuario

| Patrón | Hoy | Dónde | Funciones | Dif. |
|---|---|---|---|---|
| **Deshacer (undo toast)** | `toastWithUndo` (`shared/lib/optimistic.ts`) solo en materias y usuarios | Las candidatas de §2.3 | Deshacer 6 s, con el nombre del registro ("Se marcó el folder de Juan Pérez"); varios avisos se apilan. Nunca en acciones que notifican o generan documentos (§2.4) | 3 (4 con API) |
| **Esqueletos de carga** | `Skeleton` en 44 archivos, pero `Spinner`/`Loader2` en 92, mezclados sin regla | Primera carga de todas las tablas (filas grises con sus columnas), tarjetas de los dashboards, drawers de detalle (kárdex, informe anual, tutores), grillas de notas y horarios | Esqueleto en la carga inicial; spinner solo en botones y recargas parciales. Mostrarlo solo si tarda más de unos 300 ms | 3 |
| **Estados de botón** | `Button` ya tiene `loading` + `loadingText`; `SuccessCheck` solo lo usa la planilla de notas; 141 botones hechos a mano (§11.4) | Guardar en todos los drawers (estudiante, usuario, materia, curso, gestión), guardar planilla de notas, publicar notas, enviar aviso, aprobar inscripción, guardar configuración | "Guardar" → "Guardando…" → "✓ Guardado" (1,5 s) → normal. Si falla, vuelve y muestra el mensaje. Deshabilitado con tooltip que explica por qué ("El trimestre está cerrado") | 3 |
| **Contadores animados** | `AnimatedNumber` existe, pero solo en 2 lugares (`global-metrics-widget`, `departures-history`) | Cifras de los 5 dashboards, contador de la barra de lote, totales de búsqueda, dictamen del cierre de gestión, monitor de asistencia y portería en vivo | No se animan números dentro de tablas ni notas. Se respeta "reducir movimiento" del sistema | 1 |
| **Progreso de exportación** | **Hecho el 2026-12-19** (`shared/lib/downloads.ts` y `features/exports/components/download-center.tsx`). No necesitó API: los ZIP se recuperan de los avisos guardados. Los PDF viven en memoria y se borran al recargar o cerrar sesión. Ningún ZIP se descarga solo. Las credenciales con contraseña no entran en la lista. La matriz Pre-SIE se exporta a Excel desde su pestaña (2026-12-20): sale al instante y no pasa por la lista | **Centro de descargas** en la barra superior, junto a la campana | Lista por exportación: en cola → generando con % → lista → error. Acciones **Ver** (visor PDF de `IDEAS_FUTURAS.md` §13), **Descargar** y **Reintentar**. Aviso y sonido al terminar. Cubre boletines y RUDE en lote, carnets, horarios, sábanas, Pre-SIE y planillas de asistencia | 4 |

### 15.2 Información sin saturar

| Patrón | Hoy | Dónde | Funciones | Dif. |
|---|---|---|---|---|
| **Tooltips** | `Tooltip` en **solo 2 archivos**; 79 archivos usan el `title=` nativo | **Todo botón de solo ícono** (`IconButton` lo muestra solo, a partir de su `aria-label`), insignias de estado ("REVISIÓN SIE", "PENDIENTE"), siglas de las grillas de notas (Ser, Saber, Hacer, Decidir, Pre-SIE), botones deshabilitados, atajos | Una frase corta; si hace falta más, va en la ayuda **?**. Se reemplazan los `title=` | 3 |
| **Breadcrumbs** | `PageHeader` los soporta y 24 pantallas los usan | Faltan en pantallas internas (`students/import`, `enrollments/new`), pasos de los asistentes, pestañas de Configuración y drawers de detalle | Todos los niveles clicables, con contexto ("Población escolar › 3.º B Primaria › Juan Pérez"). Al volver se conservan los filtros (requiere filtros en la URL, 15.3) | 2 |
| **Estados vacíos** | `SwissEmptyState` en 25 pantallas, con un mensaje genérico | Todas las tablas y listas | Cuatro variantes, cada una con su acción: **sin datos** (primer uso → Registrar / Importar Excel), **sin resultados** (→ Limpiar filtros), **módulo sin configurar** (horarios sin períodos de clase, notas sin gestión activa → Ir a configurarlo), **sin permiso** (a quién pedirlo). Más adelante con Kuntur | 2 |

### 15.3 Tablas y datos

| Patrón | Hoy | Dónde | Funciones | Dif. |
|---|---|---|---|---|
| **Tablas inteligentes** | `SwissTableContainer` y `SwissPagination` existen; 10 tablas con encabezado fijo; **hecho (2026-12-19): ordenan por columna** 13 tablas (`SortTh`; en celular, «Ordenar por»); 15 sin el contenedor (§11.4) | Primero: Población escolar, Inscripciones, Usuarios, Auditoría, Justificaciones, Regencia | Encabezado fijo en todas; hover de fila con acciones al pasar el cursor; ~~ordenar por columna~~ (hecho: las paginadas lo piden a la API con `?sort=columna` o `?sort=-columna`; las completas se ordenan en el panel); ~~mostrar u ocultar columnas y densidad, recordados por usuario~~ (hecho el 2026-12-20: botón «Vista» en 13 tablas; se recuerda por persona en cada navegador); primera columna fija en grillas anchas (notas, Pre-SIE) | 5 |
| **Filtros avanzados** | `SwissSelect` en cada página; solo 1 página tiene "limpiar filtros" | Población escolar (nivel, curso, turno, estado, género, folder), Inscripciones (estado, fecha), Auditoría (usuario, módulo, fechas), Justificaciones (curso, estado, fecha), Regencia (tipo, estado, curso), Usuarios (rol, estado), Actualizaciones RUDE | **Chips de filtros activos** con ✕ y "Limpiar todo"; contador de resultados; **filtros en la URL** (search params de TanStack Router): se pueden compartir y Atrás funciona; más adelante, "Mis vistas" guardadas | 4 |
| **Menú contextual (⋮)** | `ActionMenu` en 6 archivos; Población escolar tiene muchos botones sueltos por fila (kárdex, retirar, carnet, tutores, informe anual, boletín) | Población escolar, Usuarios, Cursos, Materias, Espacios, Gestiones, Roles, Inscripciones, Citaciones | 1 o 2 acciones frecuentes visibles, el resto en ⋮; destructivas al final, en rojo y separadas; solo las acciones que el rol puede usar. **Duplicar** en materias, cursos (crear un paralelo), períodos de clase, roles y gestión (clonar la anterior) | 3 |
| **Acciones en lote** | **Hecho el 2026-12-19** (§1.3) | Tabla de §1.3 | Además: contador animado en la barra, confirmación (15.4) en las que notifican, deshacer en las reversibles | 4-5 |
| **Historial de actividad** | **Hecho el 2026-12-20:** «Historial de cambios» en el menú ⋮ de Población escolar y de Usuarios, y «Ver qué cambió» en cada fila de Auditoría. Las notas y la inscripción se ven dentro del historial del estudiante. Solo para quien lee Auditoría | Pestaña **"Historial"** en el drawer del estudiante (inscripción, cambios RUDE, notas, faltas, citaciones, salidas); también en usuario, inscripción y nota | Línea de tiempo con ícono por tipo, responsable, fecha y antes/después (requiere el modo auditor) | 5 (6 con antes/después) |

### 15.4 Formularios y confirmaciones

| Patrón | Hoy | Dónde | Funciones | Dif. |
|---|---|---|---|---|
| **Validación en línea** | 18 formularios con zod; solo 3 validan mientras se escribe | Estudiante e inscripción, formulario público RUDE, usuario, cambio de contraseña, institución, materias | `mode: 'onTouched'` (valida al salir del campo; después, mientras se escribe); mensaje debajo del campo y ✓ en campos clave. Verificación en vivo contra la API (algunas consultas hay que crearlas): CI ya registrado, código RUDE, correo, fortaleza de contraseña | 4 |
| **Aviso de cambios sin guardar** | **No existe**: no se usa `useBlocker`, ni `beforeunload`, ni `isDirty` | **Todos los drawers con formulario** (✕, ESC, clic afuera), **planilla de notas**, asistencia manual, configuración de la institución, editor del sitio web, inscripción interna, horarios | `useBlocker` (TanStack Router) dentro del panel, `beforeunload` al cerrar la pestaña y control en `DrawerShell`. Opciones: "Guardar y salir", "Salir sin guardar", "Seguir editando" | 3 |
| **Formularios por pasos** | 3 asistentes (configuración inicial, cierre de gestión, formulario público RUDE), cada uno con su propio indicador | Además: importar estudiantes (subir → relacionar columnas → revisar errores → confirmar), inscripción interna (datos → tutores → documentos → confirmar), inicio de gestión (clonar), delegación de permisos (`IDEAS_FUTURAS.md` §10) | Componente común `Stepper`: progreso, volver sin perder datos, validación por paso y "guardar borrador" en los largos | 4 |
| **Confirmaciones inteligentes** | `confirm()` propio (diálogo del kit, `ConfirmDialogHost`) en 22 lugares, con textos genéricos | La lista de §2.4 y toda acción destructiva | **Nombrar el registro** ("¿Retirar a Juan Pérez de 3.º B?"); **decir la consecuencia** ("Se avisará a 2 tutores", "Se borrarán 34 notas"); **botón con el verbo exacto**, en rojo ("Retirar estudiante", no "Aceptar"); **escribir para confirmar** en lo crítico (cerrar gestión, eliminar gestión, eliminar rol) | 2 |

### 15.5 Navegación y avisos

| Patrón | Hoy | Dónde | Funciones | Dif. |
|---|---|---|---|---|
| **Centro de notificaciones** | **Hecho el 2026-12-19:** página `/notifications` (campana → «Ver todas») y campana con los repetidos agrupados. Se agregó la categoría «Avisos» (comunicados de Dirección). La prioridad sale del tipo: urgente (`CRITICAL`) y por atender (`ACTION_REQUIRED`). Las categorías se asignan en `api/src/system-notifications/notification-category.ts`. Los avisos de justificaciones, cambios de nota y ampliaciones abren su pestaña exacta | Barra superior y una página nueva `/notifications` | **Categorías** (Académico, Asistencia, Inscripciones, Regencia, Sistema) y **prioridad** (urgente/normal): **requieren API**. Filtro leídas/no leídas, "marcar todas", agrupar avisos repetidos ("5 justificaciones nuevas"), acción directa ("Revisar" lleva al registro), historial completo | 5 |
| **Atajos de teclado** | Decidido en §3 | §3.3 | Además: ventana de ayuda con **?** que liste todos; Ctrl+K también sirve para **ir a una página y ejecutar acciones** ("nueva inscripción", "ir a asistencia"), así no hacen falta combinaciones de varias teclas | 2 |

### 15.6 Tandas de implementación

| Tanda | Patrones | Por qué |
|---|---|---|
| **1. Ganancias rápidas** | Confirmaciones, estados vacíos, tooltips, estados de botón, contadores, regla de esqueletos | Muy visibles, dificultad 1 a 3, sin API |
| **2. Evitar pérdida de datos** | Cambios sin guardar, validación en línea, deshacer | Protegen el trabajo de docentes y Secretaría |
| **3. Tablas** | Filtros con chips en la URL, ordenar columnas (API), menús ⋮, lote (§1) | Lo que más usa Secretaría |
| **4. Centros** | Descargas (junto con el visor PDF), ~~notificaciones~~ (hecho), ~~historial~~ (hecho) | Requieren API y el modo auditor |
| Durante todo el proceso | Breadcrumbs, `Stepper`, atajos | Se completan al tocar cada pantalla |

Total aproximado: **50 a 55 puntos de dificultad**, repartidos en tandas que se pueden entregar por separado.
