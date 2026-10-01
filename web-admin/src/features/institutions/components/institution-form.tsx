import { useEffect } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Building2,
  Save,
  MapPin,
  Phone,
  GraduationCap,
  Loader2,
  BookOpen,
  Clock,
  Award,
  UserCheck,
} from 'lucide-react';
import { useRouteContext } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { UsersService } from '@/features/users/api/users.service';
import type { User } from '@/features/users/types/users.types';
import { institutionSchema, type InstitutionFormValues } from '../schemas/institutions.schema';
import {
  MUNICIPALITIES_BY_DEPARTMENT,
  DISTRICTS_BY_DEPARTMENT,
} from '../schemas/setup-wizard.schema';
import type { Institution, InstitutionPayload } from '../types/institutions.types';
import SwissSelect from './swiss-select';

interface InstitutionFormProps {
  initialData: Institution | null;
  isSubmitting: boolean;
  onSubmit: (data: InstitutionPayload) => void;
  activeTab?: 'identity' | 'location' | 'operation';
}

const SHIFTS_CONFIG = [
  { value: 'MANANA', label: 'MAÑANA', enabled: true },
  { value: 'TARDE', label: 'TARDE', enabled: false, note: 'No autorizado en RUE' },
  { value: 'NOCHE', label: 'NOCHE', enabled: false, note: 'No autorizado en RUE' },
];

const LEVELS_CONFIG = [
  { value: 'INICIAL', label: 'INICIAL', enabled: false, note: 'No autorizado en RUE' },
  { value: 'PRIMARIA', label: 'PRIMARIA', enabled: true },
  { value: 'SECUNDARIA', label: 'SECUNDARIA', enabled: true },
];

