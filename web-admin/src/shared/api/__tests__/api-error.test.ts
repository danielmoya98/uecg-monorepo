import { describe, expect, it } from 'vitest'
import { NETWORK_MESSAGE, TIMEOUT_MESSAGE, apiErrorMessage, isTechnicalMessage, parseBlobErrorBody } from '../api-error'

const http = (status: number, error?: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  isAxiosError: true,
  message: `Request failed with status code ${status}`,
  response: { status, data: { success: false, ...(error ? { error } : {}), ...extra } },
})

describe('apiErrorMessage', () => {
  it('muestra el mensaje que explica la API', () => {
    expect(apiErrorMessage(http(409, { message: 'El curso ya tiene docente asignado.' }), 'x')).toBe(
      'El curso ya tiene docente asignado.',
    )
  })

  it('en validación usa el primer detalle si el mensaje no sirve', () => {
    const err = http(400, { message: 'Forbidden resource', details: [{ field: 'email', errors: ['El correo es obligatorio'] }] })
    expect(apiErrorMessage(err, 'x')).toBe('El correo es obligatorio')
  })

  it('lee el formato antiguo { message: [...] }', () => {
    expect(apiErrorMessage(http(400, undefined, { message: ['Falta el curso'] }), 'x')).toBe('Falta el curso')
  })

  it('sin conexión y tiempo agotado', () => {
    expect(apiErrorMessage({ isAxiosError: true, code: 'ERR_NETWORK', message: 'Network Error' }, 'x')).toBe(NETWORK_MESSAGE)
    expect(apiErrorMessage({ isAxiosError: true, code: 'ECONNABORTED', message: 'timeout of 45000ms exceeded' }, 'x')).toBe(
      TIMEOUT_MESSAGE,
    )
  })

  it('nunca muestra textos técnicos', () => {
    expect(apiErrorMessage(http(403, { message: 'Forbidden resource' }), 'x')).toBe('No tienes permiso para realizar esta acción.')
    expect(apiErrorMessage(http(404, { message: 'Cannot GET /api/v1/x' }), 'No se encontró el curso.')).toBe('No se encontró el curso.')
    expect(apiErrorMessage(http(400), 'No se pudo guardar.')).toBe('No se pudo guardar.')
  })

  it('en un 500 genérico prefiere el texto de la pantalla y agrega la referencia', () => {
    const err = http(500, { message: 'Ocurrió un problema interno. Intenta de nuevo en unos minutos.', reference: 'A1B2C3' })
    expect(apiErrorMessage(err, 'No se pudo cerrar el trimestre.')).toBe(
      'No se pudo cerrar el trimestre. Si se repite, informa el código A1B2C3.',
    )
    expect(apiErrorMessage(err, '')).toBe(
      'Ocurrió un problema interno. Intenta de nuevo en unos minutos. Si se repite, informa el código A1B2C3.',
    )
  })

  it('un Error del frontend (posiblemente técnico) muestra el texto de la pantalla', () => {
    expect(apiErrorMessage(new TypeError("Cannot read properties of undefined (reading 'id')"), 'No se pudo guardar.')).toBe(
      'No se pudo guardar.',
    )
  })

  it('detecta textos técnicos', () => {
    expect(isTechnicalMessage('Request failed with status code 500')).toBe(true)
    expect(isTechnicalMessage('No dictas materias en este curso.')).toBe(false)
  })
})

describe('parseBlobErrorBody', () => {
  it('convierte el cuerpo Blob de una descarga fallida', async () => {
    const body = JSON.stringify({ success: false, error: { message: 'El resumen anual necesita notas de los 3 trimestres.' } })
    const err = { isAxiosError: true, response: { status: 400, data: new Blob([body], { type: 'application/json' }) } }
    await parseBlobErrorBody(err)
    expect(apiErrorMessage(err, 'x')).toBe('El resumen anual necesita notas de los 3 trimestres.')
  })
})
