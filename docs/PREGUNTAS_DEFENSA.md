# Banco de preguntas para la defensa — UECG

Preguntas probables del tribunal, con una respuesta sugerida basada en lo que **realmente** tiene el código (rutas incluidas para que puedas mostrarlo si te lo piden). Las marcadas con ⚠️ tocan un punto débil: ahí conviene responder con honestidad y mostrar que ya está identificado.

Cómo practicar: lee solo la pregunta, responde en voz alta (máximo 1 minuto) y después compara con la respuesta.

---

## 1. Problema, objetivos y alcance

**1. ¿Qué problema resuelve el sistema?**
Tres problemas de la U.E. Ernesto Che Guevara: (1) la salida de niños de Primaria sin verificar quién los recoge; (2) asistencia y notas en papel o Excel, con errores al pasar al SIE del Ministerio; (3) poca comunicación con las familias (se enteran tarde de faltas, notas y citaciones).

**2. ¿Cuál es el objetivo general?**
Desarrollar una plataforma integral (API, panel web y app móvil) para gestionar asistencia, calificaciones bajo la Ley 070, retiro seguro de estudiantes con QR y la comunicación con padres, incluido el cierre de gestión y la promoción anual.

**3. ¿Cuál es el aporte principal / la innovación?**
El **retiro seguro con QR** (Fase 4): el tutor escanea el carnet del niño, la API valida el vínculo en `student_guardians` con `canPickUp = true`, se muestra un pase verde con foto y hora, y el otro progenitor recibe un push. Incluye pases temporales de un solo uso para terceros y salida autónoma para Secundaria. El aporte social es la seguridad infantil.

**4. ¿Qué queda fuera del alcance?**
Reemplazar al SIE (el boletín oficial sigue siendo el del SIE; el nuestro es informativo y la Matriz Pre-SIE ayuda a transcribir sin errores); fotos de estudiantes o familiares (protección de menores; sí se adjunta el certificado de una justificación); correo electrónico y SMS de pago (avisos por push y WhatsApp manual); Nivel Inicial en la promoción automática.

**5. ¿Quiénes son los usuarios?**
Roles activos: Super Admin, Director/a, Portero, Docente, Estudiante y Padre/Tutor. Secretaría y Regente existen como **plantillas** para el futuro (el colegio hoy no los tiene). Web: administración y docentes; móvil: docentes, estudiantes, padres y portero.

**6. ¿Por qué un sistema propio y no uno existente (Moodle, un SaaS escolar)?**
Ninguno modela la normativa boliviana: escala SER-SABER-HACER-AUTOEVALUACIÓN, trimestres, RUDE, formato SIE, promoción automática de Primaria (RM 0001/2026), horario de invierno, ni el retiro con QR. Además son de pago o requieren internet estable; esta solución es gratuita y adaptada.

**7. ¿Qué normativa sigue?**
Ley 070 Avelino Siñani – Elizardo Pérez (evaluación integral), escala 10+45+40+5 = 100, nota mínima de aprobación 51, la RM 0001/2026 (Primaria no repite; promovido con seguimiento pedagógico) y el formato de datos del RUDE/SIE.

**8. ¿Cómo levantaste los requisitos?**
(Completa con lo tuyo: entrevistas a la directora, observación de la portería a la salida, revisión de planillas en Excel y del formato del SIE.) Menciona que algunos requisitos cambiaron en el camino (p. ej. roles reales: no hay Secretaría ni Regencia) y que el sistema se ajustó (plan de saneamiento de roles).

---

## 2. Planificación y metodología

**9. ¿Qué metodología usaste?**
Desarrollo incremental por **6 fases** (ver `docs/ROADMAP_FASES_SISTEMA.md`), cada una entregando funciones usables:
1. Saneamiento de BD y onboarding · 2. Asistencia e invierno · 3. Notas Ley 070 y Pre-SIE · 4. QR y retiro seguro · 5. Push, offline y regencia · 6. Cierre y promoción anual.
Si tu documento dice Scrum/XP, relaciónalo: cada fase ≈ un conjunto de sprints, con revisión con la directora al final.

**10. ¿Por qué ese orden de fases?**
Por dependencias: sin datos limpios (F1) no hay asistencia; sin asistencia y notas (F2, F3) no hay nada que avisar (F5) ni que cerrar (F6). El QR (F4) necesita los vínculos tutor-estudiante de F1.

