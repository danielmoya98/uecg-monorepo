import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CalendarCheck, GraduationCap, ShieldAlert, Sparkles } from "lucide-react";
import { api } from "@/shared/api/client";
import { Spinner } from '@/shared/ui'

interface Summary {
  year: number | null;
  scope: "ALL" | "OWN";
  context: { livesWith?: string | null; transportType?: string | null; nativeLanguage?: string | null } | null;
  attendance: {
    present: number;
    late: number;
    absent: number;
    partial?: number;
    excused: number;
    total: number;
    attendedPct: number | null;
    lastAbsences: string[];
  };
  grades: {
    trimesters: Array<{ id: string; name: string }>;
    subjects: Array<{ subject: string; scores: Record<string, number | null> }>;
    atRisk: string[];
  };
  discipline: {
    count: { LEVE: number; GRAVE: number; MUY_GRAVE: number };
    recent: Array<{ faultType: string; title: string; date: string }>;
  };
  alerts: Array<{ level: "WARNING" | "CRITICAL"; text: string }>;
}

const fmtDate = (d: string) => new Date(d + (d.length === 10 ? "T12:00:00" : "")).toLocaleDateString("es-BO", { day: "2-digit", month: "short" });

/**
 * Ficha pedagógica: lo que el docente necesita saber de un vistazo.
 * Para el docente el API limita asistencia y notas a sus propias clases y materias.
 */
