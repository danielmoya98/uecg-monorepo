import { describe, it, expect } from 'vitest'
import { setupWizardSchema } from '../schemas/setup-wizard.schema'

const fullNameField = setupWizardSchema.shape.fullName

describe('setupWizardSchema · nombre del director', () => {
  it('acepta letras con tildes, eñes, espacios y puntos (p. ej. «LIC.»)', () => {
    expect(fullNameField.safeParse('LIC. JULIETA PEÑA ÁLVAREZ').success).toBe(true)
  })

  it('rechaza números y símbolos', () => {
    expect(fullNameField.safeParse('JUAN 2').success).toBe(false)
    expect(fullNameField.safeParse('ANA@PEREZ').success).toBe(false)
  })
})