**11. ¿Cómo gestionaste el código y las versiones?**
Monorepo con **GitFlow**: `main` (producción), `develop` (integración), `feature/<scope>-<nombre>` por cada cambio, merge `--no-ff` y **sin borrar las ramas feature** para conservar la trazabilidad. Commits con **Conventional Commits** (`feat(api): …`, `fix(mobile): …`). Checklist antes de cada push: árbol limpio, Prisma y rutas regeneradas, typecheck aprobado.

**12. ¿Por qué un monorepo?**
Un solo lugar para API, web, móvil y landing: un cambio en un DTO se revisa junto con sus dos clientes (regla de verificación cruzada web + móvil), una sola historia de Git y documentación compartida.

**13. ¿Cuáles fueron los mayores riesgos y cómo los mitigaste?**
- Internet inestable en el colegio → cola offline de asistencia en la app.
- Errores al pasar notas al SIE → Matriz Espejo Pre-SIE con semáforo de consistencia.
- Fuga de datos personales de menores → cifrado AES-256-GCM del CI y búsqueda por índice ciego.
- Costo → todo con software libre y planes gratuitos.
- Cambios de norma (RM 0001/2026) → reglas aisladas en el servicio de cierre (`promotesWithoutRetention`).

**14. ¿Cuánto cuesta el sistema?**
Desarrollo: herramientas libres. Operación: puede correr en un PC del colegio (Postgres y Redis locales) a costo cero; la demo en línea usa planes gratuitos (Render, Neon, Cloudflare, Firebase). Para producción real se recomendaría un VPS pequeño o el servidor del colegio con respaldo.

**15. ¿Cómo validaste con el usuario final?**
(Completa: demostraciones a la directora, ajustes pedidos.) Datos de demo realistas: 361 estudiantes, 12 cursos, 3 trimestres, más de 10 000 notas y 3 783 salidas registradas.

**16. ¿Qué harías distinto si empezaras de nuevo?**
Pruebas de contrato web↔API desde el inicio (la auditoría encontró rutas del panel que no coincidían con la API), definir los roles reales del colegio antes de sembrar permisos, y guardar los tokens móviles solo cifrados desde el principio.

**17. ¿Qué trabajo futuro propones?**
Ver `docs/IDEAS_FUTURAS.md`: cuaderno de comunicados digital con autorizaciones, modo auditor (antes/después de cada dato), momentos clave con la mascota Kuntur, escaneo de ingreso en portería, chat por curso, subida de archivos, RUDE desde una foto, búsqueda por voz.

---

## 3. Arquitectura general

**18. Describe la arquitectura.**
Cliente-servidor con un **backend único** como fuente de verdad:
- `api`: NestJS 11 + Prisma 7 + PostgreSQL + Redis (colas BullMQ; la caché vive en la memoria de la API). REST versionado (`/api/v1`), SSE para tiempo real, FCM para push.
- `web-admin`: React 19 + Vite + TanStack Router/Query + Tailwind, con Feature-Sliced Design.
- `mobile`: Flutter + Riverpod + GoRouter + Dio, con Clean Architecture.
- `landing`: Astro estático, desacoplado de la API.

**19. ¿Por qué una API única para web y móvil?**
Una sola lógica de negocio y de permisos; los dos clientes solo presentan. Evita reglas duplicadas (p. ej. el cálculo de notas se hace solo en el servidor).

**20. ¿Es monolito o microservicios? ¿Por qué?**
**Monolito modular**: ~35 módulos NestJS (asistencia, notas, salidas, cierre anual, auditoría…) con límites claros, pero un solo despliegue. Para un colegio de ~400 estudiantes, microservicios agregarían costo y complejidad (red, despliegues, consistencia distribuida) sin beneficio. Si creciera, los módulos ya están separados para extraerlos.

**21. ¿Cómo se comunican los componentes?**
HTTP/JSON (REST), con respuesta estándar `{ success, message, data?, error? }` (interceptor global). Tiempo real del panel por **SSE** (`realtime.controller.ts`). Avisos al celular por **Firebase Cloud Messaging**. Tareas pesadas por **colas BullMQ** sobre Redis.

**22. ¿Por qué REST y no GraphQL?**
Más simple de asegurar por ruta (guardas de permisos por endpoint), cacheable, bien soportado por Swagger para documentar, y el equipo/cliente no necesita consultas flexibles. Las pantallas tienen endpoints a medida (dashboard).

