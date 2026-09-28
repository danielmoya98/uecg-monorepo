import * as z from "zod";

export const BOLIVIA_EXPEDITIONS = [
  { value: "CH", label: "CH - Chuquisaca" },
  { value: "LP", label: "LP - La Paz" },
  { value: "CB", label: "CB - Cochabamba" },
  { value: "OR", label: "OR - Oruro" },
  { value: "PT", label: "PT - Potosí" },
  { value: "TJ", label: "TJ - Tarija" },
  { value: "SC", label: "SC - Santa Cruz" },
  { value: "BE", label: "BE - Beni" },
  { value: "PD", label: "PD - Pando" },
] as const;

export const COUNTRY_CODES = [
  { code: "+591", flag: "🇧🇴", name: "Bolivia (+591)" },
  { code: "+54", flag: "🇦🇷", name: "Argentina (+54)" },
  { code: "+51", flag: "🇵🇪", name: "Perú (+51)" },
  { code: "+56", flag: "🇨🇱", name: "Chile (+56)" },
  { code: "+55", flag: "🇧🇷", name: "Brasil (+55)" },
  { code: "+595", flag: "🇵🇾", name: "Paraguay (+595)" },
  { code: "+57", flag: "🇨🇴", name: "Colombia (+57)" },
] as const;

export const profileSchema = z.object({
  fullName: z
    .string()
    .min(3, "El nombre debe tener al menos 3 caracteres")
    .regex(
      /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s\.\'-]+$/,
      "El nombre completo solo debe contener letras y espacios (sin números)"
    ),
  ciNumber: z
    .string()
    .regex(/^\d*$/, "El documento C.I. solo debe contener números")
    .optional(),
  ciExpedition: z.string().min(2, "Expedición requerida"),
  phoneCountry: z.string().min(1, "Código de país requerido"),
  phoneNumber: z
    .string()
    .regex(/^\d*$/, "El número de celular solo debe contener números")
    .optional(),
  address: z.string().optional(),
  specialty: z.string().optional(),
});

export type ProfileFormValues = z.infer<typeof profileSchema>;

export const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Ingrese su contraseña actual"),
    newPassword: z.string().min(6, "La nueva contraseña debe tener al menos 6 caracteres"),
    confirmPassword: z.string().min(1, "Confirme su nueva contraseña"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Las contraseñas nuevas no coinciden",
    path: ["confirmPassword"],
  });

export type PasswordFormValues = z.infer<typeof passwordSchema>;
