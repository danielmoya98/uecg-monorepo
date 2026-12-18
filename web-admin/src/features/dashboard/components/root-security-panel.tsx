import { AnimatedNumber } from '@/shared/ui'
import { Link } from "@tanstack/react-router";
import { ShieldAlert, MonitorSmartphone, BellRing, Flame, Plug, Megaphone, ArrowRight } from "lucide-react";
import type { RootStats } from "../types/dashboard.types";
import { Tooltip } from "@/shared/ui/tooltip";

interface Props {
  stats: RootStats | undefined;
}

const Pill = ({ ok, label }: { ok: boolean; label: string }) => (
  <span
    className={`inline-flex items-center gap-1.5 border px-2 py-1 text-micro font-black uppercase tracking-widest ${
      ok ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700"
    }`}
  >
    <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-emerald-600" : "bg-amber-600"}`} />
    {label}
  </span>
);

/** Seguridad, comunicación, integraciones y actividad de 7 días del Centro de Mando. */
export default function RootSecurityPanel({ stats }: Props) {
  const security = stats?.security;
  const comms = stats?.communications;
  const integrations = stats?.integrations;
  const activity = stats?.activity7d ?? [];
  const max = Math.max(1, ...activity.map((d) => d.total));

  if (!security && !comms && activity.length === 0) return null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      {/* Actividad 7 días */}
      <div className="flex flex-col xl:col-span-2 border border-uecg-line bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-uecg-text">
            <Flame className="w-4 h-4 text-uecg-blue" /> Actividad de los últimos 7 días
          </span>
          <Link to="/audit" className="flex items-center gap-1 text-micro font-black uppercase tracking-wider text-uecg-blue hover:underline">
            Auditoría <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
        <div className="flex flex-1 items-stretch gap-2 min-h-[11rem]" role="img" aria-label="Acciones registradas por día">
          {activity.map((d) => {
            const height = Math.max((d.total / max) * 100, d.total > 0 ? 6 : 2);
            const errorShare = d.total > 0 ? (d.errors / d.total) * 100 : 0;
            const label = new Date(`${d.day}T12:00:00`).toLocaleDateString("es-BO", { weekday: "short", day: "numeric" });
            return (
              <Tooltip key={d.day} content={`${d.total} acciones · ${d.errors} con error`}>
              <div className="flex flex-1 flex-col items-center gap-1.5 outline-none focus-visible:ring-2 focus-visible:ring-uecg-blue" tabIndex={0}>
                <span className="text-micro tabular-nums font-bold text-uecg-gray">{d.total}</span>
                <div className="relative w-full flex-1 min-h-28">
                  <div className="absolute inset-x-0 bottom-0 overflow-hidden bg-uecg-blue/80 transition-all duration-500 hover:bg-uecg-blue" style={{ height: `${height}%` }}>
                    {errorShare > 0 && <div className="absolute bottom-0 w-full bg-rose-500" style={{ height: `${errorShare}%` }} />}
                  </div>
                </div>
                <span className="text-micro font-black uppercase tracking-widest text-uecg-gray">{label}</span>
              </div>
              </Tooltip>
            );
          })}
        </div>
        <p className="mt-3 flex items-center gap-3 text-micro font-bold uppercase tracking-widest text-uecg-gray">
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 bg-uecg-blue/80" /> Exitosas</span>
          <span className="flex items-center gap-1.5"><i className="h-2 w-2 bg-rose-500" /> Con error</span>
        </p>
      </div>

      {/* Seguridad + comunicación */}
      <div className="flex flex-col gap-6">
        <div className="border border-uecg-line bg-white p-5 shadow-sm">
          <span className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-widest text-uecg-text">
            <ShieldAlert className="w-4 h-4 text-uecg-blue" /> Seguridad
          </span>
          <div className="grid grid-cols-2 gap-3">
            <div className="border border-uecg-line p-3">
              <p className={`text-2xl font-black ${(security?.failedLogins24h ?? 0) >= 10 ? "text-rose-700" : "text-uecg-text"}`}>
                <AnimatedNumber value={security?.failedLogins24h ?? 0} />
              </p>
              <p className="text-micro font-black uppercase tracking-widest text-uecg-gray">Fallidos 24 h</p>
            </div>
            <div className="border border-uecg-line p-3">
              <p className="text-2xl font-black text-uecg-text"><AnimatedNumber value={security?.activeSessions ?? 0} /></p>
              <p className="flex items-center gap-1 text-micro font-black uppercase tracking-widest text-uecg-gray">
                <MonitorSmartphone className="w-3 h-3" /> {security?.webSessions ?? 0} web · {security?.mobileSessions ?? 0} móvil
              </p>
            </div>
          </div>
        </div>

        <div className="border border-uecg-line bg-white p-5 shadow-sm">
          <span className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-widest text-uecg-text">
            <Megaphone className="w-4 h-4 text-uecg-blue" /> Comunicación
          </span>
          <p className="flex items-center gap-2 text-caption font-bold text-uecg-text">
            <BellRing className="w-3.5 h-3.5 text-uecg-blue" /> {comms?.pushDevices ?? 0} dispositivos con push · {comms?.noticesLast7d ?? 0} avisos en 7 días
          </p>
          <p className="mt-2 text-micro text-uecg-gray">
            {comms?.lastNotice
              ? `Último: “${comms.lastNotice.title}” a ${comms.lastNotice.recipientsCount} personas (${comms.lastNotice.pushSent} push).`
              : "Aún no se han enviado avisos."}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 text-micro font-black uppercase tracking-widest text-uecg-gray"><Plug className="w-3 h-3" /> Integraciones</span>
            <Pill ok={!!integrations?.firebase} label="Firebase" />
            <Pill ok={!!integrations?.encryptionKeyDedicated} label="Clave PII" />
          </div>
        </div>
      </div>
    </div>
  );
}
