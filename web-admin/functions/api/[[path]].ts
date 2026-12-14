/**
 * Cloudflare Pages Function: reenvía /api/* del panel a la API en Render.
 *
 * El navegador solo habla con el dominio del panel, así que las cookies de sesión
 * (HttpOnly) son de primera parte: funcionan en incógnito y en Safari, que bloquean
 * las cookies de terceros. La respuesta se devuelve en streaming, sin esperar a que
 * termine, para que el canal de tiempo real (SSE) siga abierto.
 *
 * Variable del proyecto en Cloudflare Pages: API_ORIGIN=https://<servicio>.onrender.com
 * Guía: docs/DESPLIEGUE_GRATIS.md
 */
interface Env {
  API_ORIGIN?: string
}

interface Context {
  request: Request
  env: Env
}

/** Cabeceras que no se reenvían: las fija el propio fetch o identifican al salto anterior. */
const DROP_REQUEST_HEADERS = ['host', 'cf-connecting-ip', 'cf-ipcountry', 'cf-ray', 'cf-visitor', 'x-forwarded-for', 'x-real-ip']

export const onRequest = async ({ request, env }: Context): Promise<Response> => {
  const origin = env.API_ORIGIN?.replace(/\/+$/, '')
  if (!origin) {
    return new Response('API_ORIGIN no está configurado en Cloudflare Pages.', { status: 500 })
  }

  const incoming = new URL(request.url)
  const target = `${origin}${incoming.pathname}${incoming.search}`

  const headers = new Headers(request.headers)
  for (const h of DROP_REQUEST_HEADERS) headers.delete(h)
  // La IP real del usuario, para el límite de intentos de inicio de sesión de la API.
  const clientIp = request.headers.get('cf-connecting-ip')
  if (clientIp) headers.set('x-forwarded-for', clientIp)
  headers.set('x-forwarded-proto', 'https')
  headers.set('x-forwarded-host', incoming.host)

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
  // duplex: el estándar lo exige al enviar un cuerpo en streaming (Workers lo ignora).
  const init: RequestInit & { duplex?: 'half' } = {
    method: request.method,
    headers,
    body: hasBody ? request.body : undefined,
    redirect: 'manual',
    ...(hasBody ? { duplex: 'half' } : {}),
  }
  const upstream = await fetch(target, init)

  // Mismo estado, cabeceras (incluidas las Set-Cookie) y cuerpo en streaming.
  const response = new Response(upstream.body, upstream)
  if ((upstream.headers.get('content-type') ?? '').includes('text/event-stream')) {
    response.headers.set('cache-control', 'no-cache, no-transform')
  }
  return response
}
