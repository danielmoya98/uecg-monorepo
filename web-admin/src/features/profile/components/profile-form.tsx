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
  BOLIVIA_EXPEDITIONS,
  COUNTRY_CODES,
} from "../schemas/profile.schema";
import type { UserProfile, UpdateProfilePayload } from "../api/profile.service";

interface ProfileFormProps {
  profileData: UserProfile;
  isSubmitting: boolean;
  onSubmit: (data: UpdateProfilePayload) => void;
}

// Helpers para parsear valores compuestos
function parseCi(rawCi?: string | null): { ciNumber: string; ciExpedition: any } {
  if (!rawCi) return { ciNumber: "", ciExpedition: "CH" };
  const trimmed = rawCi.trim();
  const match = trimmed.match(/^(\d+)(?:\s+([A-Za-z]{2}))?$/);
  if (match) {
    const expedition = (match[2] || "CH").toUpperCase();
    const validExpeditions = ["CH", "LP", "CB", "OR", "PT", "TJ", "SC", "BE", "PD"];
    return {
      ciNumber: match[1] || "",
      ciExpedition: validExpeditions.includes(expedition) ? expedition : "CH",
    };
  }
  // Si solo son dígitos
  const digitsOnly = trimmed.replace(/\D/g, "");
  return { ciNumber: digitsOnly, ciExpedition: "CH" };
}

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
  const initialCi = parseCi(profileData?.ci);
  const initialPhone = parsePhone(profileData?.phone);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: profileData?.fullName || "",
      ciNumber: initialCi.ciNumber,
      ciExpedition: initialCi.ciExpedition,
      phoneCountry: initialPhone.phoneCountry,
      phoneNumber: initialPhone.phoneNumber,
      address: profileData?.address || "",
      specialty: profileData?.specialty || "",
    },
  });

  useEffect(() => {
    if (profileData && !isDirty) {
      const ciParsed = parseCi(profileData.ci);
      const phoneParsed = parsePhone(profileData.phone);
      reset({
        fullName: profileData.fullName || "",
        ciNumber: ciParsed.ciNumber,
        ciExpedition: ciParsed.ciExpedition,
        phoneCountry: phoneParsed.phoneCountry,
        phoneNumber: phoneParsed.phoneNumber,
        address: profileData.address || "",
        specialty: profileData.specialty || "",
      });
    }
  }, [profileData, isDirty, reset]);

  const handleFormSubmit = (data: ProfileFormValues) => {
    const ciFormatted = data.ciNumber && data.ciNumber.trim().length > 0
      ? `${data.ciNumber.trim()} ${data.ciExpedition}`
      : undefined;

    const phoneFormatted = data.phoneNumber && data.phoneNumber.trim().length > 0
      ? `${data.phoneCountry} ${data.phoneNumber.trim()}`
      : undefined;

    onSubmit({
      fullName: data.fullName.trim(),
      ci: ciFormatted,
      phone: phoneFormatted,
      address: data.address?.trim() || undefined,
      specialty: data.specialty?.trim() || undefined,
    });
  };

  return (
    <section className="bg-white border border-uecg-line p-6 shadow-sm">
      <h2 className="text-[11px] font-black uppercase tracking-widest text-uecg-blue border-b border-uecg-line pb-3 mb-5 flex items-center gap-2">
        <User className="w-3.5 h-3.5" aria-hidden="true" /> Ficha Personal
      </h2>

      <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-col gap-5">
        {/* IDENTIDAD DEL SISTEMA (Solo Lectura) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-gray-50 p-4 border border-uecg-line border-dashed">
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

        {/* CAMPOS EDITABLES */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-2">
          {/* Nombre Completo: Solo letras y espacios */}
          <div className="md:col-span-2">
            <div className="flex justify-between items-center !mb-1">
              <label htmlFor="fullName" className="label-swiss !mb-0">
                Nombre Completo
              </label>
              <span className="text-[9px] font-mono text-uecg-gray">Solo letras y espacios</span>
            </div>
            <input
              id="fullName"
              type="text"
              {...register("fullName")}
              onKeyDown={(e) => {
                // Bloquea teclas numéricas en el teclado
                if (/[0-9]/.test(e.key)) {
                  e.preventDefault();
                }
              }}
              placeholder="Ej. Juan Pérez Morales"
              className={`w-full border bg-transparent px-3 py-2.5 text-uecg-text focus:outline-none text-xs font-bold uppercase transition-colors ${
                errors.fullName
                  ? "border-red-500"
                  : "border-uecg-line focus:border-uecg-blue"
              }`}
              disabled={isSubmitting}
              aria-invalid={!!errors.fullName}
              aria-describedby={errors.fullName ? "fullName-error" : undefined}
            />
            {errors.fullName && (
              <p
                id="fullName-error"
                className="mt-1.5 text-[10px] font-bold uppercase tracking-widest text-red-500"
              >
                {errors.fullName.message}
              </p>
            )}
          </div>

          {/* Cédula de Identidad con Selector de Expedición */}
          <div>
            <div className="flex justify-between items-center !mb-1">
              <label
                htmlFor="ciNumber"
                className="label-swiss !mb-0 flex items-center gap-1.5"
              >
                <FileText className="w-3 h-3" aria-hidden="true" /> C.I. / Documento
              </label>
              <span className="text-[9px] font-mono text-uecg-gray">Solo números</span>
            </div>
            <div className="flex gap-2">
              <input
                id="ciNumber"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                {...register("ciNumber")}
                onKeyDown={(e) => {
                  if (
                    !/[0-9]/.test(e.key) &&
                    !["Backspace", "Delete", "Tab", "ArrowLeft", "ArrowRight"].includes(e.key)
                  ) {
                    e.preventDefault();
                  }
                }}
                placeholder="Ej. 1234567"
                className={`flex-1 border bg-transparent px-3 py-2.5 text-uecg-text focus:outline-none text-xs font-bold uppercase tracking-widest transition-colors ${
                  errors.ciNumber
                    ? "border-red-500"
                    : "border-uecg-line focus:border-uecg-blue"
                }`}
                disabled={isSubmitting}
                aria-invalid={!!errors.ciNumber}
                aria-describedby={errors.ciNumber ? "ci-error" : undefined}
              />
              <select
                id="ciExpedition"
                {...register("ciExpedition")}
                className="w-28 border border-uecg-line bg-white px-2 py-2.5 text-uecg-text focus:outline-none text-xs font-bold uppercase cursor-pointer"
                disabled={isSubmitting}
                aria-label="Departamento de Expedición del CI"
              >
                {BOLIVIA_EXPEDITIONS.map((exp) => (
                  <option key={exp.value} value={exp.value}>
                    {exp.label}
                  </option>
                ))}
              </select>
            </div>
            {errors.ciNumber && (
              <p
                id="ci-error"
                className="mt-1.5 text-[10px] font-bold uppercase tracking-widest text-red-500"
              >
                {errors.ciNumber.message}
              </p>
            )}
          </div>

          {/* Teléfono Celular con Código de País */}
          <div>
            <div className="flex justify-between items-center !mb-1">
              <label
                htmlFor="phoneNumber"
                className="label-swiss !mb-0 flex items-center gap-1.5"
              >
                <Phone className="w-3 h-3" aria-hidden="true" /> Teléfono Celular
              </label>
              <span className="text-[9px] font-mono text-uecg-gray">Solo números</span>
            </div>
            <div className="flex gap-2">
              <select
                id="phoneCountry"
                {...register("phoneCountry")}
                className="w-36 border border-uecg-line bg-white px-2 py-2.5 text-uecg-text focus:outline-none text-xs font-bold cursor-pointer"
                disabled={isSubmitting}
                aria-label="Código de País"
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.code}
                  </option>
                ))}
              </select>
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
                className="mt-1.5 text-[10px] font-bold uppercase tracking-widest text-red-500"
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
              className={`w-full border bg-transparent px-3 py-2.5 text-uecg-text focus:outline-none text-xs font-bold uppercase transition-colors ${
                errors.address
                  ? "border-red-500"
                  : "border-uecg-line focus:border-uecg-blue"
              }`}
              disabled={isSubmitting}
              aria-invalid={!!errors.address}
              aria-describedby={errors.address ? "address-error" : undefined}
            />
            {errors.address && (
              <p
                id="address-error"
                className="mt-1.5 text-[10px] font-bold uppercase tracking-widest text-red-500"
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
                className={`w-full border bg-transparent px-3 py-2.5 text-uecg-text focus:outline-none text-xs font-bold uppercase transition-colors ${
                  errors.specialty
                    ? "border-red-500"
                    : "border-uecg-line focus:border-uecg-blue"
                }`}
                disabled={isSubmitting}
                aria-invalid={!!errors.specialty}
                aria-describedby={
                  errors.specialty ? "specialty-error" : undefined
                }
              />
              {errors.specialty && (
                <p
                  id="specialty-error"
                  className="mt-1.5 text-[10px] font-bold uppercase tracking-widest text-red-500"
                >
                  {errors.specialty.message}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-uecg-line mt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-8 py-3 font-black uppercase tracking-widest text-[11px] bg-uecg-blue text-white hover:bg-uecg-dark transition-colors flex items-center gap-2 disabled:opacity-50 cursor-pointer focus:outline-none"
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
          </button>
        </div>
      </form>
    </section>
  );
}