**23. ¿Por qué SSE y no WebSockets?**
El panel solo necesita recibir eventos del servidor (unidireccional): SSE va sobre HTTP normal, se reconecta solo y no necesita librería extra. WebSockets serían útiles para chat bidireccional (idea futura).

**24. ¿Cómo está versionada la API?**
Versionado por URI (`/api/v1/...`) con `enableVersioning` de NestJS; permite publicar una v2 sin romper la app móvil ya instalada.

**25. Dibuja el flujo de una petición en la API.**
Petición → Helmet/CORS/cookies → `ThrottlerGuard` → `JwtAuthGuard` (valida el token) → `PermissionsGuard` (permisos del rol) → `ValidationPipe` (DTO con class-validator, `whitelist` + `forbidNonWhitelisted`) → controlador → servicio (reglas + pertenencia) → Prisma → Postgres → `ResponseInterceptor` (formato estándar) / `AllExceptionsFilter` (errores) → interceptor de auditoría.

---

## 4. Backend (NestJS + Prisma)

**26. ¿Por qué NestJS?**
TypeScript de punta a punta, inyección de dependencias, módulos, guardas, pipes e interceptores listos; facilita pruebas y una arquitectura ordenada. Integra cron (`@nestjs/schedule`), colas (`@nestjs/bullmq`), Swagger y throttling.

**27. ¿Por qué Prisma y no TypeORM o SQL puro?**
Esquema declarativo, cliente **tipado** generado (errores en compilación, no en producción) y **migraciones versionadas** (41 migraciones). Donde Prisma no alcanza se usa SQL crudo parametrizado (p. ej. `SELECT … FOR UPDATE`).

**28. ¿Cuántas tablas tiene la base y cuáles son las centrales?**
45 modelos. Centrales: `User`, `Role`/permisos, `Student`, `Guardian` + `student_guardians` (con `canPickUp`), `Enrollment`, `Classroom`, `Subject`, `TeacherAssignment`, `ClassPeriod`, `Timetable`, `AttendanceRecord`, `Grade` + `EvaluationActivity`/`StudentActivityScore`, `Trimester`, `AcademicYear`, `Departure`, `DisciplineRecord`, `UserSession`, auditoría.

**29. ¿Por qué PostgreSQL?**
Relacional (los datos escolares son muy relacionales), transacciones ACID, bloqueos de fila, tipos como `TIME`/`DATE`, gratuito y con hosting gratuito (Neon).

**30. ¿Cómo evitas sobrecupo si dos personas inscriben al mismo tiempo?**
Transacción con `SELECT … FROM classrooms WHERE id = … FOR UPDATE` (`enrollments.service.ts`, `students.service.ts`): bloquea la fila del curso, cuenta inscritos y rechaza con 400 al llegar a la capacidad (35). La segunda transacción espera a que termine la primera: no hay condición de carrera.

**31. ¿Cómo garantizas la integridad en el cierre de gestión?**
El asistente de cierre (`closure-wizard.service.ts`, `closure-rollover.service.ts`) va por pasos con precondiciones (notas completas, solicitudes resueltas, trimestre cerrado) y el paso de curso se hace en transacción. Activar la nueva gestión cierra la anterior y no se deshace desde el asistente.

**32. ¿Qué tareas automáticas (cron) hay?**
`attendance.cron.ts`: vigilante cada 15 min (L-V) que detecta periodos sin asistencia tomada y avisa al docente, respetando feriados y horario de invierno; cierre del turno mañana a las 14:00 y tarde a las 20:00. Además: limpieza de auditoría (3:00), fin de suplencias (00:05) y limpieza de archivos de horarios. Zona horaria fija `America/La_Paz`.

**33. ¿Para qué usas colas (BullMQ)?**
Para trabajo pesado o que no debe bloquear la respuesta: envío de push (`notifications-queue`), generación masiva de carnets QR (`identity-queue`, ZIP) y PDFs/ZIP de horarios (`timetables-queue`). Si falla, BullMQ reintenta; el usuario no espera.

**34. ¿Para qué usas Redis?**
Backend de las colas BullMQ y caché (`cache-manager`), p. ej. para no repetir el mismo aviso de asistencia (clave con TTL). Si Redis falla en el aviso, se prefiere avisar de más que no avisar.

