import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { api } from '../client'

const original = api.defaults.adapter

/** `/notas` pide renovar la primera vez; `/auth/refresh` responde con `status` (0 = sin red). */
function serve(status: number) {
  let renewed = false
  const calls: string[] = []
  api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    calls.push(config.url!)
    const isRefresh = config.url === '/auth/refresh'
    const code = isRefresh ? status : renewed ? 200 : 401
    if (code === 0) throw new AxiosError('Network Error', 'ERR_NETWORK', config)
    const response = { status: code, data: { ok: true }, statusText: '', headers: {}, config }
    if (code >= 400) throw new AxiosError('x', 'ERR', config, null, response)
    if (isRefresh) renewed = true
    return response
  }
  return calls
}

describe('renovación de la sesión', () => {
  beforeEach(() => localStorage.setItem('uecg_user', '{}'))
  afterEach(() => {
    api.defaults.adapter = original
    localStorage.clear()
  })

  it('varias peticiones a la vez renuevan una sola vez', async () => {
    const calls = serve(200)
    await Promise.all([api.get('/notas'), api.get('/notas')])
    expect(calls.filter((u) => u === '/auth/refresh')).toHaveLength(1)
  })

  it.each([0, 500, 429])('un fallo %s al renovar no cierra la cuenta', async (status) => {
    serve(status)
    await expect(api.get('/notas')).rejects.toBeTruthy()
    expect(localStorage.getItem('uecg_user')).toBe('{}')
  })

  it.each([401, 403])('un rechazo %s de la API sí la cierra', async (status) => {
    serve(status)
    await expect(api.get('/notas')).rejects.toBeTruthy()
    expect(localStorage.getItem('uecg_user')).toBeNull()
  })
})
