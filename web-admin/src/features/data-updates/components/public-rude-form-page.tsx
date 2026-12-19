import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import { FormProvider, useForm } from "react-hook-form";
import { User, MapPin, Users, CheckCircle2, AlertTriangle, ArrowRight, ArrowLeft, ShieldCheck, ClipboardCheck } from "lucide-react";
import { toast } from "sonner";
import { PublicUpdatesService } from "../api/public-updates.service";
import { Spinner, Button, DraftPrompt, Stepper } from "@/shared/ui";
import { useFormDraft } from "@/shared/hooks/use-form-draft";
import { useFormSteps } from "@/shared/hooks/use-form-steps";
import { useDocumentTitle } from "@/shared/hooks/use-document-title";
import { asApiError, type ApiError, apiErrorMessage } from "@/shared/api/api-error";
import { useResetOnChange } from "@/shared/hooks/use-reset-on-change";
import type { RudeFormValues } from "@/features/students/api/student.schema";
import { RUDE_STEP_FIELDS, stepWithError } from "@/features/students/api/student.schema";
import { changedFieldsResolver, type ChangedFieldsContext } from "../lib/changed-fields-resolver";
import StepIdentity from "@/features/students/components/public-form/steps/StepIdentity";
import StepAddressSocio from "@/features/students/components/public-form/steps/StepAddressSocio";
import StepGuardians from "@/features/students/components/public-form/steps/StepGuardians";
import type { PublicRudeForm } from "../types/data-updates.types";
import { buildProposed, snapshotToForm } from "../lib/rude-update-form";

/**
 * Enlace de actualización RUDE para la familia. Usa los mismos pasos que la
 * inscripción (todo el formulario oficial), precargados con el expediente, y
 * envía a revisión de Secretaría solo lo que se modificó.
 */

const STEPS = [
  { id: 1, title: "Estudiante", icon: User },
  { id: 2, title: "Domicilio y familia", icon: MapPin },
  { id: 3, title: "Tutores", icon: Users },
  { id: 4, title: "Enviar", icon: ClipboardCheck },
];