**35. ¿Cómo se calculan las notas?**
Registro continuo: el docente carga actividades (`EvaluationActivity`) y puntajes (`StudentActivityScore`) por dimensión; el servidor promedia y sincroniza al consolidado trimestral `Grade`: SER (10) + SABER (45) + HACER (40) + AUTOEVALUACIÓN (5) = 100. Promedio anual = (T1+T2+T3)/3.

**36. ¿Cómo funciona la promoción anual?**
Tras cerrar el 3.er trimestre se calculan promedios. **Secundaria**: una materia < 51 (tras el reforzamiento de diciembre, si está habilitado) → RETENIDO. **Primaria** (RM 0001/2026): siempre PROMOVIDO, con nota que nombra las materias con refuerzo; no rinde examen de diciembre (la API lo rechaza). 6.º de Secundaria egresa como Bachiller. Código: `promotesWithoutRetention` en `annual-closure.service.ts`. En la demo: 350 promovidos y 11 retenidos.

**37. ¿Qué es la Matriz Espejo Pre-SIE?**
Una vista con el mismo orden y formato del SIE, por curso y trimestre, con semáforo de consistencia (sumas, rangos, notas faltantes). La secretaria transcribe desde ahí sin recalcular, y sabe si el curso está "conforme".

**38. ¿Cómo manejas el horario de invierno?**
`calendar-seasons`: una temporada define un desplazamiento (+30 a +45 min) que se aplica a los periodos sin reestructurar el horario base. El cron y la toma de asistencia usan las horas desplazadas cuando hay temporada vigente.

**39. ¿Qué pasa si un docente falta?**
Módulo de suplencias (`TeacherSubstitution`): se asigna un reemplazo temporal que puede tomar asistencia; un cron termina las suplencias vencidas a las 00:05.

**40. ¿Por qué "marcado por excepción" en la asistencia?**
Todos aparecen "Presentes" por defecto; el docente solo toca a quienes faltan o llegan tarde. Toma de lista en ~10 segundos en lugar de marcar 35 nombres.

**41. ¿Cómo documentaste la API?**
Swagger/OpenAPI en `/api/docs` (solo fuera de producción, para no exponer la superficie de ataque).

---

## 5. Seguridad

**42. ¿Cómo funciona la autenticación?**
JWT con dos tokens: **access** de 15 min y **refresh** de 7 días ligado a una sesión (`UserSession`). El refresh se guarda **hasheado** (SHA-256 + bcrypt) en la base, así que si se filtra la base no se pueden usar. Cerrar sesión o revocarla desde el panel invalida esa sesión (`admin-sessions`).

**43. ¿En qué se diferencia el login web del móvil?**
Web: tokens en **cookies HttpOnly** (`uecg_access_token`), inaccesibles desde JavaScript (protege contra robo por XSS). Móvil: encabezado `Authorization: Bearer`, guardado en `flutter_secure_storage` (Keystore/Keychain). Además la app tiene PIN rápido y login con el QR del carnet.

**44. ¿Por qué el panel en la nube reenvía `/api` por su propio dominio?**
Porque las cookies HttpOnly de otro dominio serían de terceros y Safari o Chrome incógnito las bloquean: el login fallaría. Con la función proxy del panel todo queda en el mismo dominio. La app móvil no usa cookies, va directo.

**45. ¿Cómo controlas los permisos? ¿Qué es ABAC en tu sistema?**
Permisos con forma `acción:alcance:recurso` (p. ej. `read:all:Departure`, `update:own:Grade`) asignados a roles, verificados por `PermissionsGuard` en cada endpoint; `MANAGE_ALL` solo para Super Admin. Los **atributos** se evalúan en los servicios: alcance `own`/`any`/`all`, pertenencia (el docente solo ve sus cursos, el padre solo a sus hijos, el tutor solo retira si `canPickUp = true`), estado de la gestión o del trimestre.
⚠️ Si te dicen "eso es RBAC": responde que la base es RBAC (roles → permisos) y el ABAC está en las reglas por atributo del recurso y del usuario dentro de los servicios; es un modelo híbrido.

