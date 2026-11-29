import * as z from 'zod'

export const STANDARD_SUBJECT_AREAS = [
  'Comunidad y Sociedad',
  'Ciencia, Tecnología y Producción',
  'Cosmos y Pensamiento',
  'Vida, Tierra y Territorio',
] as const

export const subjectSchema = z.object({
  name: z
    .string()
    .min(2, 'Escriba el nombre de la materia (Ej. Matemáticas)')
    .max(100, 'El nombre no puede exceder los 100 caracteres.'),
  code: z
    .string()
    .max(15, 'El código/sigla no puede exceder los 15 caracteres.')
    .optional()
    .or(z.literal('')),
  level: z.enum(['INICIAL', 'PRIMARIA', 'SECUNDARIA'], {
    message: 'Seleccione un nivel',
  }),
  area: z.enum(STANDARD_SUBJECT_AREAS).optional().or(z.literal('')),
  isActive: z.boolean().optional(),
})

export type SubjectFormValues = z.infer<typeof subjectSchema>


