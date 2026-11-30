import { describe, it, expect } from 'vitest'
import { buildProposed, snapshotToForm } from '../lib/rude-update-form'

const snapshot = {
  names: 'JUAN',
  hasDisability: 'SI',
  water: '',
  internetAccess: 'DOMICILIO, CELULAR',
  guardians: [{ relationship: 'MADRE', ci: '123', names: 'ANA' }],
}

describe('rude-update-form', () => {
  it('snapshotToForm convierte SI/NO en casillas y texto en listas', () => {
    const v = snapshotToForm(snapshot) as unknown as Record<string, unknown>
    expect(v.hasDisability).toBe(true)
    expect(v.water).toBe(false)
    expect(v.electricity).toBe(false)
    expect(v.internetAccess).toEqual(['DOMICILIO', 'CELULAR'])
    expect(v.talentSpecifics).toEqual([])
    expect((v.guardians as Record<string, string>[])[0]).toMatchObject({ ci: '123', kinship: '' })
  })

  it('sin cambios devuelve null', () => {
    expect(buildProposed(snapshotToForm(snapshot), snapshotToForm(snapshot))).toBeNull()
  })

  it('solo manda lo modificado: casillas como SI/NO y listas como arreglo', () => {
    const current = snapshotToForm(snapshot) as unknown as Record<string, unknown>
    current.water = true
    current.internetAccess = ['CELULAR', 'DOMICILIO'] // mismo contenido, otro orden
    current.workShift = ['MAÑANA']
    const out = buildProposed(snapshotToForm(snapshot), current as never)
    expect(out).toEqual({ water: 'SI', workShift: ['MAÑANA'] })
  })

  it('manda todos los tutores con datos si alguno cambió, sin filas vacías', () => {
    const current = snapshotToForm(snapshot) as unknown as { guardians: Record<string, string>[] }
    current.guardians[0].phone = '71234567'
    current.guardians.push({ relationship: 'PADRE' })
    const out = buildProposed(snapshotToForm(snapshot), current as never)
    expect(out?.guardians).toHaveLength(1)
    expect(out?.guardians?.[0]).toMatchObject({ ci: '123', phone: '71234567' })
  })
})

describe('rude-update-form con campos tocados', () => {
  it('ignora valores que no tocó la familia (p. ej. la 1.ª opción de un select)', () => {
    const current = snapshotToForm(snapshot) as unknown as Record<string, unknown>
    current.gender = 'MASCULINO' // tomado del DOM, no elegido
    current.names = 'JUAN CARLOS'
    const out = buildProposed(snapshotToForm(snapshot), current as never, new Set(['names']))
    expect(out).toEqual({ names: 'JUAN CARLOS' })
  })
})