**46. ¿Cómo proteges los datos personales de menores?**
El CI y otros datos sensibles se cifran con **AES-256-GCM** (`encryption.service.ts`): IV aleatorio por valor y etiqueta de autenticación (detecta manipulación). Para poder **buscar** por CI sin descifrar toda la tabla se usa un **índice ciego** (HMAC-SHA256 del CI normalizado, columna `ciHash`).

**47. ¿Por qué no basta con un hash SHA-256 simple del CI para buscar?**
Los CI son pocos y predecibles: se podrían probar todos (fuerza bruta). El HMAC usa una clave secreta, así que sin la clave no se puede reconstruir.

**48. ¿Cómo guardas las contraseñas?**
bcrypt (con sal y costo ajustable), nunca en texto plano. `SUPERADMIN_PASSWORD` es obligatoria en producción (sin valor por defecto).

**49. ¿Cómo evitas fuerza bruta en el login?**
Rate limiting con `@nestjs/throttler` (5 intentos por minuto en login). `TRUST_PROXY` vacío en local para que nadie falsifique su IP con `X-Forwarded-For` y se salte el límite.

**50. ¿Qué otras defensas tiene la API?**
Helmet (cabeceras de seguridad), CORS restringido (orígenes configurados y la red local), `ValidationPipe` con `whitelist` y `forbidNonWhitelisted` (rechaza campos no esperados → evita asignación masiva), Prisma con consultas parametrizadas (evita inyección SQL), Swagger oculto en producción, interceptor de **auditoría** que registra quién hizo qué.

**51. ¿Cómo evitas que un QR sea copiado o reutilizado?**
El QR solo identifica; la autorización la decide el servidor: valida el vínculo y `canPickUp` del tutor que escanea con su sesión. Los pases temporales para terceros son **efímeros y de un solo uso** (vencen o se cancelan). Cada salida queda registrada con hora y responsable, y se avisa al otro progenitor.

**52. ¿Qué pasa si roban el celular del padre?**
La app pide PIN/sesión; las sesiones se pueden revocar desde el panel (o cambiando la contraseña), y el access token caduca en 15 minutos.

**53. ⚠️ ¿Los tokens del celular se guardan cifrados?**
Sí. Los tokens, el perfil y el PIN están solo en `flutter_secure_storage` (Keystore/Keychain). Las versiones anteriores dejaban una copia en `shared_preferences`; desde el 2026-12-19 la app la mueve al almacenamiento cifrado y la borra al actualizarse.

**54. ⚠️ ¿Qué pasa si falta `ENCRYPTION_KEY`?**
Se deriva de `JWT_SECRET` y se registra un error en producción. Recomendación: definirla siempre y no rotarla sin migrar los datos cifrados (en la demo se usó la misma clave al copiar la base a Neon).

---

## 6. Panel web (web-admin)

**55. ¿Qué es Feature-Sliced Design y por qué lo usaste?**
Organiza el código por **funcionalidad** (`features/attendance`, `features/grades`, `features/academic-closure`… ~30 features) más `app/` (arranque, rutas) y `shared/` (UI, API, utilidades). Cada feature tiene sus componentes, hooks y servicios juntos. Facilita encontrar y cambiar una función sin tocar otras.

**56. ¿Por qué TanStack Router y TanStack Query?**
Router con rutas **tipadas** y generadas por archivos (`routeTree.gen.ts`). Query para estado del servidor: caché, reintentos, invalidación tras mutaciones y estados de carga sin escribirlos a mano. Zustand solo para estado local pequeño.

**57. ¿Cómo validas formularios?**
React Hook Form + Zod en el cliente (experiencia de usuario) y class-validator en el servidor (la validación que manda). Nunca se confía solo en el cliente.

**58. ¿Dónde va la lógica de negocio en el panel?**
No en los componentes: llamadas a la API y reglas en hooks co-localizados por feature. El menú se construye según los permisos del usuario.

**59. ¿Qué reportes genera?**
PDF de asistencia (día, semana, mes, rango de hasta 42 días), sábana trimestral, resumen anual, boletines, kárdex y expediente RUDE, horarios (PDF o ZIP) y carnets QR en lote.

**60. ¿Es accesible?**
Se siguió WCAG 2.1 AA en componentes clave: foco atrapado en modales, tecla Escape, ARIA, portales.

---

## 7. App móvil (Flutter)

**61. ¿Por qué Flutter?**
Un solo código para Android e iOS, buen rendimiento en celulares de gama baja (que es lo que tienen muchos padres) y librerías maduras para cámara/QR (`mobile_scanner`) y push (`firebase_messaging`).