export function PublicRudeFormPage() {
  useDocumentTitle("Actualización de datos RUDE");
  const { token } = useParams({ strict: false }) as { token: string };

  const [done, setDone] = useState(false);
  // Copia de lo cargado, para enviar solo lo que la familia cambió.
  const [initial, setInitial] = useState<RudeFormValues | null>(null);
  const methods = useForm<RudeFormValues, ChangedFieldsContext>({
    mode: "onTouched",
    resolver: changedFieldsResolver,
    context: { initial },
  });
  // Leído en el render para que RHF lo mantenga actualizado.
  const { dirtyFields } = methods.formState;
  const changed = Object.keys(dirtyFields) as (keyof RudeFormValues)[];

  // Los datos ya están cargados: se puede ir a cualquier paso si lo escrito es válido.
  const { setContainer, ...steps } = useFormSteps({
    count: STEPS.length,
    free: true,
    validate: (current) => methods.trigger(RUDE_STEP_FIELDS[current], { shouldFocus: true }),
  });
  const { step } = steps;
  // Solo en esta pestaña: puede ser el celular o la computadora de otra persona.
  const draft = useFormDraft({
    draftKey: `rude-update:${token}`,
    scope: "tab",
    methods,
    step,
    // Solo lo que cambió la familia: las listas desplegables traen una opción marcada que nadie eligió.
    snapshot: () => {
      const values = methods.getValues();
      return { ...initial!, ...Object.fromEntries(changed.map((field) => [field, values[field]])) };
    },
    active: !!initial && changed.length > 0 && !done,
  });

  const { data: verifyData, isLoading, isError, error } = useQuery({
    queryKey: ["public_rude_verify", token],
    queryFn: () => PublicUpdatesService.verifyToken(token),
    retry: 1,
    enabled: !!token,
    // El enlace es de un solo uso lógico: no volver a pedir (y pisar lo escrito).
    refetchOnWindowFocus: false,
    staleTime: Infinity,
  });

  // La API responde { enrollmentId, rudeCode, student, formData } (la respuesta
  // estándar se desenvuelve en el servicio), pero se tolera el formato anidado.
  const payload = verifyData?.formData ? verifyData : verifyData?.data;

  // Se carga una sola vez, cuando llegan los datos actuales del expediente.
  useResetOnChange(
    [!!payload?.formData],
    () => {
      const fd = payload?.formData;
      if (!fd || initial) return;
      // Dos copias independientes: el formulario muta la suya, `initial` no se toca.
      methods.reset(snapshotToForm(fd));
      setInitial(snapshotToForm(fd));
    },
    { immediate: true },
  );

  const submitMutation = useMutation({
    mutationFn: (data: PublicRudeForm) => PublicUpdatesService.submitUpdate(token, data),
    onSuccess: (res) => {
      const n = res?.changesCount;
      toast.success(
        n ? `Se enviaron ${n} cambio${n === 1 ? "" : "s"} a revisión.` : "Formulario enviado a revisión exitosamente.",
      );
      setDone(true);
      draft.clear();
    },
    onError: (err: ApiError) => {
      toast.error(apiErrorMessage(err, "Error al enviar la actualización."));
    },
  });

  const handleSubmit = async () => {
    if (!(await methods.trigger())) {
      steps.show(stepWithError(methods.formState.errors) ?? step);
      toast.error("Hay datos con formato incorrecto: revisa los campos marcados en rojo.");
      return;
    }
    const proposed = initial ? buildProposed(initial, methods.getValues(), new Set<string>(changed)) : null;
    if (!proposed) {
      toast.info("No modificaste ningún dato. Si todo está correcto, puedes cerrar esta ventana.");
      return;
    }
    submitMutation.mutate(proposed);
  };

  // Mientras no estén cargados los datos actuales no se muestra el formulario
  // (evita campos vacíos que parezcan borrados).
  if (isLoading || (!isError && !initial)) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <Spinner size="md" label="" className="w-10 h-10 text-uecg-blue mb-4" />
        <p className="text-sm font-bold uppercase tracking-widest text-uecg-dark">Verificando enlace oficial RUDE...</p>
      </div>
    );
  }

  if (isError) {
    const errorMsg = apiErrorMessage(asApiError(error), "El enlace no es válido o ha expirado.");
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-red-200 p-8 shadow-sm text-center">
          <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-black uppercase tracking-tight text-red-700 mb-2">Enlace Inválido o Expirado</h2>
          <p className="text-xs text-slate-600 mb-6 leading-relaxed">{errorMsg}</p>
          <div className="text-caption font-bold text-slate-500 bg-slate-100 p-3 uppercase tracking-wider">
            Unidad Educativa Colegio Che Guevara
          </div>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 flex flex-col items-center py-8 px-4 sm:px-6">
      {/* Header Institucional */}
      <header className="w-full max-w-4xl mb-8 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-uecg-blue/10 border border-uecg-blue/20 text-uecg-blue text-micro font-black uppercase tracking-widest mb-3">
          <ShieldCheck className="w-3.5 h-3.5" /> Portal Oficial RUDE — Ministerio de Educación
        </div>
        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-uecg-dark">
          Actualización de Datos Estudiantiles
        </h1>
        <p className="text-xs text-slate-500 mt-1 uppercase tracking-wider font-semibold">
          Estudiante:{" "}
          <span className="text-uecg-blue font-bold">
            {payload?.student?.names} {payload?.student?.lastNamePaterno}
          </span>{" "}
          • Código RUDE: {payload?.rudeCode || "S/R"}
        </p>
      </header>

      <div ref={setContainer} className="w-full max-w-4xl bg-white border border-uecg-line shadow-sm">
        {done ? (
          <div className="text-center py-14 px-6 space-y-4">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-2">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-black uppercase tracking-tight text-uecg-dark">
              ¡Actualización Enviada a Secretaría!
            </h2>
            <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
              Los datos del estudiante han sido remitidos a la Unidad Educativa Colegio Che Guevara. Secretaría revisará
              y validará la información para la consolidación oficial del RUDE.
            </p>
            <span className="inline-block bg-slate-100 text-slate-600 px-4 py-2 text-micro font-bold uppercase tracking-widest">
              Puede cerrar esta ventana
            </span>
          </div>
        ) : draft.pending ? (
          <DraftPrompt
            savedAt={draft.pending.savedAt}
            what="la actualización"
            step={{ number: draft.pending.step, title: STEPS[draft.pending.step - 1]?.title ?? "" }}
            onResume={() => steps.show(draft.restore())}
            onDiscard={draft.clear}
          />
        ) : (
          <>
            <Stepper steps={STEPS} current={step} onStepClick={steps.goTo} canGoTo={steps.canGoTo} label="Pasos de la actualización" />

            <div className="p-6 sm:p-8">
              <FormProvider {...methods}>
                {step === 1 && <StepIdentity />}
                {step === 2 && <StepAddressSocio />}
                {step === 3 && <StepGuardians keepGuardiansOnLivesWithChange />}
              </FormProvider>
              {step === 4 && (
                <div className="space-y-4">
                  <h3 className="text-xs font-black uppercase tracking-widest text-uecg-blue">
                    Paso 4: Revise y envíe
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Se enviarán a Secretaría únicamente los datos que usted modificó. La información queda pendiente de
                    revisión y solo se incorpora al RUDE del estudiante cuando la Unidad Educativa la aprueba. Lo que
                    deje en blanco no borra los datos ya registrados.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-slate-100 pt-6 mt-8">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={steps.back}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-black uppercase tracking-wider text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Anterior
                  </button>
                ) : (
                  <div />
                )}

                {step < 4 ? (
                  <Button variant="primary" onClick={steps.next}>
                    Siguiente <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                ) : (
                  <Button variant="success" disabled={submitMutation.isPending} onClick={handleSubmit}>
                    {submitMutation.isPending ? (
                      <>
                        <Spinner size="md" label="" /> Guardando...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" /> Enviar Formulario a Revisión
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
