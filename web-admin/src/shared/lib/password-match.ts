import type { FieldStatusValue } from '@/shared/ui/field-status'

/** ✓ cuando la confirmación coincide con una contraseña ya válida. */
export const matchStatus = (password?: string, confirm?: string): FieldStatusValue | null =>
  password && password.length >= 6 && password === confirm ? { tone: 'ok', message: 'Las contraseñas coinciden' } : null