**62. Explica la Clean Architecture de la app.**
Tres capas por feature: **data** (modelos/DTOs, fuentes remotas con Dio y locales, implementaciones de repositorio) → **domain** (entidades e interfaces, sin Flutter) → **presentation** (pantallas y providers Riverpod). Los widgets nunca llaman a la API directamente. Ventaja: se puede probar la lógica y cambiar la fuente de datos sin tocar la UI.

**63. ¿Por qué Riverpod?**
Inyección de dependencias y estado reactivo sin depender del `BuildContext`, providers fáciles de sobrescribir en pruebas, y detecta errores en compilación.

**64. ¿Cómo funciona la asistencia sin internet?**
Los horarios del día y la lista del curso se guardan en caché local. Si al enviar no hay red, la asistencia entra a una **cola offline por usuario** (`attendance_repository.dart`) y se sube al recuperar conexión (`connectivity_plus`), informando cuántos se sincronizaron, cuántos siguen pendientes y cuáles rechazó el servidor (p. ej. trimestre cerrado).
⚠️ El roadmap mencionaba Isar/SQLite; se implementó con almacenamiento clave-valor porque la cola es pequeña. Si preguntan por conflictos: el servidor es la autoridad y rechaza lo que ya no es válido.

**65. ¿Cómo enrutas por rol en la app?**
GoRouter decide tras el login/splash: panel de Docente, Padre, Estudiante o Portero; Director y Super Admin ven una pantalla que los dirige al panel web.

**66. ¿Cómo hiciste que funcione bien en cualquier celular?**
Tamaños relativos a la pantalla, animaciones baratas y verificación en pantallas chicas y grandes.

**67. ¿Cómo llegan las notificaciones push?**
El token FCM se guarda por sesión (`UserSession`, con expiración y revocación). La API encola el envío y Firebase lo entrega: faltas, retiros, notas publicadas, citaciones, dictamen y avisos de Dirección. No hay correo ni SMS de pago; lo urgente puede reforzarse por WhatsApp manual.

---

## 8. Calidad y pruebas

**68. ¿Cómo probaste el sistema?**
- Pruebas unitarias en la API (Jest) y en el panel (Vitest).
- **Integración real**: `mobile/integration_test/api_integration_test.dart`, 35 pruebas de la app contra la API, Postgres y Redis reales, con cuentas de prueba por rol.
- Permisos del Director: `api/src/auth/__tests__/director-abac-integration.spec.ts` (módulos permitidos y roles denegados).
- Suites centrales: 69/69 aprobadas.
- Datos de demo completos (una gestión entera) para pruebas de punta a punta.

**69. ⚠️ ¿Los scripts de certificación QA prueban de verdad?**
Sí. `npm run qa:certify:21-modules` (96 casos) y `npm run qa:certify:director` (42 casos) levantan la API completa sobre una base temporal y le hacen pedidos reales con la sesión de cada rol: 400 al borrar un rol fundacional, 409 al borrar un paralelo con estudiantes, 409 por choque de horario, 200 en la búsqueda por C.I. y 400 en el curso lleno, con cinco inscripciones a la vez por el último cupo. Las primeras versiones escribían los resultados a mano; se reescribieron. **Prueba de que comprueban de verdad:** encontraron un error real (un correo registrado con mayúsculas no podía ingresar).

**70. ¿Qué encontró la auditoría de integración?**
`docs/AUDITORIA_INTEGRACION.md` cruzó 165 endpoints contra las llamadas de los clientes: móvil sin desajustes; en el panel algunas rutas no coincidían (evaluación continua, prórrogas, Pre-SIE) y el módulo de salidas no exigía permisos. Lo de permisos y roles se corrigió (permisos de salidas, rol Portero, roles plantilla, sincronización no destructiva). Lección: hace falta una prueba de contrato automática.

**71. ¿Cómo pruebas un caso de concurrencia como el sobrecupo?**
Lanzando dos inscripciones en paralelo al curso con 34 inscritos: una debe pasar y la otra recibir 400 gracias al `FOR UPDATE`.

---

## 9. Despliegue e infraestructura

