import { Link } from "@tanstack/react-router";
import { AlertTriangle, Building2, MessageCircle, PowerOff, Send, Smartphone, UserX, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useCampaignSettings } from "@/features/institutions";
import { classroomLabel } from "@/features/discipline/lib/classroom-label";
import { WhatsappPendingDialog } from "@/features/students/components/whatsapp-pending-dialog";
import { confirm, Button, Skeleton, SwissFormSelect } from "@/shared/ui";
import { DrawerShell } from "@/shared/ui/drawer-shell";
import { plural } from "@/shared/lib/batch";
import { useBroadcastCenter } from "../hooks/use-broadcast-center";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

function ReachRow({ icon: Icon, label, hint, value, tone }: { icon: LucideIcon; label: string; hint: string; value: number; tone: string }) {
  return (
    <li className="flex items-center gap-3 p-3">
      <Icon className={`w-4 h-4 shrink-0 ${tone}`} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-bold text-uecg-text">{label}</span>
        <span className="block text-caption text-uecg-gray">{hint}</span>
      </span>
      <span className="text-lg font-black tabular-nums text-uecg-text">{value}</span>
    </li>
  );
}

/**
 * «Pedir actualización» (DECISIONES_UX §8): a un curso, viendo antes a quién llega, o a todos
 * los tutores con confirmación. Se usa pocas veces al año, por eso vive en un cajón.
 */
export function RequestUpdateDrawer({ isOpen, onClose }: Props) {
  const center = useBroadcastCenter(isOpen);
  const { classroomId, preview, isSending } = center;
  // Con la actualización cerrada no se envían enlaces ni avisos (la API también lo bloquea).
  const { settings, isLoading: isLoadingCampaign } = useCampaignSettings();
  const closed = !isLoadingCampaign && !settings?.enableDigitalRudeUpdates;
  const reach = preview.data;

  const sendToClassroom = async () => {
    if (await center.send(classroomId)) onClose();
  };

  const sendToAll = async () => {
    const ok = await confirm({
      title: "¿Pedir la actualización a todos los tutores?",
      consequences: [
        "Llega un aviso al celular de cada tutor que tiene la app.",
        "A los tutores sin la app no les llega nada: para ellos usa el aviso por curso.",
        "Un aviso enviado no se puede retirar.",
      ],
      typeToConfirm: "ENVIAR",
      tone: "danger",
      confirmLabel: "Enviar a todos",
    });
    if (ok && (await center.send(null))) onClose();
  };

  return (
    <>
      <DrawerShell isOpen={isOpen} onClose={onClose} title="Pedir actualización" kicker="Fichas RUDE" isSubmitting={isSending} maxWidth="max-w-[480px]">
        <div className="flex flex-col gap-6 p-4 sm:p-6">
          <p className="text-xs leading-relaxed text-uecg-gray">
            El tutor recibe un enlace para revisar y corregir los datos de su hijo. Lo que envíe llega a esta
            pantalla, en «En revisión», y no cambia la ficha hasta que lo apruebes.
          </p>

          {closed && (
            <div role="status" className="flex items-start gap-3 border border-uecg-warning/25 bg-uecg-warning-soft p-4 text-xs text-uecg-warning">
              <PowerOff className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                La actualización de fichas por los tutores está apagada, así que no se pueden enviar avisos.{" "}
                <Link to="/settings" className="font-black underline underline-offset-4">
                  Encenderla en Configuración
                </Link>
              </p>
            </div>
          )}

          <section className="flex flex-col gap-4 border border-uecg-line p-4" aria-labelledby="request-classroom">
            <h3 id="request-classroom" className="flex items-center gap-2 text-caption font-black uppercase tracking-widest text-uecg-text">
              <Users className="w-4 h-4 text-uecg-blue" aria-hidden="true" /> Pedir a un curso
            </h3>
            <div>
              <label htmlFor="request-classroom-select" className="label-swiss !mb-1.5 block">Curso</label>
              <SwissFormSelect
                id="request-classroom-select"
                value={classroomId}
                onChange={(e) => center.setClassroomId(e.target.value)}
                options={center.classrooms.map((c) => ({ value: c.id, label: classroomLabel(c) }))}
                placeholder={center.isLoadingClassrooms ? "Cargando cursos…" : "Elige un curso"}
                disabled={closed || isSending || center.isLoadingClassrooms}
              />
            </div>

            {classroomId && preview.isLoading && <Skeleton className="h-32 w-full" />}
            {classroomId && preview.isError && (
              <p role="alert" className="text-xs font-bold text-uecg-danger">No se pudo calcular a quién llega el aviso. Elige el curso de nuevo.</p>
            )}
            {classroomId && reach && (
              <div>
                <p className="mb-2 text-xs font-bold text-uecg-text">
                  {reach.total === 0 ? "No hay tutores por avisar en este curso." : `Se avisará por ${plural(reach.total, "estudiante", "estudiantes")}:`}
                </p>
                {reach.total > 0 && (
                  <ul className="divide-y divide-uecg-line border border-uecg-line">
                    <ReachRow icon={Smartphone} tone="text-uecg-blue" label="Por la app" hint="Les llega solo, al celular" value={reach.projection.push} />
                    <ReachRow icon={MessageCircle} tone="text-uecg-success" label="Por WhatsApp" hint="Tú envías cada mensaje, ya escrito" value={reach.projection.whatsapp} />
                    {reach.projection.unreachable > 0 && (
                      <ReachRow icon={UserX} tone="text-uecg-danger" label="Sin contacto" hint="No tienen app ni teléfono registrado" value={reach.projection.unreachable} />
                    )}
                  </ul>
                )}
              </div>
            )}

            <Button
              variant="primary"
              onClick={() => void sendToClassroom()}
              loading={isSending && !!classroomId}
              loadingText="Enviando…"
              leftIcon={<Send className="w-4 h-4" />}
              disabled={closed || isSending || !reach?.total}
            >
              Enviar al curso
            </Button>
          </section>

          <section className="flex flex-col gap-3 border border-uecg-line p-4" aria-labelledby="request-all">
            <h3 id="request-all" className="flex items-center gap-2 text-caption font-black uppercase tracking-widest text-uecg-text">
              <Building2 className="w-4 h-4 text-uecg-blue" aria-hidden="true" /> Pedir a todos los tutores
            </h3>
            <p className="flex items-start gap-2 text-xs leading-relaxed text-uecg-gray">
              <AlertTriangle className="w-4 h-4 shrink-0 text-uecg-warning" aria-hidden="true" />
              Solo por la app y a todo el colegio. Úsalo una vez, al empezar la gestión.
            </p>
            <Button variant="secondary" onClick={() => void sendToAll()} disabled={closed || isSending}>
              Pedir a todos
            </Button>
          </section>
        </div>
      </DrawerShell>

      {center.whatsappTasks.length > 0 && (
        <WhatsappPendingDialog tasks={center.whatsappTasks} onClose={center.clearWhatsappTasks} />
      )}
    </>
  );
}
