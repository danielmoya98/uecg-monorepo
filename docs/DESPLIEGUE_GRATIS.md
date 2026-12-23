# Despliegue de demostración en planes gratis

Guía para tener el sistema completo en línea para la defensa, sin costo. El desarrollo sigue siendo local; esto es una copia en la nube para mostrar.

## Mapa

| Parte | Servicio | Dirección de ejemplo |
|---|---|---|
| API (NestJS) | Render · Web Service Free | `https://uecg-api.onrender.com` |
| Colas BullMQ | Render · Key Value Free (Valkey) | interna, solo la ve la API |
| Base de datos | Neon · Free (PostgreSQL) | — |
| Panel web | Cloudflare Workers (archivos estáticos) | `https://uecg-panel.<subdominio>.workers.dev` |
| Landing | Cloudflare Workers (archivos estáticos) | `https://uecg-landing.<subdominio>.workers.dev` |
| Avisos push | Firebase Cloud Messaging | — |
| Mantener despierta la API | Cron del Worker del panel | — |

```
Navegador ──► uecg-panel.workers.dev ──(/api/*, worker/)──► uecg-api.onrender.com ──► Neon
                                                                       │
App móvil ─────────────────────────────────────────────────────────────┘──► Valkey (colas)
```

**Por qué el panel reenvía `/api` en lugar de llamar directo a Render:** la sesión vive en cookies HttpOnly. Si el panel (`pages.dev`) llamara a otro dominio (`onrender.com`), esas cookies serían de terceros y Safari o Chrome en incógnito las bloquearían: el inicio de sesión fallaría. Con la función `web-admin/functions/api/[[path]].ts` todo sale del mismo dominio. La app móvil no usa cookies (token Bearer), así que llama directo a Render.

## Límites que importan

- **Render Free** se duerme tras 15 min sin visitas y tarda hasta 1 min en despertar; tiene 750 h/mes (alcanza para un servicio encendido todo el mes). Los archivos generados (ZIP de carnets, PDF de horarios) se borran al reiniciarse: se descargan en el momento.
- **Valkey Free**: 25 MB, sin persistencia. Las tareas terminadas se borran solas (`removeOnComplete`).
- **Neon Free**: 1 GB, 100 h de cómputo al mes, se duerme tras 5 min y despierta en menos de un segundo. No vence.
- **Cloudflare Pages Free**: 500 publicaciones al mes; las funciones, 100 000 peticiones al día.

## 1. Base de datos (Neon)

1. Crear el proyecto en neon.com (región `US East (N. Virginia)`, la misma que Render).
2. Copiar dos cadenas de conexión:
   - **Pooled** (el host tiene `-pooler`) → `DATABASE_URL`.
   - **Direct** (sin `-pooler`) → `DIRECT_URL` (la usan las migraciones).
   Ambas con `?sslmode=require`.
3. **Datos para la demostración** (opcional, recomendado): copiar la base local.
   ```powershell
   pg_dump -Fc -d "postgresql://postgres:postgres@localhost:5432/uecg_db" -f uecg.dump
   ```
   ```powershell
   pg_restore --no-owner --no-acl -d "<DIRECT_URL de Neon>" uecg.dump
   ```
   **Importante:** los datos personales (CI, etc.) están cifrados con `ENCRYPTION_KEY`. Si se copia la base local, en Render hay que poner **la misma** `ENCRYPTION_KEY` del `api/.env` local; con otra clave no se podrán leer.
   Los certificados no van en `uecg.dump`: en local están en la carpeta `api/storage`. Sin copiarlos, esas justificaciones se ven, pero su archivo aparece como no disponible.
   Sin copia: la base queda vacía y la API aplica las migraciones al arrancar; se entra por el asistente de configuración inicial.

## 2. API y colas (Render)

1. En render.com: **New → Blueprint**, elegir el repositorio y la rama. Render lee `render.yaml` y crea `uecg-api` y `uecg-redis`.
2. Completar las variables marcadas como `sync: false`:

| Variable | Valor |
|---|---|
| `DATABASE_URL` | Pooled de Neon |
| `DIRECT_URL` | Direct de Neon |
| `ENCRYPTION_KEY` | La del `api/.env` local si se copió la base; si no, una nueva (`openssl rand -hex 32`) |
| `QR_SECRET` | La del `api/.env` local si se copió la base (los carnets emitidos se firmaron con ella); si no, una nueva (`openssl rand -hex 32`). Sin ella no se generan carnets |
| `FRONTEND_URL` | `https://uecg-panel.pages.dev` (enlaces del formulario RUDE y CORS) |
| `APP_URL` | `https://uecg-api.onrender.com` |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | De la cuenta de servicio de Firebase (la clave con sus `\n`) |
| `LANDING_DEPLOY_HOOK_URL` | Se completa en el paso 4 |
| `FILES_DRIVER` | `neon` (el disco de Render gratis se borra al reiniciar) |
| `FILES_BUCKET` | Nombre del bucket **privado** creado en Neon → Object Storage |
| `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Los entrega Neon para esa rama |

   `JWT_SECRET` y `JWT_REFRESH_SECRET` los genera Render. `REDIS_URL` se conecta sola a `uecg-redis`.
3. Desplegar. Comprobar `https://uecg-api.onrender.com/api/v1` → `{"status":"UP"}`.

El build usa `npm ci --include=dev && npm run build` (Nest CLI y Prisma son dependencias de desarrollo) y arranca con `npx prisma migrate deploy && npm run start:prod`.

## 3. Panel web (Cloudflare Workers)

El panel se publica como **Worker con archivos estáticos** (`web-admin/wrangler.jsonc`): el Worker (`web-admin/worker/index.ts`) reenvía `/api/*` a Render y sirve el resto desde `dist`, con `index.html` para las rutas del panel.

