# 🏛️ Hoja de Ruta del Proyecto — UECG Monorepo
**Plataforma Integral de Gestión Académica y Retiro Seguro**  
**Unidad Educativa Fiscal "Ernesto Che Guevara" (Primaria y Secundaria)**

Este documento establece las 6 fases de desarrollo e implementación del sistema integral, diseñado bajo la normativa educativa boliviana (Ley 070 Avelino Siñani - Elizardo Pérez) y enfocado en la seguridad infantil y modernización de procesos escolares.

---

## 🗺️ Resumen de las 6 Fases de Desarrollo

```mermaid
flowchart LR
    F1[Fase 1: Saneamiento BD y Onboarding] --> F2[Fase 2: Asistencia e Invierno]
    F2 --> F3[Fase 3: Notas Ley 070 y Pre-SIE]
    F3 --> F4[Fase 4: Ecosistema QR y Retiro Seguro]
    F4 --> F5[Fase 5: Push, Offline-First y Regencia]
    F5 --> F6[Fase 6: Promoción y Cierre Anual]
```

---

### 1️⃣ Fase 1: Saneamiento de Base de Datos y Asistente de Arranque (Onboarding)
* **Objetivo:** Garantizar un modelo de datos íntegro y una experiencia de inicialización impecable para la Directora en el panel `web-admin`.
* **Alcance Técnico:**
  - **Onboarding Web-Admin:**
    - Paso 1: Acreditación Directora con autogeneración de correo institucional `@uecg.edu.bo`, selector de expedición de CI boliviano (CH, LP, CB, etc.), prefijos telefónicos con bandera y validaciones en mayúsculas.
    - Paso 2: Datos Oficiales RUE con catálogo dinámico de municipios/distritos por departamento, opción "Otro", fijación de dependencia Fiscal y turnos/niveles autorizados para la UECG (Turno Mañana activo; Primaria y Secundaria elegibles).
    - Paso 3: Reglas operativas de asistencia y aulas (Aula Fija tradicional, tolerancias y preparación para Horario de Invierno).
    - Paso 4: Resumen de puesta en marcha y lanzamiento del tour guiado.
  - **Base de Datos (Prisma):**
    - Limpieza de duplicidades en modelo `Student` (discapacidades/talentos).
    - Normalización de grados en `Classroom` (`SchoolGrade` enum).
    - Desacoplamiento de tokens FCM hacia `UserSession` con expiración y revocación.
    - Tipado de horas `@db.Time` en `ClassPeriod`.

---

### 2️⃣ Fase 2: Motor de Asistencia en Aula y Horario de Invierno
* **Objetivo:** Agilizar la toma de asistencia periodo tras periodo en aula y adaptarse a las contingencias del calendario escolar fiscal.
* **Alcance Técnico:**
  - Vínculo obligatorio de `teacherAssignmentId` en `AttendanceRecord` para trazabilidad de faltas por materia.
  - Paradigma de **Marcado por Excepción**: carga rápida con todos los estudiantes "Presentes" por defecto (toma de lista en 10 segundos).
  - Soporte de **Horario de Invierno**: desplazamiento dinámico configurable (+30 a +45 min) sin reestructurar horarios base.
  - Corrección del Cron de cierre: reporte de periodos no registrados por docentes en lugar de faltas automáticas ciegas.
  - Módulo de suplencias y relevos temporales (`TeacherSubstitution`).

---

### 3️⃣ Fase 3: Calificaciones Ley 070 y Reporte Pre-SIE
* **Objetivo:** Cumplir estrictamente la fórmula boliviana vigente y generar el consolidado trimestral sin errores para transcripción al portal del MinEdu.
* **Alcance Técnico:**
  - Escala oficial vigente: $\text{SER (10)} + \text{SABER (45)} + \text{HACER (40)} + \text{AUTOEVALUACIÓN (5)} = 100\text{ pts}$.
  - Registro Pedagógico Continuo: tablas `EvaluationActivity` y `StudentActivityScore` para tareas y exámenes diarios con cálculo automático hacia el consolidado trimestral `Grade`.
  - Prórrogas y ventanas de gracia individuales por docente (`GradeSubmissionExtension`).
  - **Matriz Espejo Pre-SIE:** Generador de reportes con formato oficial MinEdu y semáforo de consistencia matemática.

