import * as z from 'zod'

export const userSchema = z.object({
  fullName: z
    .string()
    .min(3, 'El nombre debe tener al menos 3 caracteres.')
    .max(50, 'El nombre no puede exceder 50 caracteres.')
    .regex(/^[A-Za-zñÑáéíóúÁÉÍÓÚ_ ]+$/, 'Solo se permiten letras y espacios.'),
  role: z.enum([
    'SUPER_ADMIN',
    'DIRECTOR',
    'SECRETARIA',
    'REGENTE',
    'DOCENTE',
    'ESTUDIANTE',
    'PADRE',
    'PORTERO',
    'ADMINISTRATIVO', // Retrocompatibilidad transicional
  ], {
    message: 'Debe seleccionar un rol válido del sistema.',
  }),
})

export type UserFormValues = z.infer<typeof userSchema>
