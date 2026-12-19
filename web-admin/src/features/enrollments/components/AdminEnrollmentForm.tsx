import { useState, useEffect } from "react";
import { useForm, useWatch, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronRight, ChevronLeft, Save, CheckCircle, AlertTriangle } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";

// 1. Reutilizamos el Esquema y el Servicio de Estudiantes
import { RUDE_DEFAULTS, RUDE_STEP_FIELDS, rudeSchema, stepWithError } from "@/features/students/api/student.schema";
import type { RudeFormValues, RudePayload } from "@/features/students/api/student.schema";
import { StudentsService } from "@/features/students/api/students.service";
import { AcademicYearsService } from "@/features/academic-years/api/academic-years.service";

// 2. MAGIA FSD: Reutilizamos los MISMOS pasos del formulario público
import StepIdentity from "@/features/students/components/public-form/steps/StepIdentity";
import StepAddressSocio from "@/features/students/components/public-form/steps/StepAddressSocio";
import StepGuardians from "@/features/students/components/public-form/steps/StepGuardians";
import StepAcademic from "@/features/students/components/public-form/steps/StepAcademic";
import StepReview from "@/features/students/components/public-form/StepReview";
import { Button, DraftPrompt, DraftStatus, SkeletonDetail, Stepper } from '@/shared/ui'
import { useAuthStore } from '@/features/auth/store/auth.store'
import { useFormDraft } from '@/shared/hooks/use-form-draft'
import { useFormSteps } from '@/shared/hooks/use-form-steps'
import { DOCUMENT_REQUIREMENTS } from '../constants/document-requirements'

import { logger } from '@/shared/utils/logger'
import type { ApiError } from '@/shared/api/api-error'
import { apiErrorMessage } from '@/shared/api/api-error'
import { useStudentCheck } from "../hooks/use-student-check";
import { useUnsavedChanges } from "@/shared/hooks/use-unsaved-changes";

const STEPS = [
  { id: 1, title: "Identidad" },
  { id: 2, title: "Domicilio y familia" },
  { id: 3, title: "Tutores" },
  { id: 4, title: "Asignación" },
  { id: 5, title: "Revisar" },
];

