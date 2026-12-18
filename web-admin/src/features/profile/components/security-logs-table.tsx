import { useQuery } from "@tanstack/react-query";
import { History, ShieldAlert, CheckCircle, RefreshCw } from "lucide-react";
import { ProfileService } from "../api/profile.service";
import { Spinner } from '@/shared/ui'
import { Tooltip } from '@/shared/ui/tooltip'

export function SecurityLogsTable() {
  const { data: logs = [], isLoading, isFetching, refetch } = useQuery({
    queryKey: ["personal-security-logs"],
    queryFn: ProfileService.getSecurityLogs,
    refetchInterval: 15000, // Refresco automático en segundo plano cada 15 segundos
  });

  const getStatusBadge = (statusCode: number) => {
    if (statusCode >= 200 && statusCode < 300) {
      return (
        <span className="inline-flex items-center gap-1 text-emerald-700 font-bold text-micro uppercase">
          <CheckCircle className="w-3 h-3" /> Exitoso ({statusCode})
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-red-600 font-bold text-micro uppercase">
        <ShieldAlert className="w-3 h-3" /> Bloqueado ({statusCode})
      </span>
    );
  };

  return (
    <section className="bg-white border border-uecg-line p-6 shadow-sm flex flex-col gap-4">
      <div className="flex items-center justify-between border-b border-uecg-line pb-3">
        <h2 className="text-caption font-black uppercase tracking-widest text-uecg-blue flex items-center gap-2">
          <History className="w-3.5 h-3.5" /> Historial de Actividad y Accesos Recientes
        </h2>
        <Tooltip content={"Actualizar registros ahora"}>
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center gap-1.5 text-micro font-black uppercase tracking-wider text-uecg-blue hover:text-uecg-dark transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${isFetching ? "animate-spin" : ""}`} />
            {isFetching ? "Actualizando..." : "Refrescar"}
          </button>
        </Tooltip>
      </div>

      {isLoading ? (
        <div className="py-6 flex items-center justify-center text-xs text-uecg-gray gap-2">
          <Spinner size="md" label="" className="text-uecg-blue" />
          <span>Cargando registros...</span>
        </div>
      ) : logs.length === 0 ? (
        <p className="text-xs text-uecg-gray py-4 text-center">
          No hay actividad reciente registrada en esta cuenta.
        </p>
      ) : (
        <div className="swiss-cards overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-uecg-line bg-gray-50 text-micro font-black uppercase tracking-widest text-uecg-gray">
                <th className="py-2.5 px-3">Fecha y Hora</th>
                <th className="py-2.5 px-3">Acción / Ruta</th>
                <th className="py-2.5 px-3">IP / Origen</th>
                <th className="py-2.5 px-3 text-right">Resultado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-uecg-line">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-gray-50/60 transition-colors">
                  <td className="py-2.5 px-3 font-mono text-micro text-uecg-dark whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString("es-BO")}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="font-mono font-bold text-micro text-uecg-dark">
                      {log.method}
                    </span>{" "}
                    <span className="font-mono text-micro text-uecg-gray">
                      {log.route}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-micro text-uecg-gray whitespace-nowrap">
                    {log.ipAddress || "Local"}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    {getStatusBadge(log.statusCode)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
