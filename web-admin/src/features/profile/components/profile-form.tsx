import { useEffect } from "react";
import {
  User,
  Mail,
  ShieldCheck,
  Phone,
  MapPin,
  GraduationCap,
  FileText,
  Save,
  Loader2,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  profileSchema,
  type ProfileFormValues,
  COUNTRY_CODES,
} from "../schemas/profile.schema";
import type { UserProfile, UpdateProfilePayload } from "../api/profile.service";
import { Button, SwissFormSelect } from '@/shared/ui'

interface ProfileFormProps {
  profileData: UserProfile;
  isSubmitting: boolean;
  onSubmit: (data: UpdateProfilePayload) => void;
}

// Helpers para parsear valores compuestos
function parsePhone(rawPhone?: string | null): { phoneCountry: string; phoneNumber: string } {
  if (!rawPhone) return { phoneCountry: "+591", phoneNumber: "" };
  const trimmed = rawPhone.trim();
  const match = trimmed.match(/^(\+\d{1,4})?\s*(\d+)$/);
  if (match) {
    return {
      phoneCountry: match[1] || "+591",
      phoneNumber: match[2] || "",
    };
  }
  const digitsOnly = trimmed.replace(/\D/g, "");
  return { phoneCountry: "+591", phoneNumber: digitsOnly };
}