**72. ¿Dónde corre el sistema?**
Desarrollo: todo en un PC (API en el puerto 4000 escuchando en la red, Postgres y Redis locales, panel y landing con Vite/Astro, la app en celulares reales apuntando a la IP del PC). Demo en línea: API en Render Free, colas en Valkey Free, base en Neon Free, panel y landing en Cloudflare Workers, push con Firebase.

**73. ¿Qué limitaciones tienen los planes gratuitos?**
Render se duerme tras 15 min (hasta 1 min en despertar; por eso un cron del panel la mantiene despierta), los archivos generados se borran al reiniciar (carnets/PDF se descargan en el momento), Valkey 25 MB sin persistencia, Neon 1 GB. Para un colegio real se recomienda un servidor propio o VPS pequeño.

**74. ¿Cómo migras la base sin perder datos?**
`prisma migrate deploy` aplica las migraciones versionadas en orden; las migraciones son **aditivas** (p. ej. columnas `isSystem`, `isTemplate` en `Role`). Respaldo previo con `pg_dump`.

**75. ¿Tienes respaldos?**
Sí: `pg_dump -Fc` y restauración con `pg_restore` (los `.dump` de la demo). Recomendación para producción: respaldo diario automático fuera del servidor.

**76. ¿Cómo escalaría si lo usaran 10 colegios?**
La API es sin estado (JWT), así que se pueden poner varias instancias detrás de un balanceador; Redis compartido para las colas (la caché hoy es por instancia: habría que pasarla a Redis); pool de conexiones a Postgres (Neon pooler); el modelo ya tiene `Institution`, pero habría que reforzar el aislamiento por institución (multi-tenant) en cada consulta.

**77. ¿Por qué zona horaria fija?**
`TZ = America/La_Paz` en `main.ts`: las reglas de asistencia, el cron y los horarios no deben depender de la configuración del servidor (Render corre en UTC).

---

## 10. Negocio de la institución (para mostrar dominio del tema)

**78. ¿Qué pasa a las 14:00 si un docente no tomó lista?**
El cierre del turno mañana marca falta automática a los estudiantes sin registro **solo si ese día se pasó lista** en el colegio; durante el día, el vigilante de 15 min ya avisó al docente de los periodos pendientes. En feriados no corre.

**79. ¿Cómo justifica un padre una falta?**
Desde la app escribe la justificación (texto); Dirección la aprueba o rechaza en el panel y el padre recibe el resultado. Las licencias aprobadas cubren un rango de fechas.

**80. ¿Qué es el RUDE y cómo lo manejas?**
Registro Único de Estudiantes del MinEdu. El sistema guarda el expediente (datos personales, familiares, discapacidad/talentos normalizados) y permite actualizaciones de datos por formulario con aprobación.

**81. ¿Qué es una citación digital?**
Dirección registra una citación en el kárdex disciplinario; el padre la ve en la app y confirma recibo (acuse). Queda historial por trimestre.

**82. ¿Qué diferencia hay entre retiro por tutor, salida autónoma y pase temporal?**
Primaria: solo un tutor con `canPickUp` escanea y retira. Secundaria: puede salir sola si el padre lo autoriza (`allowsAutonomousDeparture`). Pase temporal: el padre autoriza a un tercero (abuela, tío) con un QR de un solo uso y vencimiento. Salida anticipada: retiro durante clases.

**83. ¿Qué hace el Portero?**
Solo desde la app: verifica el QR de salida, registra el retiro y ve el historial del día. No entra al panel web.

---

## 11. Preguntas "trampa" o de criterio

**84. ¿Cuál es la parte más compleja que programaste?**
Elige una que domines y prepárala a fondo. Buenas candidatas: el **cierre de gestión** (12 pasos, reglas de Primaria/Secundaria, paso de curso en transacción) o el **retiro seguro QR** (validación de vínculo, pases efímeros, push al otro progenitor).

**85. Si el servidor cae durante la salida, ¿cómo se retira a los niños?**
Hoy el procedimiento manual de la portería sigue siendo el respaldo (lista impresa). Mejora futura: caché en la app del portero de los vínculos autorizados del día.

**86. ¿El sistema reemplaza al SIE?**
No. El SIE es el sistema oficial; el nuestro gestiona el día a día y prepara los datos (Pre-SIE) para cargarlos sin errores. Los boletines del sistema son informativos.

