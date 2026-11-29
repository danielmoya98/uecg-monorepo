/**
 * Forma de los errores que devuelve la API (NestJS + ResponseInterceptor) a través de axios.
 * Sustituye a `error: any` en los manejadores: todo es opcional porque el error puede ser
 * de red (sin `response`), de validación (message como lista) o un Error común.
 */
export interface ApiError {
  message?: string
  code?: string
  isAxiosError?: boolean
  response?: {
    status?: number
    data?: {
      message?: string | string[]
      statusCode?: number
      error?: {
        code?: string
        message?: string
        details?: Array<{ field?: string; errors?: string[] }>
      }
    }
  }
}

/** Convierte un valor capturado (`catch`) en ApiError para leerlo sin `any`. */
export const asApiError = (caught: unknown): ApiError =>
  caught && typeof caught === 'object' ? (caught as ApiError) : { message: String(caught) }

/** Mensaje legible para el usuario: primer mensaje de la API o el texto por defecto. */
export function apiErrorMessage(caught: unknown, fallback: string): string {
  const e = asApiError(caught)
  const data = e.response?.data
  const m = data?.message ?? data?.error?.message
  if (Array.isArray(m)) return m[0] ?? fallback
  return m || fallback
}