export default function InstitutionForm({
  initialData,
  isSubmitting,
  onSubmit,
  activeTab,
}: InstitutionFormProps) {
  const { user } = useRouteContext({ from: '/_authenticated' });
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const { data: directorsResponse, isLoading: isLoadingDirectors } = useQuery({
    queryKey: ['directorsList'],
    queryFn: () => UsersService.getAll(1, 100, '', 'DIRECTOR'),
    enabled: isSuperAdmin,
  });

  const directorsList = (directorsResponse?.data || []).filter(
    (u: User) => u.status === 'ACTIVE'
  );

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<InstitutionFormValues>({
    resolver: zodResolver(institutionSchema) as Resolver<InstitutionFormValues>,
    defaultValues: {
      shifts: ['MANANA'],
      levels: ['PRIMARIA', 'SECUNDARIA'],
      dependencyType: 'FISCAL',
      department: 'CHUQUISACA',
      schedulingMode: 'FIXED_BASE',
      rueCode: '',
      name: '',
      municipality: 'Sucre',
      district: 'Sucre 1',
      address: '',
      phone: '',
      email: '',
      foundedYear: '',
      directorId: '',
      motto: 'Por una educación transformadora y de excelencia',
      logoUrl: '/assets/logo.svg',
      sealUrl: '',
    },
  });

  useEffect(() => {
    if (initialData) {
      reset({
        rueCode: initialData.rueCode,
        name: initialData.name,
        dependencyType: initialData.dependencyType || 'FISCAL',
        department: initialData.department,
        municipality: initialData.municipality,
        district: initialData.district,
        address: initialData.address,
        phone: initialData.phone || '',
        email: initialData.email || '',
        foundedYear: initialData.foundedYear || '',
        shifts: initialData.shifts,
        levels: initialData.levels,
        schedulingMode: initialData.schedulingMode,
        directorId: initialData.directorId || initialData.director?.id || '',
        motto: initialData.motto || 'Por una educación transformadora y de excelencia',
        logoUrl: initialData.logoUrl || '/assets/logo.svg',
        sealUrl: initialData.sealUrl || '',
      });
    }
  }, [initialData, reset]);

  const currentShifts = watch('shifts') || [];
  const currentLevels = watch('levels') || [];
  const currentDept = watch('department') || 'CHUQUISACA';
  const currentDepType = watch('dependencyType');

  // Listas dependientes del departamento seleccionado
  const availableMunicipalities = (
    MUNICIPALITIES_BY_DEPARTMENT[currentDept] || []
  ).map((m) => ({ value: m, label: m.toUpperCase() }));

  const availableDistricts = (
    DISTRICTS_BY_DEPARTMENT[currentDept] || []
  ).map((d) => ({ value: d, label: d.toUpperCase() }));

  const toggleArrayItem = (field: 'shifts' | 'levels', val: string) => {
    const currentArray = watch(field) || [];
    const newArray = currentArray.includes(val)
      ? currentArray.filter((i) => i !== val)
      : [...currentArray, val];
    setValue(field, newArray, { shouldValidate: true, shouldDirty: true });
  };

  const handleFormSubmit = (data: InstitutionFormValues) => {
    const payload: InstitutionPayload = {
      ...data,
      foundedYear: data.foundedYear ? Number(data.foundedYear) : null,
      email: data.email === '' ? undefined : data.email,
      phone: data.phone === '' ? undefined : data.phone,
      directorId: data.directorId ? data.directorId : null,
      motto: data.motto || null,
      logoUrl: data.logoUrl || null,
      sealUrl: data.sealUrl || null,
    };
    onSubmit(payload);
  };

  const showIdentity = !activeTab || activeTab === 'identity';
  const showLocation = !activeTab || activeTab === 'location';
  const showOperation = !activeTab || activeTab === 'operation';

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-col gap-6">
      <input type="hidden" {...register('department')} />
      <input type="hidden" {...register('dependencyType')} />
      <input type="hidden" {...register('municipality')} />
      <input type="hidden" {...register('district')} />

      {/* ========================================================= */}
      {/* 🏛️ SECCIÓN 1: IDENTIDAD INSTITUCIONAL Y DIRECCIÓN         */}
      {/* ========================================================= */}
      {showIdentity && (
        <>
          <section className="bg-white border border-uecg-line p-6 shadow-sm">
            <h2 className="text-[11px] font-black uppercase tracking-widest text-uecg-blue border-b border-uecg-line pb-2 mb-4 flex items-center gap-2">
              <Building2 className="w-4 h-4" /> Identidad Oficial
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-4">
                <label htmlFor="rueCode" className="label-swiss !mb-1.5 block">
                  Código RUE / SIE
                </label>
                <input
                  id="rueCode"
                  type="text"
                  {...register('rueCode')}
                  placeholder="Ej. 80730145"
                  aria-invalid={!!errors.rueCode}
                  aria-describedby={errors.rueCode ? 'rueCode-error' : undefined}
                  className={`w-full border bg-gray-50 px-3 py-2.5 text-uecg-text focus:outline-none text-xs font-black tracking-widest uppercase shadow-inner focus:bg-white ${
                    errors.rueCode ? 'border-red-500' : 'border-uecg-line focus:border-uecg-blue'
                  }`}
                  disabled={isSubmitting}
                />
                {errors.rueCode && (
                  <p id="rueCode-error" className="mt-1 text-[9px] text-red-500 font-bold uppercase">
                    {errors.rueCode.message}
                  </p>
                )}
              </div>

              <div className="md:col-span-8">
                <label htmlFor="name" className="label-swiss !mb-1.5 block">
                  Nombre Oficial de la Institución
                </label>
                <input
                  id="name"
                  type="text"
                  {...register('name')}
                  placeholder="Unidad Educativa..."
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? 'name-error' : undefined}
                  className={`w-full border bg-gray-50 px-3 py-2.5 text-uecg-text focus:outline-none text-xs font-black uppercase shadow-inner focus:bg-white ${
                    errors.name ? 'border-red-500' : 'border-uecg-line focus:border-uecg-blue'
                  }`}
                  disabled={isSubmitting}
                />
                {errors.name && (
                  <p id="name-error" className="mt-1 text-[9px] text-red-500 font-bold uppercase">
                    {errors.name.message}
                  </p>
                )}
              </div>

              <div className="md:col-span-8">
                <label htmlFor="dependencyType" className="label-swiss !mb-1.5 block">
                  Tipo de Dependencia
                </label>
                <SwissSelect
                  id="dependencyType"
                  value={currentDepType || 'FISCAL'}
                  onChange={(val) =>
                    setValue('dependencyType', val as 'FISCAL', {
                      shouldValidate: true,
                    })
                  }
                  options={[
                    { value: 'FISCAL', label: 'FISCAL (ESTATAL / PÚBLICA)' },
                  ]}
                  placeholder="-- DEPENDENCIA --"
                  disabled={isSubmitting}
                  hasError={!!errors.dependencyType}
                />
                <p className="mt-1 text-[8px] text-uecg-gray font-bold uppercase tracking-wider">
                  Régimen de acreditación oficial fiscal del Estado Plurinacional de Bolivia.
                </p>
              </div>

              <div className="md:col-span-4">
                <label htmlFor="foundedYear" className="label-swiss !mb-1.5 block">
                  Año de Fundación
                </label>
                <input
                  id="foundedYear"
                  type="number"
                  {...register('foundedYear')}
                  placeholder="Ej. 2005"
                  aria-invalid={!!errors.foundedYear}
                  aria-describedby={errors.foundedYear ? 'foundedYear-error' : undefined}
                  className={`w-full border bg-gray-50 px-3 py-2.5 text-uecg-text focus:outline-none text-xs font-black tracking-widest text-center shadow-inner focus:bg-white ${
                    errors.foundedYear ? 'border-red-500' : 'border-uecg-line focus:border-uecg-blue'
                  }`}
                  disabled={isSubmitting}
                />
                {errors.foundedYear && (
                  <p id="foundedYear-error" className="mt-1 text-[9px] text-red-500 font-bold uppercase">
                    {errors.foundedYear.message}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Parámetros Oficiales e Identidad Gráfica */}
          <section className="bg-white border border-uecg-line p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-uecg-line pb-2 mb-4">
              <h2 className="text-[11px] font-black uppercase tracking-widest text-uecg-blue flex items-center gap-2">
                <BookOpen className="w-4 h-4" /> Parámetros Oficiales e Identidad Gráfica
              </h2>
              <span className="text-[9px] font-black uppercase tracking-widest bg-blue-50 text-uecg-blue border border-blue-200 px-2 py-0.5">
                Libretas • RUDE • Carnets
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-8 flex flex-col gap-4">
                <div>
                  <label htmlFor="motto" className="label-swiss !mb-1.5 block">
                    Lema o Frase Institucional Oficial
                  </label>
                  <input
                    id="motto"
                    type="text"
                    {...register('motto')}
                    placeholder="Ej. Por una educación transformadora y de excelencia"
                    className="w-full border border-uecg-line bg-gray-50 px-3 py-2.5 text-uecg-text focus:outline-none text-xs font-bold uppercase shadow-inner focus:bg-white focus:border-uecg-blue"
                    disabled={isSubmitting}
                  />
                  <p className="mt-1 text-[9px] text-uecg-gray font-bold uppercase tracking-wider">
                    Se imprime en encabezados de reportes, credenciales y libretas electrónicas.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="logoUrl" className="label-swiss !mb-1.5 block">
                      Ruta del Logotipo Oficial (Vector/PNG)
                    </label>
                    <input
                      id="logoUrl"
                      type="text"
                      {...register('logoUrl')}
                      placeholder="/assets/logo.svg"
                      className="w-full border border-uecg-line bg-gray-50 px-3 py-2.5 text-uecg-text focus:outline-none text-xs font-mono shadow-inner focus:bg-white focus:border-uecg-blue"
                      disabled={isSubmitting}
                    />
                    <p className="mt-1 text-[9px] text-uecg-gray font-bold uppercase tracking-wider">
                      Logotipo oficial de la UECG (usado en documentos oficiales).
                    </p>
                  </div>
                  <div>
                    <label htmlFor="sealUrl" className="label-swiss !mb-1.5 block">
                      Ruta Sello Digital (Opcional)
                    </label>
                    <input
                      id="sealUrl"
                      type="text"
                      {...register('sealUrl')}
                      placeholder="Dejar vacío para rúbrica manual"
                      className="w-full border border-uecg-line bg-gray-50 px-3 py-2.5 text-uecg-text focus:outline-none text-xs font-mono shadow-inner focus:bg-white focus:border-uecg-blue"
                      disabled={isSubmitting}
                    />
                    <p className="mt-1 text-[9px] text-uecg-gray font-bold uppercase tracking-wider">
                      Espacio normalizado para sello y firma física al imprimir.
                    </p>
                  </div>
                </div>
              </div>

              {/* Previsualización del Logo Oficial */}
              <div className="md:col-span-4 bg-gray-50 border border-uecg-line p-4 flex flex-col items-center justify-center text-center">
                <span className="text-[8px] font-black uppercase tracking-widest text-uecg-gray mb-3">
                  Logotipo Institucional Activo
                </span>
                <div className="w-24 h-24 bg-white border border-uecg-line shadow-sm flex items-center justify-center p-2 mb-2">
                  <img
                    src={watch('logoUrl') || '/assets/logo.svg'}
                    alt="Logo UECG"
                    className="max-h-full max-w-full object-contain"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/assets/logo.svg';
                    }}
                  />
                </div>
                <span className="text-[9px] font-bold text-uecg-dark uppercase tracking-widest">
                  UECG Oficial
                </span>
                <span className="text-[8px] text-green-700 font-bold bg-green-50 border border-green-200 px-2 py-0.5 mt-1 uppercase">
                  ✓ Configuración Activa
                </span>
              </div>
            </div>
          </section>

          {/* Dirección Titular del Establecimiento (Directora General) */}
          <section className="bg-white border border-uecg-line p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-uecg-line pb-2 mb-4">
              <h2 className="text-[11px] font-black uppercase tracking-widest text-uecg-blue flex items-center gap-2">
                <Award className="w-4 h-4" /> Dirección Titular del Establecimiento
              </h2>
              {isSuperAdmin && (
                <span className="text-[9px] font-black uppercase tracking-widest bg-uecg-dark text-blue-300 border border-white/10 px-2.5 py-1">
                  Control Root / SIE
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Ficha Informativa de la Dirección Actual */}
              <div className="md:col-span-7 bg-gray-50 border border-uecg-line p-5 flex flex-col justify-between">
                <div>
                  <span className="text-[8px] font-black uppercase tracking-widest text-uecg-gray block">
                    Directora Titular en Ejercicio
                  </span>
                  <p className="text-sm font-black uppercase text-uecg-text mt-1">
                    {initialData?.director?.fullName || 'No asignada / Vacante'}
                  </p>
                  <div className="flex flex-wrap gap-4 mt-3 text-[10px] text-uecg-gray font-mono">
                    <span>
                      <strong className="text-uecg-text">CI:</strong> {initialData?.director?.ci || 'Sin CI registrado'}
                    </span>
                    <span>
                      <strong className="text-uecg-text">Correo:</strong> {initialData?.director?.email || 'Sin correo asignado'}
                    </span>
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-uecg-line flex items-center justify-between">
                  <span className="text-[9px] font-bold text-uecg-gray uppercase tracking-wider">
                    Estado de Titularidad
                  </span>
                  <span
                    className={`text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 border ${
                      initialData?.director
                        ? 'bg-green-50 text-green-700 border-green-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {initialData?.director ? 'Titular Activa' : 'Vacante'}
                  </span>
                </div>
              </div>

              {/* Panel de Reasignación de Autoridad (Solo SUPER_ADMIN) */}
              <div className="md:col-span-5 flex flex-col justify-between bg-white border border-uecg-line p-5">
                {isSuperAdmin ? (
                  <div className="flex flex-col h-full justify-between gap-4">
                    <div>
                      <label htmlFor="directorId" className="label-swiss !mb-1.5 block">
                        Reasignar Dirección Titular
                      </label>
                      <select
                        id="directorId"
                        {...register('directorId')}
                        disabled={isSubmitting || isLoadingDirectors}
                        className="w-full border border-uecg-line bg-gray-50 px-3 py-2.5 text-uecg-text focus:outline-none text-xs font-bold uppercase shadow-inner focus:bg-white focus:border-uecg-blue cursor-pointer"
                      >
                        <option value="">-- Sin Director Designado (Vacante) --</option>
                        {directorsList.map((dir) => (
                          <option key={dir.id} value={dir.id}>
                            {dir.fullName} ({dir.email})
                          </option>
                        ))}
                      </select>
                      <p className="mt-2 text-[8px] text-uecg-gray font-bold uppercase tracking-wider leading-relaxed">
                        Al reasignar la Dirección, la nueva titular asumirá inmediatamente la jefatura del establecimiento sin alterar el histórico ni las actas previas.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-uecg-line">
                      <UserCheck className="w-3.5 h-3.5 text-uecg-blue shrink-0" />
                      <span className="text-[9px] font-bold text-uecg-gray uppercase tracking-widest">
                        {directorsList.length} cuentas con rol DIRECTOR disponibles
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center p-4">
                    <span className="text-[10px] font-black uppercase tracking-widest text-uecg-gray block mb-1">
                      Designación Centralizada
                    </span>
                    <p className="text-[9px] font-bold text-uecg-gray/80 uppercase tracking-wider">
                      El relevo o nombramiento de la Dirección General es potestad exclusiva del Administrador Raíz del SIE.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>
        </>
      )}

      {/* ========================================================= */}
      {/* 📍 SECCIÓN 2: UBICACIÓN GEOGRÁFICA Y CONTACTO             */}
      {/* ========================================================= */}
      {showLocation && (
        <section className="bg-white border border-uecg-line p-6 shadow-sm">
          <h2 className="text-[11px] font-black uppercase tracking-widest text-uecg-blue border-b border-uecg-line pb-2 mb-4 flex items-center gap-2">
            <MapPin className="w-4 h-4" /> Ubicación Geográfica y Contacto
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="relative z-20">
              <label htmlFor="department" className="label-swiss !mb-1.5 block">
                Departamento
              </label>
              <SwissSelect
                id="department"
                value={currentDept || ''}
                onChange={(val) => {
                  setValue('department', val as InstitutionFormValues['department'], { shouldValidate: true });
                  // Restablecer municipio y distrito según el nuevo departamento
                  const munis = MUNICIPALITIES_BY_DEPARTMENT[val] || [];
                  const dists = DISTRICTS_BY_DEPARTMENT[val] || [];
                  setValue('municipality', munis[0] || '', { shouldValidate: true });
                  setValue('district', dists[0] || '', { shouldValidate: true });
                }}
                options={[
                  { value: 'CHUQUISACA', label: 'CHUQUISACA' },
                  { value: 'LA_PAZ', label: 'LA PAZ' },
                  { value: 'COCHABAMBA', label: 'COCHABAMBA' },
                  { value: 'SANTA_CRUZ', label: 'SANTA CRUZ' },
                  { value: 'POTOSI', label: 'POTOSÍ' },
                  { value: 'ORURO', label: 'ORURO' },
                  { value: 'TARIJA', label: 'TARIJA' },
                  { value: 'BENI', label: 'BENI' },
                  { value: 'PANDO', label: 'PANDO' },
                ]}
                placeholder="-- DEPARTAMENTO --"
                disabled={isSubmitting}
                hasError={!!errors.department}
              />
              {errors.department && (
                <p className="mt-1 text-[9px] text-red-500 font-bold uppercase">
                  {errors.department.message}
                </p>
              )}
            </div>

            <div className="relative z-20">
              <label htmlFor="municipality" className="label-swiss !mb-1.5 block">
                Municipio
              </label>
              <SwissSelect
                id="municipality"
                value={watch('municipality') || ''}
                onChange={(val) => setValue('municipality', val, { shouldValidate: true })}
                options={availableMunicipalities}
                placeholder="-- MUNICIPIO --"
                disabled={isSubmitting}
                hasError={!!errors.municipality}
              />
              {errors.municipality && (
                <p id="municipality-error" className="mt-1 text-[9px] text-red-500 font-bold uppercase">
                  {errors.municipality.message}
                </p>
              )}
            </div>

            <div className="relative z-20">
              <label htmlFor="district" className="label-swiss !mb-1.5 block">
                Distrito Educativo
              </label>
              <SwissSelect
                id="district"
                value={watch('district') || ''}
                onChange={(val) => setValue('district', val, { shouldValidate: true })}
                options={availableDistricts}
                placeholder="-- DISTRITO --"
                disabled={isSubmitting}
                hasError={!!errors.district}
              />
              {errors.district && (
                <p id="district-error" className="mt-1 text-[9px] text-red-500 font-bold uppercase">
                  {errors.district.message}
                </p>
              )}
            </div>

            <div className="md:col-span-3">
              <label htmlFor="address" className="label-swiss !mb-1.5 block">
                Dirección Exacta del Inmueble
              </label>
              <input
                id="address"
                type="text"
                {...register('address')}
                aria-invalid={!!errors.address}
                aria-describedby={errors.address ? 'address-error' : undefined}
                className={`w-full border bg-gray-50 px-3 py-2.5 text-uecg-text focus:outline-none text-xs font-bold uppercase shadow-inner focus:bg-white ${
                  errors.address ? 'border-red-500' : 'border-uecg-line focus:border-uecg-blue'
                }`}
                disabled={isSubmitting}
              />
              {errors.address && (
                <p id="address-error" className="mt-1 text-[9px] text-red-500 font-bold uppercase">
                  {errors.address.message}
                </p>
              )}
            </div>

            <div className="md:col-span-1">
              <label htmlFor="phone" className="label-swiss !mb-1.5 flex items-center gap-1.5 block">
                <Phone className="w-3 h-3" /> Teléfono de la Institución
              </label>
              <input
                id="phone"
                type="text"
                {...register('phone')}
                placeholder="Ej. 46452311"
                className="w-full border bg-gray-50 px-3 py-2.5 text-uecg-text focus:border-uecg-blue focus:outline-none text-xs font-bold tracking-widest shadow-inner focus:bg-white"
                disabled={isSubmitting}
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="email" className="label-swiss !mb-1.5 block">
                Correo Electrónico de la Institución
              </label>
              <input
                id="email"
                type="email"
                {...register('email')}
                placeholder="contacto@uecg.edu.bo"
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'email-error' : undefined}
                className={`w-full border bg-gray-50 px-3 py-2.5 text-uecg-text focus:outline-none text-xs font-bold lowercase shadow-inner focus:bg-white ${
                  errors.email ? 'border-red-500' : 'border-uecg-line focus:border-uecg-blue'
                }`}
                disabled={isSubmitting}
              />
              {errors.email && (
                <p id="email-error" className="mt-1 text-[9px] text-red-500 font-bold uppercase">
                  {errors.email.message}
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ========================================================= */}
      {/* 📚 SECCIÓN 3: OPERACIÓN ESCOLAR Y HORARIOS                */}
      {/* ========================================================= */}
      {showOperation && (
        <>
          {/* Autorizaciones de Operación RUE */}
          <section className="bg-white border border-uecg-line p-6 shadow-sm">
            <h2 className="text-[11px] font-black uppercase tracking-widest text-uecg-blue border-b border-uecg-line pb-2 mb-4 flex items-center gap-2">
              <GraduationCap className="w-4 h-4" /> Autorizaciones de Operación RUE
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
              <div>
                <span className="label-swiss !text-[10px] mb-3 flex items-center gap-1.5 block">
                  <Clock className="w-3.5 h-3.5" /> Turnos Operativos Autorizados
                </span>
                <div className="flex flex-col gap-2">
                  {SHIFTS_CONFIG.map(({ value, label, enabled, note }) => {
                    const isChecked = currentShifts.includes(value);
                    return (
                      <button
                        type="button"
                        key={value}
                        onClick={() => enabled && toggleArrayItem('shifts', value)}
                        disabled={isSubmitting || !enabled}
                        className={`flex items-center justify-between p-3.5 border transition-all text-left outline-none ${
                          !enabled
                            ? 'opacity-60 bg-gray-100/80 border-gray-200 cursor-not-allowed'
                            : isChecked
                            ? 'border-uecg-blue bg-blue-50/20 cursor-pointer shadow-sm'
                            : 'border-uecg-line bg-gray-50 hover:border-uecg-blue cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-4 h-4 border flex items-center justify-center shrink-0 ${
                              !enabled
                                ? 'border-gray-300 bg-gray-200'
                                : isChecked
                                ? 'bg-uecg-blue border-uecg-blue'
                                : 'border-gray-400 bg-white'
                            }`}
                          >
                            {isChecked && <div className="w-2 h-2 bg-white" />}
                          </div>
                          <span
                            className={`text-[11px] font-black uppercase tracking-widest ${
                              !enabled ? 'text-gray-400' : isChecked ? 'text-uecg-blue' : 'text-uecg-text'
                            }`}
                          >
                            Turno {label}
                          </span>
                        </div>
                        {!enabled && (
                          <span className="text-[8px] font-black uppercase tracking-widest px-2 py-0.5 bg-gray-200 text-gray-500 border border-gray-300">
                            {note}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {errors.shifts && (
                  <p className="mt-1.5 text-[9px] text-red-500 font-bold uppercase">
                    {errors.shifts.message}
                  </p>
                )}
              </div>

              <div>
                <span className="label-swiss !text-[10px] mb-3 flex items-center gap-1.5 block">
                  <GraduationCap className="w-3.5 h-3.5" /> Niveles Educativos Impartidos
                </span>
                <div className="flex flex-col gap-2">
                  {LEVELS_CONFIG.map(({ value, label, enabled, note }) => {
                    const isChecked = currentLevels.includes(value);
                    return (
                      <button
                        type="button"
                        key={value}
                        onClick={() => enabled && toggleArrayItem('levels', value)}
                        disabled={isSubmitting || !enabled}
                        className={`flex items-center justify-between p-3.5 border transition-all text-left outline-none ${
                          !enabled
                            ? 'opacity-60 bg-gray-100/80 border-gray-200 cursor-not-allowed'
                            : isChecked
                            ? 'border-uecg-blue bg-blue-50/20 cursor-pointer shadow-sm'
                            : 'border-uecg-line bg-gray-50 hover:border-uecg-blue cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-4 h-4 border flex items-center justify-center shrink-0 ${
                              !enabled
                                ? 'border-gray-300 bg-gray-200'
                                : isChecked
                                ? 'bg-uecg-blue border-uecg-blue'
                                : 'border-gray-400 bg-white'
                            }`}
                          >
                            {isChecked && <div className="w-2 h-2 bg-white" />}
                          </div>
                          <span
                            className={`text-[11px] font-black uppercase tracking-widest ${
                              !enabled ? 'text-gray-400' : isChecked ? 'text-uecg-blue' : 'text-uecg-text'
                            }`}
                          >
                            Educación {label}
                          </span>
                        </div>
                        {!enabled && (
                          <span className="text-[8px] font-black uppercase tracking-widest px-2 py-0.5 bg-gray-200 text-gray-500 border border-gray-300">
                            {note}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {errors.levels && (
                  <p className="mt-1.5 text-[9px] text-red-500 font-bold uppercase">
                    {errors.levels.message}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Motor de Horarios y Aulas */}
          <section className="bg-white border border-uecg-line p-6 shadow-sm">
            <h2 className="text-[11px] font-black uppercase tracking-widest text-uecg-blue border-b border-uecg-line pb-2 mb-4 flex items-center gap-2">
              <BookOpen className="w-4 h-4" /> Motor de Horarios y Aulas
            </h2>
            <div className="grid grid-cols-1 gap-4">
              <span className="label-swiss !mb-0 block">Modo de Asignación de Infraestructura</span>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label
                  className={`border p-5 cursor-pointer transition-colors flex gap-3 shadow-sm ${
                    watch('schedulingMode') === 'FIXED_BASE'
                      ? 'border-uecg-blue bg-blue-50/30'
                      : 'border-uecg-line bg-gray-50 hover:border-uecg-blue'
                  }`}
                >
                  <input
                    type="radio"
                    value="FIXED_BASE"
                    {...register('schedulingMode')}
                    className="mt-0.5 accent-uecg-blue w-4 h-4"
                    disabled={isSubmitting}
                  />
                  <div>
                    <h4
                      className={`text-xs font-black uppercase tracking-widest ${
                        watch('schedulingMode') === 'FIXED_BASE' ? 'text-uecg-blue' : 'text-uecg-dark'
                      }`}
                    >
                      Aula Base Fija (Tradicional)
                    </h4>
                    <p className="text-[10px] text-uecg-gray mt-1 leading-relaxed font-bold">
                      Cada curso tiene un salón asignado para todo el año lectivo.
                    </p>
                  </div>
                </label>

                <label
                  className={`border p-5 cursor-pointer transition-colors flex gap-3 shadow-sm ${
                    watch('schedulingMode') === 'DYNAMIC'
                      ? 'border-uecg-blue bg-blue-50/30'
                      : 'border-uecg-line bg-gray-50 hover:border-uecg-blue'
                  }`}
                >
                  <input
                    type="radio"
                    value="DYNAMIC"
                    {...register('schedulingMode')}
                    className="mt-0.5 accent-uecg-blue w-4 h-4"
                    disabled={isSubmitting}
                  />
                  <div>
                    <h4
                      className={`text-xs font-black uppercase tracking-widest ${
                        watch('schedulingMode') === 'DYNAMIC' ? 'text-uecg-blue' : 'text-uecg-dark'
                      }`}
                    >
                      Aulas Dinámicas (Rotativo)
                    </h4>
                    <p className="text-[10px] text-uecg-gray mt-1 leading-relaxed font-bold">
                      Los estudiantes rotan de salón según la materia y laboratorio.
                    </p>
                  </div>
                </label>
              </div>
              {errors.schedulingMode && (
                <p className="text-[9px] text-red-500 font-bold uppercase">
                  {errors.schedulingMode.message}
                </p>
              )}
            </div>
          </section>
        </>
      )}

      {/* Botón de Guardado */}
      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={isSubmitting}
          className="px-10 py-4 font-black uppercase tracking-widest text-[11px] bg-uecg-blue text-white hover:bg-uecg-dark transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50 outline-none cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Guardando Cambios...
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />{' '}
              {initialData ? 'Actualizar Ficha Institucional' : 'Registrar Colegio'}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