---

### 4️⃣ Fase 4: Ecosistema QR y Retiro Seguro de Menores (Aporte Social)
* **Objetivo:** Núcleo de innovación social del proyecto de grado para proteger la salida de estudiantes de Primaria y agilizar el control de accesos.
* **Alcance Técnico:**
  - Carnet QR escolar con doble función: Login rápido en app móvil y llave física de retiro.
  - **Pase Digital de Salida para Primaria:**
    - El padre escanea el QR del niño con su app.
    - El backend valida el parentesco en `student_guardians` y la flag `canPickUp = true`.
    - Generación de pantalla animada en verde ("Pase Autorizado") con fotos y hora exacta.
    - Notificación push inmediata al otro progenitor ("Mateo fue retirado por Carlos Pérez").
  - Pases temporales para terceros (abuela, tío) con código QR efímero y un solo uso.
  - Retiro autónomo para Secundaria (`allowsAutonomousDeparture = true`).
  - Usos complementarios: Inspector de pasillo para Regencia y préstamo de biblioteca/material.

---

### 5️⃣ Fase 5: Notificaciones Push, Resiliencia Offline y Regencia
* **Objetivo:** Comunicación transparente en tiempo real y soporte ante caídas de internet en el colegio.
* **Alcance Técnico:**
  - **Arquitectura Offline-First en Flutter:** Base de datos local (Isar/SQLite) para toma de asistencia sin conexión en aula y sincronización en segundo plano al recuperar señal.
  - Notificaciones push automáticas a padres ante inasistencias en periodo y publicación de notas de tareas.
  - Kárdex Disciplinario y Citaciones Digitales a padres con acuse de recibo.

---

### 6️⃣ Fase 6: Cierre de Gestión, Recuperatorios de Diciembre y Promoción Anual
* **Objetivo:** Automatizar el paso de gestión escolar (ej. 2026 a 2027) según la reglamentación del MinEdu.
* **Alcance Técnico:**
  - Cálculo de promedio anual: $\text{Promedio} = (T1 + T2 + T3) / 3$.
  - Periodo extraordinario de reforzamiento/recuperatorio en diciembre (`recoveryScore`).
  - Motor de promoción automática: estudiantes aprobados avanzan al grado siguiente; retenidos se mantienen en el grado; 6to de secundaria egresa como Bachiller.

#### ✅ Promoción automática en Primaria (RM 0001/2026)
* **Regla:** en **Primaria** el estudiante **no repite**: el dictamen siempre lo deja `PROMOVIDO`, aunque tenga materias con promedio menor a 51, y la nota del dictamen nombra las materias con refuerzo ("Promovido al grado superior con seguimiento pedagógico. Requiere refuerzo en: Matemática"). En **Secundaria** una sola materia menor a 51 (tras el reforzamiento de diciembre, si se habilitó) lo deja `RETENIDO`.
* **Diciembre:** Primaria no rinde recuperatorio. El cálculo de promedios no la marca como pendiente, la API rechaza registrar el examen y ni el dictamen ni el paso del asistente la cuentan.
* **Avisos:** el aviso push del dictamen de Primaria agrega "Requiere refuerzo pedagógico en: …". La app móvil ya muestra la nota del dictamen.
* **Código:** `promotesWithoutRetention` en `api/src/annual-closure/annual-closure.service.ts`; textos del asistente en `web-admin/src/features/academic-closure/components/closure-wizard.tsx` y `december-exams-step.tsx`.
* **Por decidir:** etiqueta de la materia < 51 en la libreta de Primaria ("Reprobada", "En proceso" o "Con refuerzo"). Inicial no entra en esta regla.

---

### 🧪 Calidad y pruebas

