import * as z from 'zod';

export const BOLIVIA_EXPEDITIONS = [
  { value: 'CH', label: 'CH - Chuquisaca' },
  { value: 'LP', label: 'LP - La Paz' },
  { value: 'CB', label: 'CB - Cochabamba' },
  { value: 'OR', label: 'OR - Oruro' },
  { value: 'PT', label: 'PT - Potosí' },
  { value: 'TJ', label: 'TJ - Tarija' },
  { value: 'SC', label: 'SC - Santa Cruz' },
  { value: 'BE', label: 'BE - Beni' },
  { value: 'PD', label: 'PD - Pando' },
] as const;

export const COUNTRY_CODES = [
  { code: '+591', flag: '🇧🇴', name: 'Bolivia (+591)' },
  { code: '+54', flag: '🇦🇷', name: 'Argentina (+54)' },
  { code: '+51', flag: '🇵🇪', name: 'Perú (+51)' },
  { code: '+56', flag: '🇨🇱', name: 'Chile (+56)' },
  { code: '+55', flag: '🇧🇷', name: 'Brasil (+55)' },
  { code: '+595', flag: '🇵🇾', name: 'Paraguay (+595)' },
  { code: '+57', flag: '🇨🇴', name: 'Colombia (+57)' },
] as const;

export const MUNICIPALITIES_BY_DEPARTMENT: Record<string, string[]> = {
  CHUQUISACA: ['Sucre', 'Yotala', 'Tarabuco', 'Monteagudo', 'Camargo', 'Padilla', 'Zudáñez', 'Sopachuy', 'Villa Serrano', 'Tarvita', 'Presto'],
  LA_PAZ: ['La Paz', 'El Alto', 'Viacha', 'Achocalla', 'Caranavi', 'Patacamaya', 'Copacabana', 'Sorata', 'Achacachi'],
  COCHABAMBA: ['Cochabamba', 'Quillacollo', 'Sacaba', 'Tiquipaya', 'Colcapirhua', 'Vinto', 'Punata', 'Cliza'],
  SANTA_CRUZ: ['Santa Cruz de la Sierra', 'Montero', 'Warnes', 'Cotoca', 'La Guardia', 'El Torno', 'Camiri'],
  POTOSI: ['Potosí', 'Uyuni', 'Tupiza', 'Villazón', 'Llallagua', 'Betanzos'],
  ORURO: ['Oruro', 'Huanuni', 'Challapata', 'Caracollo'],
  TARIJA: ['Tarija', 'Yacuiba', 'Bermejo', 'Villa Montes', 'San Lorenzo'],
  BENI: ['Trinidad', 'Riberalta', 'Guayaramerín', 'Rurrenabaque', 'San Borja'],
  PANDO: ['Cobija', 'Porvenir', 'Puerto Rico', 'Gonzalo Moreno'],
};

export const DISTRICTS_BY_DEPARTMENT: Record<string, string[]> = {
  CHUQUISACA: ['Sucre 1', 'Sucre 2', 'Yotala', 'Tarabuco', 'Monteagudo', 'Camargo'],
  LA_PAZ: ['La Paz 1', 'La Paz 2', 'El Alto 1', 'El Alto 2', 'El Alto 3', 'Viacha'],
  COCHABAMBA: ['Cochabamba 1', 'Cochabamba 2', 'Quillacollo', 'Sacaba'],
  SANTA_CRUZ: ['Santa Cruz 1', 'Santa Cruz 2', 'Santa Cruz 3', 'Montero'],
  POTOSI: ['Potosí', 'Llallagua', 'Tupiza', 'Uyuni'],
  ORURO: ['Oruro', 'Huanuni', 'Challapata'],
  TARIJA: ['Tarija', 'Yacuiba', 'Bermejo'],
  BENI: ['Trinidad', 'Riberalta', 'Guayaramerín'],
  PANDO: ['Cobija', 'Porvenir'],
};

export const setupWizardSchema = z.object({
  // 1. Directora Titular
  fullName: z
    .string()
    .min(3, 'El nombre completo debe tener al menos 3 caracteres')
    .regex(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s\.]+$/, 'El nombre solo debe contener letras y espacios (sin números)'),
  email: z
    .string()
    .email('Correo institucional inválido')
    .refine((val) => val.endsWith('@uecg.edu.bo'), {
      message: 'El correo debe pertenecer al dominio @uecg.edu.bo',
    }),
  password: z.string().min(8, 'La contraseña maestra debe tener al menos 8 caracteres'),
  ciNumber: z
    .string()
    .min(4, 'El CI debe tener al menos 4 dígitos')
    .regex(/^\d+$/, 'El número de CI solo debe contener dígitos numéricos'),
  ciExpedition: z.enum(['CH', 'LP', 'CB', 'OR', 'PT', 'TJ', 'SC', 'BE', 'PD']),
  ci: z.string().optional(),
  phoneCountry: z.string().default('+591'),
  phoneNumber: z
    .string()
    .regex(/^\d*$/, 'El teléfono celular solo debe contener dígitos numéricos')
    .optional(),
  phone: z.string().optional(),

  // 2. Institución RUE
  rueCode: z
    .string()
    .min(5, 'El código RUE debe tener al menos 5 dígitos')
    .regex(/^\d+$/, 'El código RUE/SIE solo debe contener números'),
  institutionName: z.string().min(3, 'El nombre del colegio debe tener al menos 3 caracteres'),
  dependencyType: z.enum(['FISCAL', 'PRIVADA', 'CONVENIO']).default('FISCAL'),
  department: z.enum([
    'CHUQUISACA',
    'LA_PAZ',
    'COCHABAMBA',
    'SANTA_CRUZ',
    'POTOSI',
    'ORURO',
    'TARIJA',
    'BENI',
    'PANDO',
  ]),
  municipality: z.string().min(1, 'El municipio es obligatorio'),
  customMunicipality: z.string().optional(),
  district: z.string().min(1, 'El distrito educativo es obligatorio'),
  customDistrict: z.string().optional(),
  address: z.string().min(3, 'La dirección física debe tener al menos 3 caracteres'),
  institutionPhone: z.string().optional(),
  institutionEmail: z.string().email('Correo institucional inválido').or(z.literal('')).optional(),
  foundedYear: z
    .union([
      z.coerce.number().min(1800, 'Año inválido').max(2100, 'Año inválido'),
      z.literal(''),
    ])
    .optional(),
  shifts: z.array(z.string()).min(1, 'Debe haber al menos un turno habilitado'),
  levels: z.array(z.string()).min(1, 'Debe seleccionar al menos un nivel educativo'),

  // 3. Reglas Iniciales
  schedulingMode: z.enum(['FIXED_BASE', 'DYNAMIC']).default('FIXED_BASE'),
  enableQrAttendance: z.boolean().default(true),
  lateToleranceMinutes: z.coerce.number().min(0, 'No puede ser negativo').max(180, 'Máximo 180 min'),
  absentToleranceMinutes: z.coerce.number().min(0, 'No puede ser negativo').max(180, 'Máximo 180 min'),
  enableWinterSchedule: z.boolean().default(false),
});

export type SetupWizardFormValues = z.infer<typeof setupWizardSchema>;