export default function AdminEnrollmentForm() {
  const navigate = useNavigate();
  const [isSuccess, setIsSuccess] = useState(false);

  // Obtenemos la gestión activa silenciosamente (No se la pedimos a la secretaria)
  const { data: currentYear, isLoading: isLoadingYear } = useQuery({
    queryKey: ["currentAcademicYear"],
    queryFn: AcademicYearsService.getCurrent,
  });

  // Durante el cierre se puede inscribir a alumnos nuevos en la gestión siguiente (en planificación).
  const { data: planningYears = [], isLoading: isLoadingPlanning } = useQuery({
    queryKey: ["academicYears", "planning"],
    queryFn: async () => (await AcademicYearsService.getAll(1, 20, "")).data.filter((y) => y.status === "PLANNING"),
  });
  const [targetYearId, setTargetYearId] = useState<string | null>(null);
  // Sin gestión activa (el colegio se prepara) se inscribe en la que está en planificación.
  const yearId = targetYearId ?? currentYear?.id ?? planningYears[0]?.id;
  const yearOptions = [
    ...(currentYear ? [{ id: currentYear.id, label: `${currentYear.year} (vigente)` }] : []),
    ...planningYears.map((y) => ({ id: y.id, label: `${y.year} (${currentYear ? "próxima" : "en planificación"})` })),
  ];

  const methods = useForm<RudeFormValues>({
    resolver: zodResolver(rudeSchema),
    defaultValues: RUDE_DEFAULTS,
    mode: "onTouched",
  });

  // ¿La CI o el código RUDE ya son de alguien? Se avisa antes de llenar los cuatro pasos.
  const [ci, rudeCode, enrollmentType] = useWatch({ control: methods.control, name: ["ci", "rudeCode", "enrollmentType"] });
  const usesRudeCode = enrollmentType === "TRASPASO" || enrollmentType === "ANTIGUO";
  const check = useStudentCheck({ ci, rudeCode: usesRudeCode ? rudeCode : "", academicYearId: yearId });

  // 🔥 SISTEMA DE RASTREO DE ERRORES (CHIVATO)
  const { errors, isDirty } = methods.formState;

  const { setContainer, ...steps } = useFormSteps({
    count: STEPS.length,
    validate: async (step) => {
      const valid = await methods.trigger(RUDE_STEP_FIELDS[step], { shouldFocus: true });
      if (step === 1 && check.ciBlocked) {
        methods.setFocus("ci");
        return false;
      }
      if (step === 4 && check.rudeBlocked) {
        methods.setFocus("rudeCode");
        return false;
      }
      return valid;
    },
  });

  // Borrador en este navegador, por persona: en Secretaría se comparten equipos.
  const userId = useAuthStore((s) => s.user?.id);
  const draft = useFormDraft<RudeFormValues>({
    draftKey: userId ? `enrollment:${userId}` : null,
    scope: "browser",
    methods,
    step: steps.step,
    extra: targetYearId ?? undefined,
    active: isDirty && !isSuccess,
  });
  useUnsavedChanges(isDirty && !isSuccess, {
    label: "la ficha de inscripción",
    savesDraft: true,
    save: async () => draft.save(),
    discard: draft.clear,
  });

  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      logger.debug("🛑 ERRORES DE VALIDACIÓN ZOD QUE BLOQUEAN EL SUBMIT:", errors);
    }
  }, [errors]);

  const mutation = useMutation({
    mutationFn: (data: RudePayload) => StudentsService.registerPublicRude(yearId!, data),
    onSuccess: () => {
      setIsSuccess(true);
      draft.clear();
    },
    onError: (error: ApiError) => {
      const msg = apiErrorMessage(error, "No se pudo registrar la inscripción");
      toast.error(typeof msg === "string" ? msg : msg[0]);
    },
  });

  if (isLoadingYear || isLoadingPlanning) {
    return (
      <SkeletonDetail sections={2} label="Preparando la ficha de inscripción" />
    );
  }

  if (!yearId) {
    return (
      <div className="border border-red-200 bg-red-50 p-8 text-center mt-10">
        <AlertTriangle className="w-12 h-12 text-red-600 mx-auto mb-4" />
        <h2 className="text-lg font-black uppercase tracking-tight text-red-600">No hay gestión para inscribir</h2>
        <p className="text-xs font-bold text-uecg-text mt-2 uppercase tracking-widest leading-relaxed">
          Dirección debe crear la gestión escolar (activa o en planificación) antes de inscribir estudiantes.
        </p>
      </div>
    );
  }

  if (isSuccess) {
    return (
      <div className="bg-white p-10 border border-uecg-line text-center shadow-sm">
        <CheckCircle className="w-20 h-20 text-uecg-blue mx-auto mb-6" />
        <h2 className="text-3xl font-black uppercase tracking-tighter text-uecg-dark">Registro Guardado</h2>
        <p className="mt-4 text-sm font-bold text-uecg-gray uppercase tracking-widest leading-relaxed max-w-lg mx-auto">
          El formulario RUDE ha sido ingresado al sistema. La solicitud se encuentra en la bandeja para que
          ingrese el código oficial del SIE.
        </p>
        <div className="mt-8 flex justify-center gap-4">
          <Button variant="secondary" size="lg"
            onClick={() => {
              methods.reset();
              steps.reset();
              setIsSuccess(false);
            }}
          >
            Registrar Otro Alumno
          </Button>
          <Button variant="dark" size="lg"
            onClick={() => navigate({ to: "/enrollments" })}
          >
            Ir a la Bandeja
          </Button>
        </div>
      </div>
    );
  }

  if (draft.pending) {
    const { savedAt, step, values, extra } = draft.pending;
    const name = [values.names, values.lastNamePaterno].filter(Boolean).join(" ").toUpperCase();
    return (
      <DraftPrompt
        savedAt={savedAt}
        what={name ? `la ficha de ${name}` : "una ficha"}
        step={{ number: step, title: STEPS[step - 1]?.title ?? "" }}
        onResume={() => {
          // La gestión elegida, si todavía se puede inscribir en ella: el curso depende de ella.
          if (extra && planningYears.some((y) => y.id === extra)) setTargetYearId(extra);
          steps.show(draft.restore());
        }}
        onDiscard={draft.clear}
      />
    );
  }

  return (
    <div ref={setContainer} className="w-full scroll-mt-20 bg-white border border-uecg-line shadow-sm flex flex-col">
      <Stepper steps={STEPS} current={steps.step} onStepClick={steps.goTo} canGoTo={steps.canGoTo} label="Pasos de la inscripción" />

      {yearOptions.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 px-8 pt-6">
          <span className="text-micro font-black uppercase tracking-widest text-uecg-secondary">Inscribir en la gestión</span>
          {yearOptions.map((y) => (
            <button
              key={y.id}
              type="button"
              onClick={() => {
                setTargetYearId(y.id === currentYear?.id ? null : y.id);
                methods.setValue("classroomId", "");
              }}
              className={`px-3 py-1.5 border text-caption font-black ${yearId === y.id ? "bg-uecg-blue text-white border-uecg-blue" : "border-uecg-line text-uecg-text hover:bg-uecg-surface"}`}
            >
              {y.label}
            </button>
          ))}
        </div>
      )}

      <FormProvider {...methods}>
        <form
          // 🔥 SE AÑADE EL MANEJADOR ONERROR AQUÍ
          onSubmit={methods.handleSubmit(
            (data) => {
              if (check.ciBlocked) return steps.show(1);
              if (check.rudeBlocked) return steps.show(4);
              mutation.mutate(data as RudePayload);
            },
            (formErrors) => {
              logger.error("🛑 FORMULARIO RECHAZADO POR:", formErrors);
              steps.show(stepWithError(formErrors) ?? steps.step);
              toast.error("Faltan datos obligatorios o hay datos con formato incorrecto. Revisa los campos marcados en rojo.");
            }
          )}
          className="p-8 flex-1 flex flex-col"
        >
          <div className="flex-1">
            {steps.step === 1 && <StepIdentity ciStatus={check.ciStatus} />}
            {steps.step === 2 && <StepAddressSocio />}
            {steps.step === 3 && <StepGuardians />}
            {/* Se inyecta la gestión silenciosamente al paso académico */}
            {steps.step === 4 && <StepAcademic academicYearId={yearId!} rudeStatus={check.rudeStatus} />}
            {steps.step === 5 && (
              <StepReview
                academicYearId={yearId!}
                onEdit={steps.show}
                documents={(type) => DOCUMENT_REQUIREMENTS[type] ?? DOCUMENT_REQUIREMENTS.NUEVO}
              />
            )}
          </div>

          <div className="mt-10 pt-6 border-t border-uecg-line flex flex-wrap items-center justify-between gap-3">
            <Button variant="secondary" size="lg"
              onClick={steps.back}
              disabled={steps.step === 1}
            >
              <ChevronLeft className="w-4 h-4" /> Atrás
            </Button>

            <DraftStatus savedAt={draft.savedAt} dirty={isDirty} />

            {!steps.isLast ? (
              <Button key="next" variant="dark" size="lg"
                onClick={steps.next}
              >
                Siguiente <ChevronRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button key="submit" variant="primary" size="lg"
                // Al guardar se muestra la pantalla de éxito: no hace falta «✓ Guardado» en el botón.
                type="submit"
                loading={mutation.isPending}
                loadingText="Guardando ficha…"
                rightIcon={<Save className="w-4 h-4" />}
              >
                Guardar Ficha Manual
              </Button>
            )}
          </div>
        </form>
      </FormProvider>
    </div>
  );
}