export default function ProfileForm({
  profileData,
  isSubmitting,
  onSubmit,
}: ProfileFormProps) {
  const initialPhone = parsePhone(profileData?.phone);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileFormValues>({
    mode: "onTouched",
    resolver: zodResolver(profileSchema),
    defaultValues: {
      phoneCountry: initialPhone.phoneCountry,
      phoneNumber: initialPhone.phoneNumber,
      address: profileData?.address || "",
      specialty: profileData?.specialty || "",
    },
  });

  useEffect(() => {
    if (profileData && !isDirty) {
      const phoneParsed = parsePhone(profileData.phone);
      reset({
        phoneCountry: phoneParsed.phoneCountry,
        phoneNumber: phoneParsed.phoneNumber,
        address: profileData.address || "",
        specialty: profileData.specialty || "",
      });
    }
  }, [profileData, isDirty, reset]);

  const handleFormSubmit = (data: ProfileFormValues) => {
    const phoneFormatted = data.phoneNumber && data.phoneNumber.trim().length > 0
      ? `${data.phoneCountry} ${data.phoneNumber.trim()}`
      : undefined;

    onSubmit({
      phone: phoneFormatted,
      address: data.address?.trim() || undefined,
      specialty: data.specialty?.trim() || undefined,
    });
  };

  return (
    <section className="bg-white border border-uecg-line p-6 shadow-sm">
      <h2 className="text-caption font-black uppercase tracking-widest text-uecg-blue border-b border-uecg-line pb-3 mb-5 flex items-center gap-2">
        <User className="w-3.5 h-3.5" aria-hidden="true" /> Ficha Personal
      </h2>

      <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-col gap-5">
        {/* IDENTIDAD (Solo Lectura): nombre y CI salen en planillas y en el SIE; los corrige Secretaría. */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-gray-50 p-4 border border-uecg-line border-dashed">
          <div>
            <label className="label-swiss !mb-1 flex items-center gap-1.5">
              <User className="w-3 h-3" aria-hidden="true" /> Nombre Completo
            </label>
            <input
              type="text"
              value={profileData.fullName || ""}
              disabled
              className="w-full bg-transparent border-none p-0 text-uecg-gray focus:outline-none text-xs font-bold uppercase cursor-not-allowed"
              aria-label="Nombre completo (Solo lectura)"
            />
          </div>
          <div>
            <label className="label-swiss !mb-1 flex items-center gap-1.5">
              <FileText className="w-3 h-3" aria-hidden="true" /> C.I. / Documento
            </label>
            <input
              type="text"
              value={profileData.ci || "No registrado"}
              disabled
              className="w-full bg-transparent border-none p-0 text-uecg-gray focus:outline-none text-xs font-bold uppercase cursor-not-allowed"
              aria-label="C.I. / Documento (Solo lectura)"
            />
          </div>
          <div>
            <label className="label-swiss !mb-1 flex items-center gap-1.5">
              <Mail className="w-3 h-3" aria-hidden="true" /> Correo Institucional
            </label>
            <input
              type="text"
              value={profileData.email || ""}
              disabled
              className="w-full bg-transparent border-none p-0 text-uecg-gray focus:outline-none text-xs font-bold cursor-not-allowed"
              aria-label="Correo Institucional (Solo lectura)"
            />
          </div>
          <div>
            <label className="label-swiss !mb-1 flex items-center gap-1.5">
              <ShieldCheck className="w-3 h-3" aria-hidden="true" /> Nivel de Acceso (Rol)
            </label>
            <input
              type="text"
              value={profileData.role || ""}
              disabled
              className="w-full bg-transparent border-none p-0 text-uecg-gray focus:outline-none text-xs font-bold uppercase tracking-widest cursor-not-allowed"
              aria-label="Nivel de Acceso (Solo lectura)"
            />
          </div>
        </div>

        <p className="-mt-2 text-micro text-uecg-gray">
          Para corregir tu nombre o tu C.I., pídelo a Secretaría.
        </p>

        {/* CAMPOS EDITABLES */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-2">
          {/* Teléfono Celular con Código de País */}
          <div>
            <div className="flex justify-between items-center !mb-1">
              <label
                htmlFor="phoneNumber"
                className="label-swiss !mb-0 flex items-center gap-1.5"
              >
                <Phone className="w-3 h-3" aria-hidden="true" /> Teléfono Celular
              </label>
              <span className="text-micro tabular-nums text-uecg-gray">Solo números</span>
            </div>
            <div className="flex gap-2">
              <SwissFormSelect
                id="phoneCountry"
                {...register("phoneCountry")}
                className="uecg-field w-36 font-bold cursor-pointer"
                disabled={isSubmitting}
                aria-label="Código de País"
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.code}
                  </option>
                ))}
              </SwissFormSelect>
              <input
                id="phoneNumber"
                type="tel"
                inputMode="numeric"
                pattern="[0-9]*"
                {...register("phoneNumber")}
                onKeyDown={(e) => {
                  if (
                    !/[0-9]/.test(e.key) &&
                    !["Backspace", "Delete", "Tab", "ArrowLeft", "ArrowRight"].includes(e.key)
                  ) {
                    e.preventDefault();
                  }
                }}
                placeholder="Ej. 70012345"
                className={`flex-1 border bg-transparent px-3 py-2.5 text-uecg-text focus:outline-none text-xs font-bold uppercase tracking-widest transition-colors ${
                  errors.phoneNumber
                    ? "border-red-500"
                    : "border-uecg-line focus:border-uecg-blue"
                }`}
                disabled={isSubmitting}
                aria-invalid={!!errors.phoneNumber}
                aria-describedby={errors.phoneNumber ? "phone-error" : undefined}
              />
            </div>
            {errors.phoneNumber && (
              <p
                id="phone-error"
                className="mt-1.5 text-micro font-bold uppercase tracking-widest text-red-500"
              >
                {errors.phoneNumber.message}
              </p>
            )}
          </div>

          {/* Dirección de Domicilio */}
          <div className="md:col-span-2">
            <label
              htmlFor="address"
              className="label-swiss !mb-1 flex items-center gap-1.5"
            >
              <MapPin className="w-3 h-3" aria-hidden="true" /> Dirección de Domicilio
            </label>
            <input
              id="address"
              type="text"
              {...register("address")}
              placeholder="Calle, Número, Zona..."
              className="uecg-field w-full font-bold uppercase"
              disabled={isSubmitting}
              aria-invalid={!!errors.address}
              aria-describedby={errors.address ? "address-error" : undefined}
            />
            {errors.address && (
              <p
                id="address-error"
                className="mt-1.5 text-micro font-bold uppercase tracking-widest text-red-500"
              >
                {errors.address.message}
              </p>
            )}
          </div>

          {profileData.role === "DOCENTE" && (
            <div className="md:col-span-2">
              <label
                htmlFor="specialty"
                className="label-swiss !mb-1 flex items-center gap-1.5"
              >
                <GraduationCap className="w-3 h-3" aria-hidden="true" /> Especialidad / Área
              </label>
              <input
                id="specialty"
                type="text"
                {...register("specialty")}
                placeholder="Ej. Ciencias Exactas, Lenguaje..."
                className="uecg-field w-full font-bold uppercase"
                disabled={isSubmitting}
                aria-invalid={!!errors.specialty}
                aria-describedby={
                  errors.specialty ? "specialty-error" : undefined
                }
              />
              {errors.specialty && (
                <p
                  id="specialty-error"
                  className="mt-1.5 text-micro font-bold uppercase tracking-widest text-red-500"
                >
                  {errors.specialty.message}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-uecg-line mt-2">
          <Button variant="primary" size="lg"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> Guardando...
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" aria-hidden="true" /> Actualizar Ficha
              </>
            )}
          </Button>
        </div>
      </form>
    </section>
  );
}
