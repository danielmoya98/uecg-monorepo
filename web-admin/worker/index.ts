/**
 * Worker del panel en Cloudflare: /api/* va a la API de Render; el resto son los
 * archivos de Vite (dist), con index.html para las rutas del panel (SPA).
 * Configuración: web-admin/wrangler.jsonc · Guía: docs/DESPLIEGUE_GRATIS.md
 */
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
}
