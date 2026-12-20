/**
 * Forma de los errores que devuelve la API (NestJS + AllExceptionsFilter) a través de axios:
 * `{ success: false, error: { code, message, details?, reference? } }`.
 * Todo es opcional porque el error puede ser de red (sin `response`), de validación,
 * una descarga (Blob) o un Error común.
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
        reference?: string
        details?: Array<{ field?: string; errors?: string[] }>
      }
    }
  }
}

/** Convierte un valor capturado (`catch`) en ApiError para leerlo sin `any`. */
export const asApiError = (caught: unknown): ApiError =>
  caught && typeof caught === 'object' ? (caught as ApiError) : { message: String(caught) }

export const NETWORK_MESSAGE = 'No hay conexión con el servidor. Revisa que esté encendido y vuelve a intentarlo.'
export const TIMEOUT_MESSAGE = 'El servidor tardó demasiado en responder. Intenta de nuevo en un momento.'

const STATUS_MESSAGES: Record<number, string> = {
  401: 'Tu sesión expiró. Vuelve a iniciar sesión.',
  403: 'No tienes permiso para realizar esta acción.',
  413: 'El archivo o el contenido enviado es demasiado grande.',
  429: 'Hiciste demasiados intentos seguidos. Espera un momento y vuelve a intentarlo.',
}

/** Textos técnicos o en inglés (axios, NestJS, Prisma) que nunca se muestran. */
const TECHNICAL =
  /request failed with status code|network error|timeout of \d+ms|^(unauthorized|forbidden( resource)?|not found|bad request|conflict|internal server error|too many requests)$|throttlerexception|^cannot (get|post|put|patch|delete) |unexpected (token|end of json)|in json at position|prisma|invocation|econn|status code \d+|is expected\)?$|^error de base de datos \(/i

export const isTechnicalMessage = (m: unknown): boolean =>
  typeof m !== 'string' || !m.trim() || TECHNICAL.test(m.trim())

const firstText = (m: unknown): string | undefined => {
  const v = Array.isArray(m) ? m[0] : m
  return typeof v === 'string' && !isTechnicalMessage(v) ? v.trim() : undefined
}

/**
 * Mensaje claro para el usuario a partir de cualquier error capturado:
 *  1. el mensaje de la API (ya escrito para el usuario) o el primer detalle de validación;
 *  2. si no hay o es técnico: sin conexión, tiempo agotado, sesión, permisos, límite de intentos;
 *  3. si no: el texto de la pantalla (`fallback`), con el código de referencia en los 5xx.
 * Nunca devuelve textos técnicos como "Request failed with status code 500".
 */
export function apiErrorMessage(caught: unknown, fallback: string): string {
  const e = asApiError(caught)

  const status = e.response?.status
  const data = e.response?.data
  const apiError = data?.error

  const fromApi =
    firstText(apiError?.message) ??
    firstText(apiError?.details?.find((d) => d.errors?.length)?.errors?.[0]) ??
    firstText(data?.message)

  if (fromApi && !(status && status >= 500)) return fromApi
  if (status && status >= 500 && fromApi) {
    // El texto genérico de la API dice menos que el de la pantalla ("No se pudo cerrar el trimestre").
    const generic = fromApi.startsWith('Ocurrió un problema interno')
    return withReference(generic && fallback ? fallback : fromApi, apiError?.reference)
  }

  if (!e.response) {
    if (e.code === 'ECONNABORTED' || e.code === 'ETIMEDOUT') return TIMEOUT_MESSAGE
    if (e.isAxiosError || e.code === 'ERR_NETWORK') return NETWORK_MESSAGE
    // Un Error del propio frontend puede ser técnico ("Cannot read properties…"): texto de la pantalla.
    return fallback
  }

  if (status && STATUS_MESSAGES[status]) return STATUS_MESSAGES[status]
  if (status && status >= 500) return withReference(fallback, apiError?.reference)
  return fallback
}

function withReference(message: string, reference?: string): string {
  if (!message || !reference || message.includes(reference)) return message
  const sep = /[.!?]$/.test(message) ? ' ' : '. '
  return `${message}${sep}Si se repite, informa el código ${reference}.`
}

/**
 * En las descargas (`responseType: 'blob'`) el cuerpo del error llega como Blob:
 * lo convierte a JSON para que `apiErrorMessage` pueda leerlo.
 */
export async function parseBlobErrorBody(caught: unknown): Promise<void> {
  const res = asApiError(caught).response as { data?: unknown } | undefined
  if (!res || !(res.data instanceof Blob)) return
  try {
    res.data = JSON.parse(await res.data.text())
  } catch {
    res.data = undefined
  }
}
