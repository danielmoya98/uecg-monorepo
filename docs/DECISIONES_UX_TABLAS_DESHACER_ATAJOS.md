# Decisiones UX del panel web: selección en tablas, deshacer, atajos, sidebar y Regencia

> Estado: **propuesta aprobada para documentar** (16-dic-2026). Aún no implementada salvo donde se indica «Hoy».
> Alcance: `web-admin`. No afecta la API salvo donde se marca «requiere API».

---

## 1. Casillas de selección en tablas (acciones en lote)

### 1.1 Situación actual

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

## 4. Encabezado y pie del sidebar (propuesta, pendiente de elegir)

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

## 6. Orden de implementación propuesto

1. Preferencias de atajos (mostrar teclas / activar atajos) + registro central + ayuda «?».
2. Unificar Ctrl+K y migrar Población escolar / Inscripciones a `PageHeaderButton`.
3. Acciones en lote de Población escolar (boletines, carnets) y de Usuarios (o retirar sus casillas).
4. Deshacer en salida autónoma, sanciones y continuidad (sin cambios de API).
5. Deshacer en folder físico y cursos/espacios (requiere API).
6. Rediseño del encabezado y pie del sidebar (tras elegir A o B y la variante chica del escudo).
7. Regencia: controles estándar, «Citar al tutor» solo en faltas vigentes (web + API), deshacer en el cambio de estado y cancelación de citaciones al anular.