export default function TeachingSummaryPanel({ enrollmentId }: { enrollmentId: string }) {
  const { data, isLoading, isError } = useQuery<Summary>({
    queryKey: ["teaching_summary", enrollmentId],
    queryFn: async () => {
      const r = await api.get(`/enrollments/${enrollmentId}/teaching-summary`);
      return (r.data?.data !== undefined ? r.data.data : r.data) as Summary;
    },
    staleTime: 60_000,
  });

  if (isLoading) {
    return (
      <div className="bg-white p-5 border border-uecg-line flex items-center justify-center gap-2 text-micro font-black uppercase tracking-widest text-uecg-gray">
        <Spinner size="md" label="" /> Armando ficha pedagógica...
      </div>
    );
  }
  if (isError || !data) return null;

  const a = data.attendance;
  const pct = a.attendedPct;
  const pctColor = pct === null ? "text-uecg-gray" : pct >= 90 ? "text-green-700" : pct >= 80 ? "text-amber-600" : "text-red-600";
  const own = data.scope === "OWN";

  return (
    <div className="bg-white border border-uecg-line shadow-sm">
      <h3 className="px-5 py-3 text-caption font-black uppercase tracking-widest text-uecg-blue border-b border-uecg-line flex items-center gap-2">
        <Sparkles className="w-4 h-4" /> Ficha pedagógica {data.year ? `· Gestión ${data.year}` : ""}
      </h3>

      <div className="p-5 flex flex-col gap-5">
        {data.alerts.length > 0 && (
          <div className="flex flex-col gap-1.5">
            {data.alerts.map((al, i) => (
              <div
                key={i}
                className={`flex items-start gap-2 px-3 py-2 border text-caption font-bold ${
                  al.level === "CRITICAL" ? "bg-red-50 border-red-200 text-red-800" : "bg-amber-50 border-amber-200 text-amber-800"
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {al.text}
              </div>
            ))}
          </div>
        )}

        {/* Asistencia */}
        <div>
          <span className="text-micro font-black uppercase tracking-widest text-uecg-gray flex items-center gap-1.5 mb-2">
            <CalendarCheck className="w-3.5 h-3.5" /> Asistencia {own ? "en tus clases" : "general"}
          </span>
          {a.total === 0 ? (
            <p className="text-caption text-uecg-gray">Sin registros de asistencia todavía.</p>
          ) : (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <span className={`text-3xl font-black tracking-tighter ${pctColor}`}>{pct}%</span>
              <div className="flex gap-2 text-micro font-black uppercase tracking-widest">
                <span className="px-2 py-0.5 border border-green-200 bg-green-50 text-green-700">Pres. {a.present}</span>
                <span className="px-2 py-0.5 border border-yellow-200 bg-yellow-50 text-yellow-700">Atr. {a.late}</span>
                <span className="px-2 py-0.5 border border-red-200 bg-red-50 text-red-700">Falt. {a.absent}</span>
                {!!a.partial && <span className="px-2 py-0.5 border border-orange-200 bg-orange-50 text-orange-700">Parc. {a.partial}</span>}
                {a.excused > 0 && <span className="px-2 py-0.5 border border-blue-200 bg-blue-50 text-blue-700">Lic. {a.excused}</span>}
              </div>
              {a.lastAbsences.length > 0 && (
                <span className="text-micro text-uecg-gray">Últimas faltas: {a.lastAbsences.map(fmtDate).join(", ")}</span>
              )}
            </div>
          )}
        </div>

        {/* Notas */}
        <div>
          <span className="text-micro font-black uppercase tracking-widest text-uecg-gray flex items-center gap-1.5 mb-2">
            <GraduationCap className="w-3.5 h-3.5" /> Notas {own ? "de tus materias" : "por materia"}
          </span>
          {data.grades.subjects.length === 0 ? (
            <p className="text-caption text-uecg-gray">Aún no hay notas cargadas.</p>
          ) : (
            <div className="overflow-x-auto border border-uecg-line">
              <table className="w-full text-xs">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-3 py-2 text-micro font-black uppercase tracking-widest text-uecg-gray">Materia</th>
                    {data.grades.trimesters.map((t) => (
                      <th key={t.id} className="px-3 py-2 text-micro font-black uppercase tracking-widest text-uecg-gray">{t.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-uecg-line">
                  {data.grades.subjects.map((s) => (
                    <tr key={s.subject}>
                      <td className="px-3 py-2 font-bold uppercase text-uecg-text">{s.subject}</td>
                      {data.grades.trimesters.map((t) => {
                        const v = s.scores[t.id];
                        return (
                          <td key={t.id} className={`px-3 py-2 text-center font-black ${typeof v === "number" && v < 51 ? "text-red-600" : "text-uecg-dark"}`}>
                            {typeof v === "number" ? v : "—"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Conducta */}
        <div>
          <span className="text-micro font-black uppercase tracking-widest text-uecg-gray flex items-center gap-1.5 mb-2">
            <ShieldAlert className="w-3.5 h-3.5" /> Conducta
          </span>
          {data.discipline.count.LEVE + data.discipline.count.GRAVE + data.discipline.count.MUY_GRAVE === 0 ? (
            <p className="text-caption text-green-700 font-bold">Sin incidentes registrados este año.</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              <div className="flex gap-2 text-micro font-black uppercase tracking-widest">
                <span className="px-2 py-0.5 border border-uecg-line">Leves {data.discipline.count.LEVE}</span>
                <span className="px-2 py-0.5 border border-amber-200 bg-amber-50 text-amber-700">Graves {data.discipline.count.GRAVE}</span>
                <span className="px-2 py-0.5 border border-red-200 bg-red-50 text-red-700">Muy graves {data.discipline.count.MUY_GRAVE}</span>
              </div>
              {data.discipline.recent.map((r, i) => (
                <span key={i} className="text-caption text-uecg-gray">
                  {fmtDate(r.date)} · {r.title}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Contexto */}
        {data.context && (data.context.livesWith || data.context.transportType || data.context.nativeLanguage) && (
          <div className="flex flex-wrap gap-x-6 gap-y-1 pt-3 border-t border-uecg-line text-caption text-uecg-gray">
            {data.context.livesWith && <span><b className="text-uecg-text">Vive con:</b> {data.context.livesWith}</span>}
            {data.context.transportType && <span><b className="text-uecg-text">Transporte:</b> {data.context.transportType}</span>}
            {data.context.nativeLanguage && <span><b className="text-uecg-text">Idioma materno:</b> {data.context.nativeLanguage}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
