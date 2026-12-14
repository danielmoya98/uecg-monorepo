/**
 * Worker del panel en Cloudflare: /api/* va a la API de Render; el resto son los
 * archivos de Vite (dist), con index.html para las rutas del panel (SPA).
 * Cada 10 minutos (cron de wrangler.jsonc) llama a la API para que Render no la duerma.
 * Configuración: web-admin/wrangler.jsonc · Guía: docs/DESPLIEGUE_GRATIS.md
 */
/* eslint-disable no-console -- los logs del Worker se ven en Cloudflare (observability) */
import { proxyToApi } from './api-proxy'

interface Env {
  API_ORIGIN?: string
  ASSETS: { fetch(request: Request): Promise<Response> }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url)
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      return proxyToApi(request, env.API_ORIGIN)
    }
    return env.ASSETS.fetch(request)
  },

  /** Mantiene despierta la API (Render la duerme tras 15 min sin tráfico). */
  async scheduled(_controller: unknown, env: Env): Promise<void> {
    const origin = env.API_ORIGIN?.replace(/\/+$/, '')
    if (!origin) return
    try {
      const res = await fetch(`${origin}/api/v1`, { signal: AbortSignal.timeout(90_000) })
      console.log(`keep-alive API: ${res.status}`)
    } catch (error) {
      console.warn('keep-alive API sin respuesta', error)
    }
  },
}
