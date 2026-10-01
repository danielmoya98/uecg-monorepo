import { useState, useMemo } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import {
  ShieldCheck,
  Building2,
  Sliders,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Sparkles,
  School,
  User,
  Info,
  Lock,
  Snowflake,
  FileText,
} from 'lucide-react';
import logoSvg from '@/assets/logo.svg';
import { AuthService } from '@/features/auth/api/auth.service';
import {
  setupWizardSchema,
  BOLIVIA_EXPEDITIONS,
  COUNTRY_CODES,
  MUNICIPALITIES_BY_DEPARTMENT,
  DISTRICTS_BY_DEPARTMENT,
  type SetupWizardFormValues,
} from '../../schemas/setup-wizard.schema';
import SwissSelect from '../swiss-select';
import type { SetupCredentialData } from './setup-credential-template';

const STEPS = [
  {
    id: 1,
    title: 'Directora Titular',
    subtitle: 'Cuenta de acceso oficial',
    icon: ShieldCheck,
    tag: 'Paso 1 de 4',
  },
  {
    id: 2,
    title: 'Ficha RUE del Colegio',
    subtitle: 'Acreditación legal SIE',
    icon: Building2,
    tag: 'Paso 2 de 4',
  },
  {
    id: 3,
    title: 'Operación & Asistencia',
    subtitle: 'Horarios y tolerancias',
    icon: Sliders,
    tag: 'Paso 3 de 4',
  },
  {
    id: 4,
    title: 'Puesta en Marcha',
    subtitle: 'Confirmación y arranque',
    icon: Sparkles,
    tag: 'Paso 4 de 4',
  },
];

/**
 * Genera automáticamente el correo institucional con el dominio oficial @uecg.edu.bo
 * Formato: primerNombre.primerApellido@uecg.edu.bo
 */
function generateInstitutionalEmail(fullName: string): string {
  if (!fullName || !fullName.trim()) return 'directora@uecg.edu.bo';
  
  // Limpiar títulos de cortesía comunes
  const clean = fullName
    .replace(/\b(lic|lic\.|prof|prof\.|dr|dr\.|dra|dra\.|msc|msc\.|ing|ing\.)\b/gi, '')
    .trim();

  // Quitar acentos y caracteres especiales
  const normalized = clean
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, '')
    .trim();

  const parts = normalized.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'directora@uecg.edu.bo';
  if (parts.length === 1) return `${parts[0]}@uecg.edu.bo`;
  return `${parts[0]}.${parts[1]}@uecg.edu.bo`;
}

/**
 * Convierte un recurso SVG a DataURL PNG en el navegador mediante canvas
 * para garantizar compatibilidad nativa con @react-pdf/renderer
 */
function svgToPngDataUrl(svgUrl: string, width = 240, height = 240): Promise<string> {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/png'));
          } else {
            resolve('');
          }
        } catch {
          resolve('');
        }
      };
      img.onerror = () => resolve('');
      img.src = svgUrl;
    } catch {
      resolve('');
    }
  });
}