#### ⏳ Pendiente (TODO futuro): certificaciones de QA que no prueban nada
* **Problema:** `api/scripts/qa-certify-21-modules.ts` y `api/scripts/qa-certify-director-modules.ts` no consultan la base de datos ni la API: cada resultado se escribe a mano como `true`, así que siempre salen aprobados. Son la fuente de las figuras 5.12 (integración de 21 módulos) y 5.14 (certificación del director) del documento de grado. Ambos archivos están marcados con `TODO(qa-certify)`.
* **Pruebas reales que ya cubren lo mismo** (usadas como evidencia en la presentación de defensa):
  - Integración: `mobile/integration_test/api_integration_test.dart` (35 pruebas contra la API local, Postgres y Redis, con las cuentas `it.<rol>`).
  - Permisos del director: `api/src/auth/__tests__/director-abac-integration.spec.ts` (7 pruebas: módulos permitidos, `/dashboard/root` y matriz de roles denegados, rol protegido).
* **Qué falta:**
  1. Reescribir ambos scripts para que cada caso haga una llamada real (API con sesión del rol, o servicio + Prisma contra una base de prueba) y compare la respuesta (200/403/409, filas creadas o rechazadas). Si no se reescriben, eliminarlos.
  2. Cubrir los casos de la tabla 5.4 del documento: rol fundacional protegido (403), borrado de paralelo con estudiantes (400), choque de horario (409), búsqueda por CI con Blind Index (200) y sobrecupo con `FOR UPDATE` al llegar a 35 (400).
  3. Actualizar en el documento de grado las figuras 5.10, 5.12 y 5.14 y las cifras (la ejecución de las suites centrales hoy da 69/69, no 34).

---

### 🔑 Permisos