1. Cloudflare → **Workers & Pages → Create → Import a repository**, elegir el repositorio.
2. Configuración del build:
   - Project name: `uecg-panel` (debe coincidir con `name` en `wrangler.jsonc`)
   - Production branch: `develop`
   - Root directory (Advanced): `web-admin`
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
3. **Build variables** (Settings → Build → Variables and secrets), se usan al compilar:

| Variable | Valor |
|---|---|
| `VITE_API_URL` | `/api/v1` |
| `VITE_LANDING_URL` | dirección de la landing |
| `NODE_VERSION` | `24` |

   `API_ORIGIN` (la dirección de Render) ya viene en `wrangler.jsonc` → `vars`; si el servicio de Render tiene otro nombre, cambiarla ahí.
4. La dirección pública queda en **Settings → Domains & Routes** como `https://uecg-panel.<subdominio>.workers.dev` (`workers_dev: true`). Ponerla en Render como `FRONTEND_URL`.

Alternativa con Cloudflare Pages: la misma lógica está en `web-admin/functions/api/[[path]].ts`; en ese caso `API_ORIGIN` va en las variables del proyecto de Pages.

## 4. Landing (Cloudflare Workers, solo archivos estáticos)

1. **Workers & Pages → Create → Import a repository**, mismo repositorio, nombre `uecg-landing` (igual que `name` en `landing/wrangler.jsonc`).
   - Root directory: `landing` · Build command: `npm run build` · Deploy command: `npx wrangler deploy` · rama `develop`.
2. Build variables: `PUBLIC_API_URL=https://uecg-api.onrender.com/api/v1`, `NODE_VERSION=24`, `PUBLIC_MAPBOX_TOKEN` (opcional; sin él se muestra el enlace a Google Maps).
3. Dirección: `https://uecg-landing.<subdominio>.workers.dev`. Ponerla en la landing como `PUBLIC_SITE_URL` (variable de build): con ella salen la dirección oficial, el `sitemap.xml` y la imagen al compartir el enlace. Ponerla también en el panel como `VITE_LANDING_URL` (variable de build) y volver a desplegar el panel.
4. La landing toma el contenido del módulo «Sitio web» **al construirse**. Para que los cambios del panel se publiquen solos, crear un deploy hook del build de la landing (si la cuenta lo ofrece en Settings → Build) y pegarlo en Render como `LANDING_DEPLOY_HOOK_URL`: al guardar una sección la API espera 60 s (agrupa varios guardados) y pide una nueva publicación. Sin hook, volver a ejecutar el build a mano desde **Deployments**.
   - **Google:** en [Search Console](https://search.google.com/search-console) agregar la dirección como propiedad y enviar `sitemap.xml`. Para salir en Google Maps, el colegio debe reclamar su ficha en Google Business Profile.
   - Al construir, la landing espera hasta 90 s a que la API despierte; si no responde, usa el contenido de `site.ts`.
   - Las fotos subidas desde el panel se descargan de la API al construirse y quedan dentro de la landing: una visita no gasta la transferencia de Neon. Sin deploy hook, una foto nueva o eliminada se refleja recién en la siguiente construcción.

## 5. Mantener despierta la API

El Worker del panel tiene un cron (`triggers.crons` en `web-admin/wrangler.jsonc`) que llama a `GET /api/v1` **cada 10 minutos**: la API no se duerme, corren los procesos programados (asistencia, avisos) y no hay esperas de un minuto. Encendida todo el mes usa ~744 de las 750 h gratis. Se ve en el Worker → **Settings → Trigger events**; los resultados, en **Observability** (`keep-alive API: 200`).

## 6. App móvil

```powershell
Copy-Item mobile/env/demo.example.json mobile/env/demo.json
```
Ajustar `API_URL` si el servicio tiene otro nombre y compilar:
```powershell
flutter build apk --release --dart-define-from-file=env/demo.json
```

## Tiempo real (SSE) en línea

El panel recibe avisos por una conexión SSE (`/api/v1/realtime/events`) que pasa por Cloudflare y Render. Se puede cortar al reiniciarse Render, al publicar una versión nueva o si un proxy la deja colgada. El cliente (`web-admin/src/features/identity/providers/socket-provider.tsx`) se recupera solo:

| Situación | Qué hace el panel |
|---|---|
| Corte breve de red | El navegador reintenta solo |
| El servidor cierra (reinicio, token vencido) | Renueva la sesión y reconecta con espera creciente (2 s → 30 s máx.) |
| Conexión abierta pero muda 45 s (sin los latidos de cada 15 s) | La da por muerta y abre otra |
| Pestaña oculta | Suelta la conexión a los 10 s y la reabre al volver |
| Recupera la red o vuelve a la pestaña | Reconecta en el acto |
| Tras cualquier reconexión | Emite `sse-reconnected` y se recargan los avisos que pudieron perderse |

Los avisos del celular van por Firebase (push), no por SSE.

## Antes de presentar

- [ ] Abrir el panel y la API 10 minutos antes (cron del Worker activo).
- [ ] Entrar con cada rol de la demostración y comprobar el tablero.
- [ ] Probar en el celular: inicio de sesión, aviso push y escaneo QR.
- [ ] Tener a mano la grabación o capturas por si falla la red del lugar.

## Limitaciones

- La demostración depende del internet del lugar y de los planes gratuitos (Render puede reiniciar el servicio en cualquier momento; el panel se reconecta solo).
- `TRUST_PROXY=true` toma la IP del encabezado `X-Forwarded-For`: suficiente para la demostración, no para producción.
- Para una puesta en marcha real del colegio ver la propuesta de la sección 5.4 del documento (servidor propio y respaldos).