**87. ¿Qué archivos se pueden subir y cómo se protegen?**
El certificado de una justificación, el documento de una citación, el respaldo de un cambio de nota (foto o PDF) y las fotos del colegio para la landing, hasta 5 MB cada archivo. Están prohibidas las fotos del rostro de estudiantes y familiares. La API comprueba el contenido, quita la ubicación GPS de las fotos y cifra el archivo (AES-256-GCM) antes de guardarlo. Los documentos no tienen enlace público: se abren con permiso y cada apertura queda en Auditoría. En local se guarda en una carpeta de la PC; en línea, en Neon Object Storage, con el mismo código. Las fotos de la landing sí son públicas, y Dirección confirma antes de subirlas que no se reconoce a nadie.

**88. ¿Qué tan seguro es poner datos de niños en la nube gratuita?**
La demo usa datos ficticios. En producción se recomienda el servidor del colegio o un proveedor con acuerdo de datos; igual, los datos sensibles van cifrados en la base y las conexiones son HTTPS/SSL.

**89. ¿Usaste inteligencia artificial para programar?**
Responde con honestidad según tu caso. Si la usaste, encuádrala como herramienta (como un IDE o Stack Overflow): tú definiste requisitos, arquitectura y reglas de negocio, revisaste y probaste cada cambio, y puedes explicar cualquier parte del código.

**90. ¿Cómo sabes que las notas calculadas son correctas?**
El cálculo está solo en el servidor (un único lugar), la Matriz Pre-SIE valida sumas y rangos con semáforo, y el docente ve el consolidado antes de cerrar el trimestre. Cerrar el trimestre bloquea los cambios; un cambio posterior requiere solicitud aprobada por Dirección.

**91. ¿Qué indicadores muestran que el sistema mejora algo?**
Prepara cifras propias si las tienes (tiempo de toma de lista: de minutos a ~10 s; tiempo de transcripción al SIE; salidas registradas con responsable: 3 783 en la demo frente a cero trazabilidad antes).

**92. ¿Qué pasa con los datos al terminar la gestión?**
No se borran: la gestión queda cerrada (solo lectura) y se crea la siguiente con los cursos y estudiantes promovidos. El historial (kárdex, boletines) sigue consultable.

**93. ¿Cómo manejas los errores para que el usuario entienda?**
Filtro global `AllExceptionsFilter`: todas las respuestas de error tienen el mismo formato con mensaje en español; las validaciones devuelven qué campo falló. Los códigos HTTP son correctos (400 regla, 403 permiso, 404, 409 conflicto como choque de horario).

**94. ¿Qué parte cambiarías primero si tuvieras un mes más?**
(1) Pruebas de contrato web↔API y los scripts QA reales; (2) tokens móviles solo cifrados; (3) escaneo de ingreso en portería.

---

## 12. Durante la demo

**95. ¿Puede tomar asistencia ahora mismo?**
Sí, la gestión 2026 está activa hasta el 31-dic. Hazlo **antes** del cierre: con el 3.er trimestre cerrado ya no se puede pasar lista.

**96. Muestre el cierre de gestión.**
Sigue el orden de `docs/GUIA_DEMO_DEFENSA.md` (pasos 4 a 12). Resultado esperado: 350 promovidos y 11 retenidos (Secundaria), 10 de Primaria promovidos con refuerzo.

**97. Recordatorios técnicos del día:**
- Abrir la API ~2 min antes (Render tarda en despertar).
- Login: 5 intentos por minuto; orden de cuentas Padre → Docente → Padre → Portero.
- Tras cada ensayo, restaurar `neon-listo-para-cierre-2026-12-16.dump`.

---

## Cifras para tener a mano

| Dato | Valor |
|---|---|
| Módulos de la API | ~35 |
| Modelos (tablas) Prisma | 45 |
| Migraciones | 41 |
| Endpoints auditados | 165 |
| Features del panel | ~30 |
| Pruebas de integración móvil ↔ API | 35 |
| Suites centrales | 69/69 |
| Demo: estudiantes / cursos | 361 / 12 |
| Demo: notas / salidas | 10 728 / 3 783 |
| Demo: resultado del dictamen | 350 promovidos, 11 retenidos |
| Access / refresh token | 15 min / 7 días |
| Cifrado | AES-256-GCM + índice ciego HMAC-SHA256 |
| Escala de notas | SER 10 + SABER 45 + HACER 40 + AUTO 5 = 100; aprueba con 51 |
