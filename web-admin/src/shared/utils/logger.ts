/* eslint-disable no-console -- único punto autorizado para escribir en la consola */

/**
 * Registro de diagnóstico. En desarrollo escribe en la consola como siempre; en el
 * build de producción no escribe nada, para no exponer respuestas de la API (datos
 * de estudiantes, mensajes internos) en la consola del navegador de cada equipo.
 */
const enabled = import.meta.env.DEV

export const logger = {
  debug: (...args: unknown[]) => {
    if (enabled) console.debug(...args)
  },
  warn: (...args: unknown[]) => {
    if (enabled) console.warn(...args)
  },
  error: (...args: unknown[]) => {
    if (enabled) console.error(...args)
  },
}
