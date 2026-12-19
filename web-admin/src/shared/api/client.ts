import axios, { type InternalAxiosRequestConfig } from 'axios'
import { SLOW_MS, isNetworkFailure, useConnection } from './connection.store'
import { apiErrorMessage, parseBlobErrorBody } from './api-error'

export const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    'http://localhost:4000/api/v1',

  headers: {
    'Content-Type': 'application/json',
  },

  withCredentials: true,
  timeout: 45000,
})

// Seguimiento de conexión (ejecución 100 % local): las peticiones que tardan más de SLOW_MS
// encienden el aviso «el servidor tarda», y las que no obtienen respuesta, el de «sin conexión».
type TrackedConfig = InternalAxiosRequestConfig & { _slowTimer?: ReturnType<typeof setTimeout>; _slow?: boolean }

const endTracking = (config?: TrackedConfig) => {
  if (!config) return
  if (config._slowTimer) clearTimeout(config._slowTimer)
  if (config._slow) {
    config._slow = false
    useConnection.getState().slowEnd()
  }
}

api.interceptors.request.use((config: TrackedConfig) => {
  config._slowTimer = setTimeout(() => {
    config._slow = true
    useConnection.getState().slowStart()
  }, SLOW_MS)
  return config
})

let isRefreshing = false

let failedQueue: Array<{
  resolve: (value?: unknown) => void
  reject: (reason?: unknown) => void
}> = []

const processQueue = (
  error: unknown,
  token: string | null = null,
) => {
  failedQueue.forEach((promise) => {
    if (error) {
      promise.reject(error)
    } else {
      promise.resolve(token)
    }
  })

  failedQueue = []
}

const kickUserOut = () => {
  localStorage.removeItem('uecg_user')

  document.cookie =
    'uecg_is_logged_in=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT'

  if (
    window.location.pathname !== '/' &&
    window.location.pathname !== '/login'
  ) {
    window.location.href = '/'
  }
}

api.interceptors.response.use(
  (response) => {
    endTracking(response.config as TrackedConfig)
    useConnection.getState().markOnline()

    // Si la respuesta NestJS tiene un wrapper .data.data, lo desempaquetamos centralizadamente
    if (response.data && response.data.data !== undefined) {
      // Solo preservamos la estructura si hay metadata de paginación real (ej. total, totalPages, page, limit)
      const hasPagination =
        response.data.meta !== undefined &&
        (response.data.meta.total !== undefined ||
          response.data.meta.totalPages !== undefined ||
          response.data.meta.page !== undefined ||
          response.data.meta.limit !== undefined);

      if (hasPagination) {
        response.data = { data: response.data.data, meta: response.data.meta };
      } else {
        response.data = response.data.data;
      }
    }
    return response;
  },


  async (error) => {
    endTracking(error.config as TrackedConfig)
    if (isNetworkFailure(error)) useConnection.getState().markOffline()
    else useConnection.getState().markOnline()
    const originalRequest = error.config

    if (
      error.response?.status === 401 &&
      !originalRequest._retry
    ) {
      if (originalRequest.url === '/auth/refresh') {
        kickUserOut()

        return Promise.reject(error)
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve,
            reject,
          })
        })
          .then(() => api(originalRequest))
          .catch((err) => Promise.reject(err))
      }

      originalRequest._retry = true

      isRefreshing = true

      try {
        await api.post('/auth/refresh')

        processQueue(null)

        return api(originalRequest)
      } catch (refreshError) {
        processQueue(refreshError)

        // Solo si la API rechazó la sesión: un corte de red o un error del servidor
        // no cierran la cuenta, y la próxima petición vuelve a intentar.
        const status = (refreshError as { response?: { status?: number } }).response?.status
        if (status === 401 || status === 403) kickUserOut()

        return Promise.reject(refreshError)
      } finally {
        isRefreshing = false
      }
    }

    return Promise.reject(await normalizeError(error))
  },
)

/**
 * Deja el error listo para mostrarlo: el mensaje claro de la API (o el de conexión,
 * permisos, etc.) queda en `error.message` y en `response.data.message`, que es donde
 * lo leen muchas pantallas. Así nunca llega al usuario un texto técnico de axios.
 */
async function normalizeError(error: unknown): Promise<unknown> {
  const e = error as { name?: string; code?: string; message?: string; response?: { data?: unknown } }
  if (!e || typeof e !== 'object' || e.code === 'ERR_CANCELED' || e.name === 'CanceledError') return error
  await parseBlobErrorBody(error)
  const friendly = apiErrorMessage(error, '')
  if (friendly) {
    e.message = friendly
    const data = e.response?.data
    // Un 500 genérico no pisa el texto propio de cada pantalla (su `fallback`).
    const generic = friendly.startsWith('Ocurrió un problema interno')
    if (!generic && data && typeof data === 'object') (data as { message?: unknown }).message = friendly
  } else {
    e.message = 'No se pudo completar la operación.'
  }
  return error
}
