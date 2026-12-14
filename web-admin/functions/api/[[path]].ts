/**
 * Cloudflare Pages Function (alternativa a Workers): reenvía /api/* a la API en Render.
 * La lógica vive en worker/api-proxy.ts, compartida con el Worker (wrangler.jsonc).
 * Variable del proyecto en Pages: API_ORIGIN=https://<servicio>.onrender.com
 */
import { proxyToApi } from '../../worker/api-proxy'

interface Context {
  request: Request
  env: { API_ORIGIN?: string }
}

export const onRequest = ({ request, env }: Context): Promise<Response> => proxyToApi(request, env.API_ORIGIN)