export default function SetupWizardPage() {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedData, setCompletedData] = useState<SetupCredentialData | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const navigate = useNavigate();

  const handleDownloadPdf = async (dataToDownload: SetupCredentialData) => {
    setIsGeneratingPdf(true);
    try {
      toast('Compilando Acta y Credencial Oficial...', { icon: <FileText className="w-4 h-4" /> });

      let logoPngUrl = dataToDownload.logoUrl;
      if (!logoPngUrl) {
        logoPngUrl = await svgToPngDataUrl(logoSvg, 240, 240);
      }

      const enrichedData: SetupCredentialData = {
        ...dataToDownload,
        logoUrl: logoPngUrl || undefined,
      };

      const { pdf } = await import('@react-pdf/renderer');
      const { SetupCredentialTemplate } = await import('./setup-credential-template');
      const blob = await pdf(<SetupCredentialTemplate data={enrichedData} />).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Acta_Inicial_UECG_${dataToDownload.rueCode}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success('Acta oficial descargada con éxito');
    } catch (err) {
      console.error('Error al compilar PDF:', err);
      toast.error('Error al compilar el PDF de credencial');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    trigger,
    formState: { errors },
  } = useForm<SetupWizardFormValues>({
    resolver: zodResolver(setupWizardSchema) as Resolver<SetupWizardFormValues>,
    defaultValues: {
      fullName: '',
      email: 'directora@uecg.edu.bo',
      password: '',
      ciNumber: '',
      ciExpedition: 'CH',
      ci: '',
      phoneCountry: '+591',
      phoneNumber: '',
      phone: '',
      rueCode: '',
      institutionName: 'UNIDAD EDUCATIVA COLEGIO CHE GUEVARA',
      dependencyType: 'FISCAL',
      department: 'CHUQUISACA',
      municipality: 'Sucre',
      customMunicipality: '',
      district: 'Sucre 1',
      customDistrict: '',
      address: '',
      institutionPhone: '',
      institutionEmail: '',
      foundedYear: '',
      shifts: ['MANANA'],
      levels: ['PRIMARIA', 'SECUNDARIA'],
      schedulingMode: 'FIXED_BASE',
      enableQrAttendance: true,
      lateToleranceMinutes: 5,
      absentToleranceMinutes: 15,
      enableWinterSchedule: true,
    },
  });

  const formValues = watch();

  // Catálogos dinámicos basados en el departamento seleccionado
  const currentMunicipalities = useMemo(() => {
    return MUNICIPALITIES_BY_DEPARTMENT[formValues.department] || ['Sucre'];
  }, [formValues.department]);

  const currentDistricts = useMemo(() => {
    return DISTRICTS_BY_DEPARTMENT[formValues.department] || ['Distrito 1', 'Distrito 2'];
  }, [formValues.department]);

  // Manejo de cambio en el nombre completo (autogenera email y formatea en mayúsculas)
  const handleFullNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Filtrar solo letras, tildes, puntos y espacios
    const sanitized = e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ\s\.]/g, '');
    const upper = sanitized.toUpperCase();
    setValue('fullName', upper, { shouldValidate: true });
    
    // Autogenerar correo institucional
    const autoEmail = generateInstitutionalEmail(sanitized);
    setValue('email', autoEmail, { shouldValidate: true });
  };

  // Manejo de cambio de departamento
  const handleDepartmentChange = (dept: string) => {
    setValue('department', dept as any, { shouldValidate: true });
    const firstMuni = MUNICIPALITIES_BY_DEPARTMENT[dept]?.[0] || 'OTRO';
    setValue('municipality', firstMuni, { shouldValidate: true });
    setValue('customMunicipality', '');
    const firstDist = DISTRICTS_BY_DEPARTMENT[dept]?.[0] || 'Distrito 1';
    setValue('district', firstDist, { shouldValidate: true });
    setValue('customDistrict', '');
  };

  const handleNextStep = async () => {
    let fieldsToValidate: (keyof SetupWizardFormValues)[] = [];
    if (currentStep === 1) {
      fieldsToValidate = ['fullName', 'email', 'password', 'ciNumber', 'ciExpedition'];
    } else if (currentStep === 2) {
      fieldsToValidate = ['rueCode', 'institutionName', 'department', 'municipality', 'district', 'address', 'shifts', 'levels'];
      if (formValues.municipality === 'OTRO') {
        fieldsToValidate.push('customMunicipality');
      }
      if (formValues.district === 'OTRO') {
        fieldsToValidate.push('customDistrict');
      }
    } else if (currentStep === 3) {
      fieldsToValidate = ['schedulingMode', 'lateToleranceMinutes', 'absentToleranceMinutes'];
    }

    const isValid = await trigger(fieldsToValidate);
    if (isValid) {
      setCurrentStep((prev) => Math.min(prev + 1, 4));
    }
  };

  const handlePrevStep = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  // Alternar niveles (Inicial está bloqueado por norma para la UECG)
  const toggleLevel = (levelId: string) => {
    if (levelId === 'INICIAL') return; // Bloqueado
    const current = (formValues.levels as string[]) || [];
    const next = current.includes(levelId) ? current.filter((i) => i !== levelId) : [...current, levelId];
    if (next.length === 0) {
      toast.warning('Debe mantener al menos un nivel educativo habilitado.');
      return;
    }
    setValue('levels', next, { shouldValidate: true });
  };

  const onSubmit = async (data: SetupWizardFormValues) => {
    setIsSubmitting(true);
    try {
      // Resolver municipio y distrito si se seleccionó "OTRO"
      const finalMunicipality =
        data.municipality === 'OTRO'
          ? (data.customMunicipality?.trim().toUpperCase() || 'SUCRE')
          : data.municipality.trim().toUpperCase();

      const finalDistrict =
        data.district === 'OTRO'
          ? (data.customDistrict?.trim().toUpperCase() || 'DISTRITO 1')
          : data.district.trim().toUpperCase();

      // Componer CI oficial: ej. "1234567 CH"
      const finalCi = data.ciNumber ? `${data.ciNumber.trim()} ${data.ciExpedition}` : undefined;

      // Componer teléfono con prefijo
      const finalPhone = data.phoneNumber?.trim()
        ? `${data.phoneCountry} ${data.phoneNumber.trim()}`
        : undefined;

      const payload = {
        fullName: data.fullName.trim().toUpperCase(),
        email: data.email.trim().toLowerCase(),
        password: data.password,
        ci: finalCi,
        phone: finalPhone,
        rueCode: data.rueCode.trim(),
        institutionName: data.institutionName.trim().toUpperCase(),
        dependencyType: 'FISCAL',
        department: data.department,
        municipality: finalMunicipality,
        district: finalDistrict,
        address: data.address.trim().toUpperCase(),
        institutionPhone: data.institutionPhone?.trim() || undefined,
        institutionEmail: data.institutionEmail?.trim() || undefined,
        foundedYear:
          data.foundedYear !== '' && data.foundedYear !== undefined
            ? Number(data.foundedYear)
            : undefined,
        shifts: ['MANANA'], // Exclusivo de la UECG
        levels: data.levels.filter((l) => l !== 'INICIAL'),
        schedulingMode: data.schedulingMode || 'FIXED_BASE',
        enableQrAttendance: data.enableQrAttendance ?? true,
        lateToleranceMinutes: Number(data.lateToleranceMinutes ?? 5),
        absentToleranceMinutes: Number(data.absentToleranceMinutes ?? 15),
      };

      const response = await AuthService.setupInitialDirector(payload);
      if (response?.user) {
        AuthService.saveSessionMetadata(response.user);
      }

      const credentialData: SetupCredentialData = {
        institutionName: payload.institutionName,
        rueCode: payload.rueCode,
        dependencyType: payload.dependencyType,
        department: payload.department,
        municipality: payload.municipality,
        district: payload.district,
        address: payload.address,
        levels: payload.levels,
        shifts: payload.shifts,
        schedulingMode: payload.schedulingMode,
        lateToleranceMinutes: payload.lateToleranceMinutes,
        absentToleranceMinutes: payload.absentToleranceMinutes,
        fullName: payload.fullName,
        ci: payload.ci,
        phone: payload.phone,
        email: payload.email,
        passwordRaw: data.password,
        logoUrl: (await svgToPngDataUrl(logoSvg, 240, 240)) || undefined,
        issuedAt: new Date().toLocaleDateString('es-BO', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      setCompletedData(credentialData);
      toast.success('¡COLEGIO E INSTITUCIÓN INICIALIZADOS CON ÉXITO!', {
        description: `Bienvenida Directora ${data.fullName}.`,
      });

      // Disparar descarga automática del PDF
      await handleDownloadPdf(credentialData);
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Error al inicializar el colegio';
      toast.error('ERROR DE INICIALIZACIÓN', {
        description: typeof msg === 'string' ? msg : msg[0],
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (completedData) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#000060] via-[#000089] to-[#000045] text-white flex flex-col justify-between p-4 sm:p-6 md:p-10 font-sans antialiased relative selection:bg-blue-300 selection:text-uecg-blue">
        {/* Background Decorative Grid */}
        <div
          className="absolute inset-0 opacity-5 pointer-events-none"
          style={{
            backgroundImage: `
              linear-gradient(to right, rgba(255, 255, 255, 0.4) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(255, 255, 255, 0.4) 1px, transparent 1px)
            `,
            backgroundSize: '36px 36px',
          }}
        />

        {/* TOP HEADER */}
        <header className="relative z-10 max-w-4xl w-full mx-auto flex items-center justify-between border-b border-white/20 pb-5">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 bg-white/10 border border-white/30 flex items-center justify-center p-2 shadow-inner backdrop-blur-xs">
              <img
                src={logoSvg}
                alt="Escudo UECG"
                className="w-full h-full object-contain filter invert brightness-200"
              />
            </div>
            <div>
              <h1 className="text-sm font-black tracking-widest uppercase text-white">
                Unidad Educativa Colegio Che Guevara
              </h1>
              <p className="text-[10px] text-blue-200 tracking-[0.2em] uppercase font-bold">
                Puesta en Marcha Concluida &bull; Acreditación Ministerial
              </p>
            </div>
          </div>
          <span className="text-[10px] font-black uppercase tracking-widest bg-emerald-500/20 border border-emerald-400/40 px-3 py-1.5 text-emerald-300">
            ✓ Finalizado
          </span>
        </header>

        {/* MAIN COMPLETION CARD */}
        <main className="relative z-10 max-w-4xl w-full mx-auto my-8 bg-white text-gray-900 border-2 border-uecg-blue p-6 sm:p-10 shadow-2xl">
          <div className="flex flex-col items-center text-center space-y-4 pb-6 border-b border-gray-200">
            <div className="w-16 h-16 rounded-full bg-emerald-50 border-2 border-emerald-500 flex items-center justify-center text-emerald-600 shadow-inner">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <span className="text-[11px] font-black uppercase tracking-widest text-emerald-700 bg-emerald-100 px-3 py-1">
                Inicialización Oficial Completada
              </span>
              <h2 className="text-2xl font-black text-[#1A1A1A] tracking-tight uppercase mt-3">
                ¡Bienvenida, Directora {completedData.fullName}!
              </h2>
              <p className="text-xs text-gray-600 mt-1 max-w-xl mx-auto leading-relaxed">
                El colegio <strong>{completedData.institutionName}</strong> (RUE: {completedData.rueCode}) y su cuenta titular han sido dados de alta formalmente en la base de datos institucional.
              </p>
            </div>
          </div>

          {/* CREDENTIALS RESUME */}
          <div className="my-6 p-5 bg-gray-50 border border-gray-300 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-200 pb-2">
              <span className="text-xs font-black uppercase tracking-wider text-uecg-blue">
                Credenciales Maestras de la Dirección
              </span>
              <span className="text-[10px] font-bold uppercase bg-blue-100 text-uecg-blue px-2 py-0.5">
                Rol: DIRECTOR
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
              <div>
                <span className="text-[10px] font-black uppercase text-gray-500 block">Usuario / Correo Institucional</span>
                <span className="text-sm font-bold font-mono text-gray-900">{completedData.email}</span>
              </div>
              <div>
                <span className="text-[10px] font-black uppercase text-gray-500 block">Contraseña Maestra</span>
                <span className="text-sm font-mono font-bold bg-white border border-gray-400 px-2 py-0.5 text-uecg-blue inline-block">
                  {completedData.passwordRaw}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-gray-600 border-l-2 border-uecg-blue pl-3 py-0.5 leading-relaxed">
              <strong>Nota de Seguridad:</strong> Esta contraseña maestra ya está activa y lista para su uso. Como Directora Titular, <strong>no se le solicitará cambio obligatorio de contraseña</strong> al ingresar. Su Acta de Puesta en Marcha se ha descargado automáticamente como constancia oficial.
            </p>
          </div>

          {/* ACTIONS */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={() => handleDownloadPdf(completedData)}
              disabled={isGeneratingPdf}
              className="w-full sm:w-auto px-6 py-3 text-xs font-black uppercase tracking-wider border-2 border-uecg-blue text-uecg-blue hover:bg-blue-50 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <FileText className="w-4 h-4" />
              {isGeneratingPdf ? 'Generando PDF...' : 'Descargar Acta Oficial en PDF'}
            </button>

            <button
              type="button"
              onClick={() => navigate({ to: '/dashboard' as any })}
              className="w-full sm:w-auto px-8 py-3 text-xs font-black uppercase tracking-wider bg-emerald-600 text-white hover:bg-emerald-700 transition-all flex items-center justify-center gap-2.5 cursor-pointer shadow-lg"
            >
              Ingresar al Panel de Control <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </main>

        {/* BOTTOM FOOTER */}
        <footer className="relative z-10 max-w-4xl w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-white/20 pt-4 text-center sm:text-left">
          <p className="text-[10px] text-blue-200 tracking-wider uppercase font-medium">
            Unidad Educativa Colegio Che Guevara &bull; Plataforma Integral de Gestión Académica
          </p>
          <p className="text-[9px] text-blue-300/80 uppercase font-mono tracking-widest">
            Ley 070 &bull; Avelino Siñani - Elizardo Pérez
          </p>
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#000060] via-[#000089] to-[#000045] text-white flex flex-col justify-between p-4 sm:p-6 md:p-10 font-sans antialiased relative selection:bg-blue-300 selection:text-uecg-blue">
      {/* Background Decorative Grid */}
      <div
        className="absolute inset-0 opacity-5 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(255, 255, 255, 0.4) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255, 255, 255, 0.4) 1px, transparent 1px)
          `,
          backgroundSize: '36px 36px',
        }}
      />

      {/* TOP HEADER */}
      <header className="relative z-10 max-w-5xl w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-white/20 pb-5">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 bg-white/10 border border-white/30 flex items-center justify-center p-2 shadow-inner backdrop-blur-xs">
            <img
              src={logoSvg}
              alt="Escudo UECG"
              className="w-full h-full object-contain filter invert brightness-200"
            />
          </div>
          <div>
            <h1 className="text-sm font-black tracking-widest uppercase text-white">
              Unidad Educativa Colegio Che Guevara
            </h1>
            <p className="text-[10px] text-blue-200 tracking-[0.2em] uppercase font-bold">
              Asistente de Primer Arranque &bull; Alta de la Dirección y Ficha RUE
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-widest bg-white/15 border border-white/25 px-3 py-1.5 text-blue-100 backdrop-blur-xs">
            Paso {currentStep} de 4
          </span>
        </div>
      </header>

      {/* CENTER CONTAINER */}
      <main className="relative z-10 max-w-5xl w-full mx-auto my-6 flex-1 flex flex-col justify-center">
        {/* Step Progress Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-6">
          {STEPS.map((s) => {
            const Icon = s.icon;
            const isDone = currentStep > s.id;
            const isCurrent = currentStep === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  if (s.id < currentStep) setCurrentStep(s.id);
                }}
                className={`p-3 border text-left transition-all flex flex-col justify-between gap-2 backdrop-blur-xs cursor-default ${
                  isCurrent
                    ? 'bg-white text-uecg-blue border-white shadow-xl ring-2 ring-blue-300'
                    : isDone
                      ? 'bg-white/20 text-blue-100 border-white/30 cursor-pointer hover:bg-white/30'
                      : 'bg-black/20 text-white/50 border-white/10'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-mono font-black uppercase tracking-widest ${isCurrent ? 'text-uecg-blue' : 'text-blue-200'}`}>
                    0{s.id}
                  </span>
                  <Icon className={`w-4 h-4 ${isCurrent ? 'text-uecg-blue' : isDone ? 'text-emerald-300' : 'text-white/40'}`} />
                </div>
                <div>
                  <h3 className="text-xs font-black uppercase tracking-tight line-clamp-1">{s.title}</h3>
                  <p className={`text-[9px] line-clamp-1 ${isCurrent ? 'text-gray-600' : 'text-blue-200/80'}`}>
                    {s.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Form Card */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="bg-white text-[#1A1A1A] border border-white/30 shadow-2xl p-6 sm:p-8 md:p-10 flex flex-col justify-between"
        >
          {/* STEP 1: Directora Titular */}
          {currentStep === 1 && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="border-b border-gray-200 pb-4">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-blue-50 text-uecg-blue border border-blue-200 text-[10px] font-black uppercase tracking-wider mb-2">
                  <User className="w-3.5 h-3.5" /> Cuenta de la Directora Titular
                </div>
                <h2 className="text-xl font-black text-[#1A1A1A] tracking-tight uppercase">
                  1. Acreditación de la Directora General
                </h2>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  Ingrese los datos personales y credenciales de acceso de la persona titular de la Dirección. Esta cuenta tendrá acceso a la gestión académica, aprobación de calificaciones y emisión de credenciales de la UECG.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Nombre Completo */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[#1A1A1A] block">
                    Nombre Completo de la Directora <span className="text-red-500">*</span>
                  </label>
                  <input
                    value={formValues.fullName}
                    onChange={handleFullNameChange}
                    placeholder="Ej. LIC. JULIETA POLO ARCIENEGA"
                    className="w-full px-3.5 py-2.5 text-xs uppercase font-medium bg-gray-50 border border-gray-300 focus:border-uecg-blue focus:bg-white focus:outline-none transition-colors"
                  />
                  <span className="text-[9px] text-gray-500 block">Nombre con el que figurará en actas y reportes oficiales (solo letras)</span>
                  {errors.fullName && <p className="text-[10px] font-bold text-red-500">{errors.fullName.message}</p>}
                </div>

                {/* Cédula de Identidad con Expedición */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[#1A1A1A] block">
                    Cédula de Identidad (CI) <span className="text-red-500">*</span>
                  </label>
                  <div className="grid grid-cols-5 gap-2">
                    <div className="col-span-3">
                      <input
                        value={formValues.ciNumber}
                        onChange={(e) => {
                          const digitsOnly = e.target.value.replace(/\D/g, '');
                          setValue('ciNumber', digitsOnly, { shouldValidate: true });
                        }}
                        placeholder="Ej. 1234567"
                        className="w-full px-3 py-2.5 text-xs font-mono bg-gray-50 border border-gray-300 focus:border-uecg-blue focus:bg-white focus:outline-none transition-colors"
                      />
                    </div>
                    <div className="col-span-2">
                      <SwissSelect
                        value={formValues.ciExpedition}
                        placeholder="Exp."
                        onChange={(val) => setValue('ciExpedition', val as any, { shouldValidate: true })}
                        options={BOLIVIA_EXPEDITIONS.map((e) => ({
                          value: e.value,
                          label: e.label,
                        }))}
                      />
                    </div>
                  </div>
                  <span className="text-[9px] text-gray-500 block">Número de carnet y lugar oficial de expedición</span>
                  {errors.ciNumber && <p className="text-[10px] font-bold text-red-500">{errors.ciNumber.message}</p>}
                </div>

                {/* Correo Electrónico Institucional (Autogenerado) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black uppercase tracking-widest text-[#1A1A1A] block">
                      Correo Electrónico de Ingreso <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 border border-emerald-200 uppercase tracking-wider flex items-center gap-1">
                      <Lock className="w-2.5 h-2.5" /> Autogenerado
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type="email"
                      {...register('email')}
                      readOnly
                      className="w-full px-3.5 py-2.5 text-xs font-mono bg-gray-100 border border-gray-300 text-gray-700 cursor-not-allowed select-none focus:outline-none"
                    />
                  </div>
                  <span className="text-[9px] text-gray-500 block">Generado automáticamente bajo el dominio oficial <strong>@uecg.edu.bo</strong></span>
                  {errors.email && <p className="text-[10px] font-bold text-red-500">{errors.email.message}</p>}
                </div>

                {/* Contraseña Maestra */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[#1A1A1A] block">
                    Contraseña Maestra <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="password"
                    {...register('password')}
                    placeholder="Mínimo 8 caracteres"
                    className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-300 focus:border-uecg-blue focus:bg-white focus:outline-none transition-colors"
                  />
                  <span className="text-[9px] text-gray-500 block">Recomendamos usar mayúsculas, números y caracteres especiales</span>
                  {errors.password && <p className="text-[10px] font-bold text-red-500">{errors.password.message}</p>}
                </div>

                {/* Teléfono con selector de país */}
                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[#1A1A1A] block">
                    Teléfono Celular / WhatsApp de Contacto (Opcional)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <div className="sm:col-span-1">
                      <SwissSelect
                        value={formValues.phoneCountry}
                        placeholder="País"
                        onChange={(val) => setValue('phoneCountry', val)}
                        options={COUNTRY_CODES.map((c) => ({
                          value: c.code,
                          label: `${c.flag} ${c.name}`,
                        }))}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        value={formValues.phoneNumber}
                        onChange={(e) => {
                          const digitsOnly = e.target.value.replace(/\D/g, '');
                          setValue('phoneNumber', digitsOnly, { shouldValidate: true });
                        }}
                        placeholder="Ej. 78901234 (solo números)"
                        className="w-full px-3.5 py-2.5 text-xs font-mono bg-gray-50 border border-gray-300 focus:border-uecg-blue focus:bg-white focus:outline-none transition-colors"
                      />
                    </div>
                  </div>
                  <span className="text-[9px] text-gray-500 block">Para recepción de alertas de emergencia y soporte institucional</span>
                  {errors.phoneNumber && <p className="text-[10px] font-bold text-red-500">{errors.phoneNumber.message}</p>}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Institución RUE */}
          {currentStep === 2 && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="border-b border-gray-200 pb-4">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-blue-50 text-uecg-blue border border-blue-200 text-[10px] font-black uppercase tracking-wider mb-2">
                  <School className="w-3.5 h-3.5" /> Ficha SIE / RUE Ministerial
                </div>
                <h2 className="text-xl font-black text-[#1A1A1A] tracking-tight uppercase">
                  2. Datos Oficiales de la Unidad Educativa
                </h2>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  Especifique el código de registro otorgado por la Dirección Distrital y los niveles académicos legalmente habilitados para el establecimiento.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Código RUE */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[#1A1A1A] block">
                    Código de Registro de Unidad Educativa (RUE / SIE) <span className="text-red-500">*</span>
                  </label>
                  <input
                    value={formValues.rueCode}
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/\D/g, '');
                      setValue('rueCode', digitsOnly, { shouldValidate: true });
                    }}
                    placeholder="Ej. 80730145"
                    className="w-full px-3.5 py-2.5 text-xs font-mono bg-gray-50 border border-gray-300 focus:border-uecg-blue focus:bg-white focus:outline-none transition-colors"
                  />
                  <span className="text-[9px] text-gray-500 block">Código oficial otorgado por la Dirección Distrital / MinEdu</span>
                  {errors.rueCode && <p className="text-[10px] font-bold text-red-500">{errors.rueCode.message}</p>}
                </div>

                {/* Nombre Oficial */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[#1A1A1A] block">
                    Nombre Oficial del Establecimiento <span className="text-red-500">*</span>
                  </label>
                  <input
                    value={formValues.institutionName}
                    onChange={(e) => setValue('institutionName', e.target.value.toUpperCase(), { shouldValidate: true })}
                    placeholder="UNIDAD EDUCATIVA COLEGIO CHE GUEVARA"
                    className="w-full px-3.5 py-2.5 text-xs uppercase font-medium bg-gray-50 border border-gray-300 focus:border-uecg-blue focus:bg-white focus:outline-none transition-colors"
                  />
                  <span className="text-[9px] text-gray-500 block">Tal como figura en la Resolución Administrativa oficial</span>
                  {errors.institutionName && <p className="text-[10px] font-bold text-red-500">{errors.institutionName.message}</p>}
                </div>

                {/* Tipo de Dependencia (Fiscal / Pública fijada) */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[#1A1A1A] block">
                    Tipo de Dependencia
                  </label>
                  <div className="px-3.5 py-2.5 text-xs font-black uppercase tracking-wider bg-gray-100 border border-gray-300 text-gray-700 flex items-center justify-between">
                    <span>Fiscal / Pública</span>
                    <span className="text-[9px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 border border-blue-200">
                      Unidad Educativa Fiscal
                    </span>
                  </div>
                  <span className="text-[9px] text-gray-500 block">Régimen público boliviano (gratuito, sin cobro de pensiones)</span>
                </div>

                {/* Departamento */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[#1A1A1A] block">
                    Departamento (Bolivia) <span className="text-red-500">*</span>
                  </label>
                  <SwissSelect
                    value={formValues.department}
                    placeholder="Seleccione departamento..."
                    onChange={handleDepartmentChange}
                    options={[
                      { value: 'CHUQUISACA', label: 'Chuquisaca' },
                      { value: 'LA_PAZ', label: 'La Paz' },
                      { value: 'COCHABAMBA', label: 'Cochabamba' },
                      { value: 'SANTA_CRUZ', label: 'Santa Cruz' },
                      { value: 'POTOSI', label: 'Potosí' },
                      { value: 'ORURO', label: 'Oruro' },
                      { value: 'TARIJA', label: 'Tarija' },
                      { value: 'BENI', label: 'Beni' },
                      { value: 'PANDO', label: 'Pando' },
                    ]}
                  />
                </div>

                {/* Municipio Dinámico con opción "+ OTRO" */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[#1A1A1A] block">
                    Municipio <span className="text-red-500">*</span>
                  </label>
                  <SwissSelect
                    value={formValues.municipality}
                    placeholder="Seleccione municipio..."
                    onChange={(val) => setValue('municipality', val, { shouldValidate: true })}
                    options={[
                      ...currentMunicipalities.map((m) => ({ value: m, label: m })),
                      { value: 'OTRO', label: '+ OTRO MUNICIPIO...' },
                    ]}
                  />
                  {formValues.municipality === 'OTRO' && (
                    <div className="mt-2 space-y-1 animate-in fade-in">
                      <input
                        value={formValues.customMunicipality}
                        onChange={(e) => setValue('customMunicipality', e.target.value.toUpperCase(), { shouldValidate: true })}
                        placeholder="ESCRIBA EL NOMBRE DEL MUNICIPIO..."
                        className="w-full px-3 py-2 text-xs uppercase bg-white border border-uecg-blue focus:outline-none"
                      />
                      <span className="text-[9px] text-gray-500 block">Especifique el municipio no listado</span>
                    </div>
                  )}
                  {errors.municipality && <p className="text-[10px] font-bold text-red-500">{errors.municipality.message}</p>}
                </div>

                {/* Distrito Educativo Dinámico con opción "+ OTRO" */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[#1A1A1A] block">
                    Distrito Educativo <span className="text-red-500">*</span>
                  </label>
                  <SwissSelect
                    value={formValues.district}
                    placeholder="Seleccione distrito..."
                    onChange={(val) => setValue('district', val, { shouldValidate: true })}
                    options={[
                      ...currentDistricts.map((d) => ({ value: d, label: d })),
                      { value: 'OTRO', label: '+ OTRO DISTRITO...' },
                    ]}
                  />
                  {formValues.district === 'OTRO' && (
                    <div className="mt-2 space-y-1 animate-in fade-in">
                      <input
                        value={formValues.customDistrict}
                        onChange={(e) => setValue('customDistrict', e.target.value.toUpperCase(), { shouldValidate: true })}
                        placeholder="ESCRIBA EL DISTRITO EDUCATIVO..."
                        className="w-full px-3 py-2 text-xs uppercase bg-white border border-uecg-blue focus:outline-none"
                      />
                      <span className="text-[9px] text-gray-500 block">Especifique el distrito educativo no listado</span>
                    </div>
                  )}
                  {errors.district && <p className="text-[10px] font-bold text-red-500">{errors.district.message}</p>}
                </div>

                {/* Dirección Física */}
                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[#1A1A1A] block">
                    Dirección Física del Colegio <span className="text-red-500">*</span>
                  </label>
                  <input
                    value={formValues.address}
                    onChange={(e) => setValue('address', e.target.value.toUpperCase(), { shouldValidate: true })}
                    placeholder="EJ. ZONA VILLA ARMONÍA, CALLE PRINCIPAL #123"
                    className="w-full px-3.5 py-2.5 text-xs uppercase font-medium bg-gray-50 border border-gray-300 focus:border-uecg-blue focus:bg-white focus:outline-none transition-colors"
                  />
                  {errors.address && <p className="text-[10px] font-bold text-red-500">{errors.address.message}</p>}
                </div>

                {/* Turnos Operativos (Turno Mañana activo, otros no cliqueables) */}
                <div className="space-y-2 md:col-span-2 pt-3 border-t border-gray-200">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black uppercase tracking-widest text-[#1A1A1A] block">
                      Turnos Operativos Habilitados <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[9px] text-gray-500">UECG opera exclusivamente en Turno Mañana</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="px-4 py-2 text-xs font-black uppercase tracking-wider border bg-uecg-blue text-white border-uecg-blue shadow-sm cursor-default"
                    >
                      ✓ Turno Mañana (Activo)
                    </button>
                    <button
                      type="button"
                      disabled
                      title="No habilitado en este establecimiento"
                      className="px-4 py-2 text-xs font-black uppercase tracking-wider border bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed opacity-60"
                    >
                      Turno Tarde (No Habilitado)
                    </button>
                    <button
                      type="button"
                      disabled
                      title="No habilitado en este establecimiento"
                      className="px-4 py-2 text-xs font-black uppercase tracking-wider border bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed opacity-60"
                    >
                      Turno Noche (No Habilitado)
                    </button>
                  </div>
                </div>

                {/* Niveles Educativos (Primaria y Secundaria elegibles, Inicial no cliqueable) */}
                <div className="space-y-2 md:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black uppercase tracking-widest text-[#1A1A1A] block">
                      Niveles Educativos Autorizados <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[9px] text-gray-500">Solo Primaria y Secundaria autorizados en la UECG</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled
                      title="Nivel Inicial no autorizado en este establecimiento"
                      className="px-4 py-2 text-xs font-black uppercase tracking-wider border bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed opacity-60 flex items-center gap-1.5"
                    >
                      Inicial en Familia Comunitaria (No Autorizado)
                    </button>
                    {[
                      { id: 'PRIMARIA', label: 'Primaria Comunitaria Vocacional' },
                      { id: 'SECUNDARIA', label: 'Secundaria Comunitaria Productiva' },
                    ].map((l) => {
                      const isSelected = formValues.levels?.includes(l.id);
                      return (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => toggleLevel(l.id)}
                          className={`px-4 py-2 text-xs font-black uppercase tracking-wider border cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-uecg-blue text-white border-uecg-blue shadow-sm'
                              : 'bg-gray-50 text-gray-700 border-gray-300 hover:bg-gray-100'
                          }`}
                        >
                          {isSelected ? '✓ ' : '+ '}{l.label}
                        </button>
                      );
                    })}
                  </div>
                  {errors.levels && <p className="text-[10px] font-bold text-red-500">{errors.levels.message}</p>}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Operación & Asistencia */}
          {currentStep === 3 && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="border-b border-gray-200 pb-4">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-blue-50 text-uecg-blue border border-blue-200 text-[10px] font-black uppercase tracking-wider mb-2">
                  <Sliders className="w-3.5 h-3.5" /> Parámetros del Motor Operativo
                </div>
                <h2 className="text-xl font-black text-[#1A1A1A] tracking-tight uppercase">
                  3. Reglas de Horarios y Control de Asistencia
                </h2>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  Configure cómo se asignan los salones de clase y los márgenes de tolerancia para el escáner QR móvil.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Modo de Programación */}
                <div className="space-y-2 md:col-span-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[#1A1A1A] block">
                    Modo de Programación y Asignación de Aulas
                  </label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label
                      onClick={() => setValue('schedulingMode', 'FIXED_BASE')}
                      className={`p-4 border cursor-pointer flex flex-col justify-between gap-3 transition-all ${
                        formValues.schedulingMode === 'FIXED_BASE'
                          ? 'border-uecg-blue bg-blue-50/50 ring-2 ring-uecg-blue shadow-sm'
                          : 'border-gray-200 bg-gray-50 hover:bg-gray-100'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-wider text-uecg-blue">
                          1. Aula Fija / Tradicional (Recomendado)
                        </span>
                        {formValues.schedulingMode === 'FIXED_BASE' && (
                          <CheckCircle2 className="w-4 h-4 text-uecg-blue" />
                        )}
                      </div>
                      <p className="text-[11px] text-gray-600 leading-relaxed">
                        Cada curso (ej. 3ro A) tiene su salón permanente asignado. Los profesores rotan de aula salvo en materias especiales (Computación, Canchas).
                      </p>
                    </label>

                    <label
                      onClick={() => setValue('schedulingMode', 'DYNAMIC')}
                      className={`p-4 border cursor-pointer flex flex-col justify-between gap-3 transition-all ${
                        formValues.schedulingMode === 'DYNAMIC'
                          ? 'border-uecg-blue bg-blue-50/50 ring-2 ring-uecg-blue shadow-sm'
                          : 'border-gray-200 bg-gray-50 hover:bg-gray-100'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-wider text-uecg-blue">
                          2. Aulas Dinámicas / Rotativas
                        </span>
                        {formValues.schedulingMode === 'DYNAMIC' && (
                          <CheckCircle2 className="w-4 h-4 text-uecg-blue" />
                        )}
                      </div>
                      <p className="text-[11px] text-gray-600 leading-relaxed">
                        Los alumnos se desplazan de aula en aula según la materia y el profesor titular de cada salón o laboratorio temático.
                      </p>
                    </label>
                  </div>
                </div>

                {/* Tolerancias */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[#1A1A1A] block">
                    Tolerancia de Atraso (Minutos)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={180}
                    {...register('lateToleranceMinutes')}
                    placeholder="5"
                    className="w-full px-3.5 py-2.5 text-xs font-mono bg-gray-50 border border-gray-300 focus:border-uecg-blue focus:bg-white focus:outline-none transition-colors"
                  />
                  <span className="text-[9px] text-gray-500 block">Margen de gracia tras el toque de timbre (Puntual vs Atraso)</span>
                  {errors.lateToleranceMinutes && <p className="text-[10px] font-bold text-red-500">{errors.lateToleranceMinutes.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-widest text-[#1A1A1A] block">
                    Límite para Falta Injustificada (Minutos)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={180}
                    {...register('absentToleranceMinutes')}
                    placeholder="15"
                    className="w-full px-3.5 py-2.5 text-xs font-mono bg-gray-50 border border-gray-300 focus:border-uecg-blue focus:bg-white focus:outline-none transition-colors"
                  />
                  <span className="text-[9px] text-gray-500 block">Pasado este tiempo el escáner marcará falta automática</span>
                  {errors.absentToleranceMinutes && <p className="text-[10px] font-bold text-red-500">{errors.absentToleranceMinutes.message}</p>}
                </div>

                {/* Card de sugerencia: Horario de Invierno */}
                <div className="p-4 bg-blue-50/70 border border-blue-200 md:col-span-2 flex items-start gap-3">
                  <Snowflake className="w-5 h-5 text-uecg-blue shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h4 className="text-xs font-black uppercase tracking-wide text-uecg-blue">
                      Soporte Oficial para Horario de Invierno Ministerial
                    </h4>
                    <p className="text-[11px] text-gray-600 leading-relaxed">
                      El sistema incluye soporte nativo para activar el <strong>Horario de Invierno</strong> con un solo clic desde Dirección durante los meses de frío. Esto desplazará automáticamente <strong>+30 minutos</strong> la tolerancia de entrada sin alterar la estructura fija de los periodos.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Resumen y Puesta en Marcha */}
          {currentStep === 4 && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="border-b border-gray-200 pb-4">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-black uppercase tracking-wider mb-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Resumen de Puesta en Marcha
                </div>
                <h2 className="text-xl font-black text-[#1A1A1A] tracking-tight uppercase">
                  4. Confirmación y Registro Final
                </h2>
                <p className="text-xs text-gray-500 mt-1">
                  Revise los datos de acreditación institucional antes de inicializar la plataforma.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 border border-gray-200 bg-gray-50/80 space-y-1.5">
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-uecg-blue">
                    Directora General Titular (Rol: DIRECTOR)
                  </h4>
                  <p className="text-xs font-bold text-gray-900">{formValues.fullName}</p>
                  <p className="text-xs text-gray-600">CI: {formValues.ciNumber} {formValues.ciExpedition}</p>
                  <p className="text-xs font-mono text-gray-700 font-semibold">{formValues.email}</p>
                  {formValues.phoneNumber && (
                    <p className="text-xs text-gray-600">Tel: {formValues.phoneCountry} {formValues.phoneNumber}</p>
                  )}
                </div>

                <div className="p-4 border border-gray-200 bg-gray-50/80 space-y-1.5">
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-uecg-blue">
                    Unidad Educativa &bull; RUE
                  </h4>
                  <p className="text-xs font-bold text-gray-900">{formValues.institutionName}</p>
                  <p className="text-xs text-gray-600">Código RUE/SIE: <strong>{formValues.rueCode}</strong></p>
                  <p className="text-xs text-gray-600">Régimen: <strong>Fiscal / Pública</strong></p>
                  <p className="text-xs text-gray-600">
                    {formValues.department} &bull;{' '}
                    {formValues.municipality === 'OTRO'
                      ? formValues.customMunicipality?.toUpperCase()
                      : formValues.municipality}{' '}
                    ({formValues.district === 'OTRO'
                      ? formValues.customDistrict?.toUpperCase()
                      : formValues.district})
                  </p>
                </div>

                <div className="p-4 border border-gray-200 bg-gray-50/80 space-y-1.5 md:col-span-2">
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-uecg-blue">
                    Turnos, Niveles y Motor Operativo
                  </h4>
                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-gray-600">
                    <div><strong>Turno Habilitado:</strong> Turno Mañana</div>
                    <div><strong>Niveles Autorizados:</strong> {formValues.levels?.join(', ')}</div>
                    <div><strong>Horarios:</strong> {formValues.schedulingMode === 'FIXED_BASE' ? 'Aula Fija' : 'Aulas Dinámicas'}</div>
                    <div><strong>Tolerancia Asistencia:</strong> {formValues.lateToleranceMinutes} min atraso / {formValues.absentToleranceMinutes} min falta</div>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-blue-50/70 border-l-4 border-uecg-blue text-xs text-gray-700 leading-relaxed flex items-start gap-3">
                <Info className="w-5 h-5 text-uecg-blue shrink-0 mt-0.5" />
                <div>
                  <strong>Asistente Interactivo de Primera Gestión:</strong> Al hacer clic en <em>"Inicializar Colegio e Iniciar Sesión de Directora"</em>, el sistema creará tu sesión oficial con rol <strong>DIRECTOR</strong> y abrirá el <strong>Tour Interactivo (Driver.js)</strong> para guiarte paso a paso en la creación de cursos, profesores y asignaciones.
                </div>
              </div>
            </div>
          )}

          {/* Navigation Controls Footer */}
          <div className="flex items-center justify-between pt-6 border-t border-gray-200 mt-8">
            {currentStep > 1 ? (
              <button
                type="button"
                onClick={handlePrevStep}
                disabled={isSubmitting}
                className="px-5 py-2.5 text-xs font-black uppercase tracking-wider border border-gray-300 text-gray-800 hover:bg-gray-100 transition-colors flex items-center gap-2 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Anterior
              </button>
            ) : (
              <div />
            )}

            {currentStep < 4 ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="px-7 py-2.5 text-xs font-black uppercase tracking-wider bg-[#000089] text-white hover:bg-blue-800 transition-colors flex items-center gap-2 cursor-pointer shadow-md"
              >
                Siguiente <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-7 py-3 text-xs font-black uppercase tracking-wider bg-emerald-600 text-white hover:bg-emerald-700 transition-all flex items-center gap-2.5 cursor-pointer shadow-lg disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Registrando en Base de Datos...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" /> Inicializar Colegio e Iniciar Sesión de Directora
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </main>

      {/* BOTTOM FOOTER */}
      <footer className="relative z-10 max-w-5xl w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-white/20 pt-4 text-center sm:text-left">
        <p className="text-[10px] text-blue-200 tracking-wider uppercase font-medium">
          Unidad Educativa Colegio Che Guevara &bull; Plataforma Integral de Gestión Académica
        </p>
        <p className="text-[9px] text-blue-300/80 uppercase font-mono tracking-widest">
          Ley 070 &bull; Avelino Siñani - Elizardo Pérez
        </p>
      </footer>
    </div>
  );
}
