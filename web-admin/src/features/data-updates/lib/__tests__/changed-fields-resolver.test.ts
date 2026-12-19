import { describe, expect, it } from 'vitest'
import { RUDE_DEFAULTS, type RudeFormValues } from '@/features/students/api/student.schema'
import { changedFieldsResolver } from '../changed-fields-resolver'

const initial: RudeFormValues = { ...RUDE_DEFAULTS, cellphone: '76543210', street: '' }
const run = async (patch: Partial<RudeFormValues>) =>
  (await changedFieldsResolver({ ...initial, ...patch }, { initial }, { fields: {}, shouldUseNativeValidation: false })).errors

describe('changedFieldsResolver', () => {
  it('no reclama lo que ya faltaba en el expediente ni lo que se deja en blanco', async () => {
    expect(await run({})).toEqual({})
    expect(await run({ cellphone: '' })).toEqual({})
  })

  it('revisa el formato de lo que la familia cambió', async () => {
    expect((await run({ cellphone: 'no tengo' })).cellphone?.message).toMatch(/teléfono/)
  })

  it('un tutor agregado sí debe estar completo', async () => {
    const errors = await run({
      guardians: [...initial.guardians, { relationship: 'MADRE', ci: '', names: '', lastNamePaterno: '', phone: '' }],
    })
    expect(errors.guardians?.[0]).toBeUndefined()
    expect(errors.guardians?.[1]?.ci?.message).toBe('Obligatorio')
  })
})