#### ✅ Hecho (2026-12-19): delegación temporal de permisos — observación de la defensa
* **Origen:** observación del tribunal en la defensa del proyecto de grado (2026-12-17).
* **Qué se pide:** que la dirección pueda dar a **una persona puntual** permiso para una tarea, **por un tiempo limitado**, y quitárselo después. Esa persona puede ser un docente o un padre o madre que ayuda en reuniones. Así no hace falta cambiarle el rol ni dar el permiso a todos los docentes. Al terminar, la persona vuelve a su rol normal.
* **Dificultad:** 5/10 si solo se delega a docentes; 6/10 si incluye a padres en el panel web.
* **Dónde está:** panel web → Usuarios → **Tareas delegadas**. Falta la tarea «Apoyo en reuniones de padres», que depende del módulo de reuniones.
* **Diseño y detalle:** [IDEAS_FUTURAS.md, sección 10](IDEAS_FUTURAS.md#10--delegación-temporal-de-permisos-observación-de-la-defensa).

---

### 🎨 Diseño

#### ⏳ Pendiente (TODO prioritario): colores por nivel educativo — observación de la defensa
* **Origen:** observación del tribunal en la defensa del proyecto de grado (2026-12-17).
* **Qué se pide:** que el color ayude a leer la interfaz. Hoy, en la población escolar, el color distingue el género (rosa y azul), pero no el nivel. Debería haber un color para Primaria, otro para Secundaria (y otro para Inicial), aplicado igual en todas las pantallas donde convenga.
* **Problemas encontrados:**
  - El mismo nivel tiene colores distintos según la pantalla.
  - Algunos niveles usan los colores de estado (advertencia y éxito).
  - El azul se usa a la vez para la marca, para "masculino" y para "Primaria".
* **Dificultad:** 3/10.
* **Análisis y propuesta:** [IDEAS_FUTURAS.md, sección 11](IDEAS_FUTURAS.md#11--colores-por-nivel-educativo-observación-de-la-defensa).

---

### 📱 Acceso a la app móvil

#### ✅ Hecho (2026-12-19): recordar la última cuenta y desbloquear con huella — observación de la defensa
* Queda como idea futura volver a entrar con huella después de cerrar sesión (nivel B, toca la API).
* **Origen:** observación y recomendación del tribunal en la defensa del proyecto de grado (2026-12-17).
* **Qué se pide:**
  1. Que la app **recuerde la última cuenta**: la persona toca su tarjeta y solo escribe la contraseña.
  2. Poder **activar la huella** (o Face ID) para entrar.
* **Dificultad:**
  - Recordar cuenta: 2/10.
  - Huella como desbloqueo de la sesión guardada: 3/10.
  - Huella para volver a entrar después de cerrar sesión: 5/10, y toca la API.
  - Lo recomendado (recordar cuenta + huella como desbloqueo) suma **4/10**.
* **Prerrequisito:** el pendiente de seguridad de los tokens en texto plano (`TODO(token-storage)`, más abajo).
* **Diseño completo:** [IDEAS_FUTURAS.md, sección 12](IDEAS_FUTURAS.md#12--recordar-la-última-cuenta-e-iniciar-sesión-con-huella-observación-de-la-defensa).

---

### 📄 Reportes

#### ⏳ Pendiente (TODO prioritario): visor de PDF antes de descargar y reportes sin leyendas de estado — observación de la defensa
* **Origen:** corrección pedida por el tribunal en la defensa del proyecto de grado (2026-12-17).
* **Qué se pide:**
  1. Que los reportes **se abran primero en un visor de PDF dentro del sistema**, y que descargarlos sea opcional.
  2. Que **no lleven ningún estado** del documento ("Documento oficial", "Documento informativo — sin valor oficial", etc.). Solo el reporte.
* **Alcance:**
  - Solo el panel web (la app móvil no genera PDF).
  - 6 lugares que hoy descargan directo (el carnet ya tiene visor).
  - Leyendas en el boletín, la sábana de notas y las credenciales.
* **Dificultad:** 3/10.
* **Detalle:** [IDEAS_FUTURAS.md, sección 13](IDEAS_FUTURAS.md#13--visor-de-pdf-y-reportes-sin-leyendas-de-estado-observación-de-la-defensa).

---

### 💡 Ideas futuras

#### ⏳ Pendiente (TODO futuro): banco de ideas para después de la defensa
* Momentos clave con la mascota **Kuntur**, cuaderno de comunicados digital con autorizaciones, modo auditor (antes/después), chat por curso, subida de archivos, RUDE desde una foto, búsqueda por voz y mejoras de la API, el panel y la landing, cada una con su dificultad (1-10).
* Detalle y orden sugerido en [IDEAS_FUTURAS.md](IDEAS_FUTURAS.md). Bocetos en [ideas/kuntur/](ideas/kuntur/).

---

### 🔐 Seguridad

#### ✅ Hecho (2026-12-19): tokens de la app móvil solo cifrados
* **Solución:** la sesión y el perfil se guardan solo en Keystore/Keychain, con copia en memoria. Al actualizar la app, la copia sin cifrar se mueve y se borra. Falta medir el arranque en un celular de gama baja. Lo que sigue describe el problema original.
* **Problema:** `mobile/lib/core/services/secure_storage_service.dart` guarda el access token, el refresh token y el perfil del usuario en `flutter_secure_storage` (Keystore/Keychain), pero además deja una copia en `shared_preferences` (sin cifrar) para leerlos al instante al abrir la app. `getToken()` y `getRefreshToken()` leen primero esa copia. El PIN rápido sí se guarda solo cifrado. Marcado con `TODO(token-storage)`.
* **Impacto en el documento de grado:** la frase "las credenciales se almacenan cifradas (Keystore/Keychain)" del canal móvil no es del todo exacta mientras exista la copia.
* **Qué falta:**
  1. Dejar de escribir `uecg_jwt_token`, `uecg_refresh_token` y `uecg_cached_user_profile` en `shared_preferences`; precargarlos en memoria desde `flutter_secure_storage` en `init()`.
  2. Al iniciar, migrar: si existe la copia en `shared_preferences`, pasarla al almacenamiento cifrado y borrarla (igual que ya se hace con el PIN).
  3. Medir el arranque en un celular de gama baja (no debe notarse demora al abrir la app).
  4. Pruebas: inicio de sesión, renovación del token, cierre de sesión, reapertura con sesión guardada y `flutter test integration_test` con las cuentas IT.
