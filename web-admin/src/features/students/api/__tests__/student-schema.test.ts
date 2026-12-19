import { describe, expect, it } from 'vitest'
import { RUDE_DEFAULTS, RUDE_STEP_FIELDS, rudeSchema, stepWithError, type RudeFormValues } from '../student.schema'

const errorsOf = (patch: Partial<RudeFormValues>) => {
  const r = rudeSchema.safeParse({ ...RUDE_DEFAULTS, ...patch })
  return Object.fromEntries((r.error?.issues ?? []).map((i) => [i.path.join('.'), i.message]))
}

describe('rudeSchema', () => {
  it('los obligatorios que dependen de otra respuesta salen desde el primer paso', () => {
    const errors = errorsOf({ hasDisability: true, hasAutism: true })
    expect(errors).toMatchObject({
      names: 'Obligatorio',
      birthDepartment: 'Obligatorio',
      disabilityCode: 'Ingrese Nro de Carnet',
      autismType: 'Seleccione TEA',
    })
    for (const key of ['birthDepartment', 'disabilityCode', 'disabilityType', 'autismType']) {
      expect(RUDE_STEP_FIELDS[1]).toContain(key)
    }
  })

  it('un campo sin definir dice «Obligatorio», no un mensaje en inglés', () => {
    expect(errorsOf({ street: undefined }).street).toBe('Obligatorio')
  })

  it('revisa el formato de CI, teléfonos, nombres y fecha', () => {
    const bad = errorsOf({ ci: '12', cellphone: 'abc', names: 'Ana 2', birthDate: '2999-01-01' })
    expect(bad.ci).toMatch(/4 a 20/)
    expect(bad.cellphone).toMatch(/teléfono/)
    expect(bad.names).toMatch(/letras/)
    expect(bad.birthDate).toMatch(/futura/)
    const good = errorsOf({ ci: '1234567-1A LP', cellphone: '+591 76543210', names: "María D'Ángelo", birthDate: '2015-05-20' })
    for (const key of ['ci', 'cellphone', 'names', 'birthDate']) expect(good).not.toHaveProperty(key)
  })

  it('stepWithError lleva al primer paso con un error', () => {
    expect(stepWithError({ classroomId: {}, street: {} })).toBe(2)
    expect(stepWithError({})).toBeNull()
  })
})
