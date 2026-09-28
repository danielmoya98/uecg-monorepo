import { Link } from "@tanstack/react-router";
import { 
  UsersRound, 
  ShieldAlert, 
  Database, 
  Server, 
  Activity, 
  ShieldCheck, 
  AlertTriangle, 
  AlertCircle, 
  Clock, 
  ArrowRight, 
  UserPlus, 
  Sliders, 
  Calendar, 
  FileText, 
  CheckCircle2, 
  Building2,
  Cpu,
  Layers
} from "lucide-react";
import { motion } from "framer-motion";
import type { RootStats } from "../types/dashboard.types";

interface RootMetricsWidgetProps {
  stats: RootStats | undefined;
  isLoading: boolean;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.04 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 6 },
  visible: { 
    opacity: 1, 
    y: 0, 
    transition: { type: "spring" as const, stiffness: 350, damping: 32 } 
  },
};

export default function RootMetricsWidget({ stats, isLoading }: RootMetricsWidgetProps) {
  const roleNameMap: Record<string, string> = {
    SUPER_ADMIN: "Super Administrador",
    DIRECTOR: "Director Titular",
    ADMINISTRATIVO: "Personal Administrativo",
    DOCENTE: "Planta Docente",
    PADRE: "Padres y Tutores",
  };

  const methodColors: Record<string, string> = {
    GET: "bg-blue-50 text-blue-700 border-blue-200",
    POST: "bg-emerald-50 text-emerald-700 border-emerald-200",
    PATCH: "bg-amber-50 text-amber-700 border-amber-200",
    PUT: "bg-indigo-50 text-indigo-700 border-indigo-200",
    DELETE: "bg-rose-50 text-rose-700 border-rose-200",
  };

  return (
    <section 
      aria-labelledby="root-metrics-title"
      className="flex flex-col gap-8 transition-all duration-500"
    >
      {/* Encabezado del Centro de Mando */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-uecg-line pb-3 gap-2">
        <div>
          <span className="text-[10px] font-black uppercase tracking-widest text-uecg-gray block mb-1">
            Supervisión del Sistema Central
          </span>
          <h2 id="root-metrics-title" className="text-2xl font-black tracking-tighter uppercase text-uecg-text leading-none">
            Centro de Mando Root
          </h2>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono text-uecg-gray uppercase tracking-widest">
          <Activity className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
          <span>Monitor en Vivo • Bolivia UTC-4</span>
        </div>
      </div>

      {/* Alertas Críticas y Preventivas */}
      {stats?.systemAlerts && stats.systemAlerts.length > 0 && (
        <div className="flex flex-col gap-2">
          {stats.systemAlerts.map((alert, idx) => (
            <div
              key={idx}
              className={`p-3.5 border flex items-start gap-3 text-xs ${
                alert.type === "critical"
                  ? "bg-rose-50/70 border-rose-300 text-rose-900"
                  : alert.type === "warning"
                  ? "bg-amber-50/70 border-amber-300 text-amber-900"
                  : "bg-blue-50/70 border-blue-300 text-blue-900"
              }`}
            >
              {alert.type === "critical" && <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />}
              {alert.type === "warning" && <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />}
              {alert.type === "info" && <ShieldCheck className="w-4 h-4 shrink-0 text-blue-600 mt-0.5" />}
              <span className="font-medium tracking-tight">{alert.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* 1. KPIs Principales (4 Tarjetas Suizas) */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-0 border border-uecg-line bg-white shadow-sm"
      >
        {/* Cuentas */}
        <motion.div 
          variants={itemVariants} 
          className="flex flex-col group h-36 p-5 border-r border-b xl:border-b-0 border-uecg-line"
          role="region"
          aria-labelledby="accounts-label"
        >
          <div className="flex justify-between items-start">
            <span id="accounts-label" className="text-[9px] font-black uppercase tracking-widest text-uecg-gray leading-tight">
              Cuentas<br />Registradas
            </span>
            <UsersRound className="text-uecg-text w-4 h-4" aria-hidden="true" />
          </div>
          <div className="mt-auto" aria-live="polite" aria-busy={isLoading}>
            {isLoading ? (
              <div className="flex flex-col gap-1">
                <div className="h-8 w-20 bg-gray-200 animate-pulse" />
                <div className="h-2.5 w-24 bg-gray-100 animate-pulse mt-1" />
              </div>
            ) : (
              <>
                <span className="text-4xl font-black text-uecg-text tracking-tighter block leading-none">
                  {stats?.accounts ?? 0}
                </span>
                <span className="text-[8px] font-bold text-uecg-gray uppercase tracking-widest mt-1 block">
                  {stats?.accountStatus?.active ?? 0} Activas • {stats?.accountStatus?.inactive ?? 0} Inactivas
                </span>
              </>
            )}
          </div>
        </motion.div>

        {/* Roles RBAC */}
        <motion.div 
          variants={itemVariants} 
          className="flex flex-col group h-36 p-5 border-r border-b xl:border-b-0 border-uecg-line"
          role="region"
          aria-labelledby="roles-label"
        >
          <div className="flex justify-between items-start">
            <span id="roles-label" className="text-[9px] font-black uppercase tracking-widest text-uecg-gray leading-tight">
              Estructura<br />de Roles RBAC
            </span>
            <ShieldAlert className="text-uecg-text w-4 h-4" aria-hidden="true" />
          </div>
          <div className="mt-auto" aria-live="polite" aria-busy={isLoading}>
            {isLoading ? (
              <div className="flex flex-col gap-1">
                <div className="h-8 w-16 bg-gray-200 animate-pulse" />
                <div className="h-2.5 w-20 bg-gray-100 animate-pulse mt-1" />
              </div>
            ) : (
              <>
                <span className="text-4xl font-black text-uecg-text tracking-tighter block leading-none">
                  {stats?.roles ?? 0}
                </span>
                <span className="text-[8px] font-bold text-uecg-gray uppercase tracking-widest mt-1 block">
                  Matriz de Autorización
                </span>
              </>
            )}
          </div>
        </motion.div>

        {/* Base de Datos */}
        <motion.div 
          variants={itemVariants} 
          className="flex flex-col group h-36 p-5 border-r border-b md:border-b-0 border-uecg-line"
          role="region"
          aria-labelledby="db-label"
        >
          <div className="flex justify-between items-start">
            <span id="db-label" className="text-[9px] font-black uppercase tracking-widest text-uecg-gray leading-tight">
              Motor de Datos<br />PostgreSQL
            </span>
            <Database className="text-uecg-text w-4 h-4" aria-hidden="true" />
          </div>
          <div className="mt-auto" aria-live="polite" aria-busy={isLoading}>
            {isLoading ? (
              <div className="flex flex-col gap-1">
                <div className="h-7 w-24 bg-gray-200 animate-pulse" />
                <div className="h-2.5 w-28 bg-gray-100 animate-pulse mt-1" />
              </div>
            ) : (
              <>
                <span className="text-3xl font-black text-uecg-text tracking-tighter block leading-none">
                  {stats?.dbSize || "0 MB"}
                </span>
                <span className="text-[8px] font-bold text-uecg-gray uppercase tracking-widest mt-1 block">
                  Almacenamiento Usado
                </span>
              </>
            )}
          </div>
        </motion.div>

        {/* Servidor / Render */}
        <motion.div 
          variants={itemVariants} 
          className="flex flex-col bg-uecg-dark text-white group relative overflow-hidden h-36 p-5"
          role="region"
          aria-labelledby="server-label"
        >
          <span id="server-label" className="text-[9px] font-black uppercase tracking-widest text-white/50 relative z-10">
            Estado Servidor
          </span>
          <div className="mt-auto relative z-10" aria-live="polite" aria-busy={isLoading}>
            {isLoading ? (
              <div className="flex flex-col gap-1">
                <div className="h-7 w-28 bg-white/20 animate-pulse" />
                <div className="h-2.5 w-20 bg-white/10 animate-pulse mt-1" />
              </div>
            ) : (
              <>
                <span className={`text-3xl font-black uppercase block leading-none flex items-center gap-2 ${stats?.status === "ONLINE" ? "text-emerald-400" : "text-rose-400"}`}>
                  <Server className="w-5 h-5" strokeWidth={2.5} aria-hidden="true" /> {stats?.status || "DESCONOCIDO"}
                </span>
                <p className="text-[8px] font-mono uppercase tracking-widest mt-1 text-white/50">
                  Latencia DB: {stats?.latency || stats?.servicesHealth?.dbLatency || "--ms"}
                </p>
              </>
            )}
          </div>
          <div className="absolute -right-6 -top-6 w-24 h-24 bg-white opacity-5 rotate-45 transform group-hover:rotate-90 transition-transform duration-700 ease-out" aria-hidden="true" />
        </motion.div>
      </motion.div>

      {/* 2. Grid de Distribución de Cuentas y Salud de Infraestructura */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Desglose de Cuentas y Roles */}
        <div className="border border-uecg-line bg-white p-5 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center justify-between border-b border-uecg-line pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-uecg-blue" />
                <h3 className="text-xs font-black uppercase tracking-widest text-uecg-text">
                  Distribución de Personal y Cuentas
                </h3>
              </div>
              <Link
                to="/users"
                className="text-[9px] font-black uppercase tracking-wider text-uecg-blue hover:underline flex items-center gap-1"
              >
                Gestionar Personal <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="space-y-3">
              {stats?.roleDistribution && stats.roleDistribution.length > 0 ? (
                stats.roleDistribution.map((item) => {
                  const total = stats.accounts || 1;
                  const percent = Math.round((item.count / total) * 100);
                  const displayName = roleNameMap[item.role] || item.role;
                  return (
                    <div key={item.role} className="flex flex-col gap-1">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-bold text-uecg-text">{displayName}</span>
                        <div className="flex items-center gap-2 font-mono text-[11px]">
                          <span className="font-bold text-uecg-text">{item.count}</span>
                          <span className="text-uecg-gray text-[9px]">({percent}%)</span>
                        </div>
                      </div>
                      <div className="w-full bg-gray-100 h-1.5 overflow-hidden">
                        <div 
                          className="bg-uecg-dark h-full transition-all duration-500" 
                          style={{ width: `${Math.max(percent, 4)}%` }} 
                        />
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-uecg-gray py-4">No hay datos de distribución disponibles.</p>
              )}
            </div>
          </div>

          {/* Sub-resumen de Seguridad de Acceso */}
          <div className="mt-5 pt-3 border-t border-uecg-line grid grid-cols-3 gap-2 text-center bg-gray-50/60 p-2.5">
            <div>
              <span className="text-[8px] font-black uppercase tracking-widest text-uecg-gray block">Activas</span>
              <span className="text-base font-black text-emerald-700">{stats?.accountStatus?.active ?? 0}</span>
            </div>
            <div>
              <span className="text-[8px] font-black uppercase tracking-widest text-uecg-gray block">Inactivas</span>
              <span className="text-base font-black text-rose-700">{stats?.accountStatus?.inactive ?? 0}</span>
            </div>
            <div>
              <span className="text-[8px] font-black uppercase tracking-widest text-uecg-gray block">Clave Temp.</span>
              <span className="text-base font-black text-amber-700">{stats?.accountStatus?.pendingPasswordChange ?? 0}</span>
            </div>
          </div>
        </div>

        {/* Salud de Servicios e Infraestructura */}
        <div className="border border-uecg-line bg-white p-5 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center justify-between border-b border-uecg-line pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-uecg-blue" />
                <h3 className="text-xs font-black uppercase tracking-widest text-uecg-text">
                  Salud de Infraestructura y Servicios
                </h3>
              </div>
              <span className="text-[9px] font-mono font-bold uppercase text-emerald-700 bg-emerald-50 px-2 py-0.5 border border-emerald-200">
                Todos Operativos
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* PostgreSQL */}
              <div className="border border-uecg-line p-3 bg-gray-50/40">
                <span className="text-[8px] font-black uppercase tracking-widest text-uecg-gray block mb-1">
                  PostgreSQL DB
                </span>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" /> ONLINE
                  </span>
                  <span className="text-[10px] font-mono font-bold text-uecg-text">
                    {stats?.servicesHealth?.dbLatency || stats?.latency || "1 ms"}
                  </span>
                </div>
              </div>

              {/* Redis */}
              <div className="border border-uecg-line p-3 bg-gray-50/40">
                <span className="text-[8px] font-black uppercase tracking-widest text-uecg-gray block mb-1">
                  Redis Caché & Bus
                </span>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-black flex items-center gap-1.5 ${
                    stats?.servicesHealth?.redis === "ONLINE" ? "text-emerald-700" : "text-rose-700"
                  }`}>
                    <CheckCircle2 className="w-3.5 h-3.5" /> {stats?.servicesHealth?.redis || "ONLINE"}
                  </span>
                  <span className="text-[10px] font-mono text-uecg-gray">Memoria</span>
                </div>
              </div>

              {/* Node API Uptime */}
              <div className="border border-uecg-line p-3 bg-gray-50/40">
                <span className="text-[8px] font-black uppercase tracking-widest text-uecg-gray block mb-1">
                  Uptime API NestJS
                </span>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-uecg-text flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-uecg-blue" /> {stats?.servicesHealth?.apiUptime || "Activo"}
                  </span>
                  <span className="text-[9px] font-mono text-uecg-gray">
                    {stats?.servicesHealth?.nodeVersion || "Node.js"}
                  </span>
                </div>
              </div>

              {/* Entorno */}
              <div className="border border-uecg-line p-3 bg-gray-50/40">
                <span className="text-[8px] font-black uppercase tracking-widest text-uecg-gray block mb-1">
                  Entorno de Red
                </span>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase text-uecg-text">
                    {stats?.servicesHealth?.environment || "production"}
                  </span>
                  <span className="text-[9px] font-mono text-uecg-gray">Cloud</span>
                </div>
              </div>
            </div>
          </div>

          {/* Timestamp de sincronización */}
          <div className="mt-4 pt-3 border-t border-uecg-line text-[9px] font-mono text-uecg-gray flex justify-between items-center">
            <span>Hora Oficial del Servidor:</span>
            <span className="font-bold text-uecg-text">
              {stats?.servicesHealth?.serverTime 
                ? new Date(stats.servicesHealth.serverTime).toLocaleTimeString('es-BO')
                : new Date().toLocaleTimeString('es-BO')} (UTC-4)
            </span>
          </div>
        </div>
      </div>

      {/* 3. Resumen Institucional y Gestión Vigente */}
      {stats?.institutionSummary && (
        <div className="border border-uecg-line bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-uecg-dark text-white shrink-0 hidden sm:block">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-black uppercase tracking-widest text-uecg-gray">
                  Unidad Educativa Configurada
                </span>
                <span className="text-[9px] font-mono font-bold bg-gray-100 text-uecg-text px-1.5 py-0.2 border border-uecg-line">
                  RUE {stats.institutionSummary.rueCode}
                </span>
              </div>
              <h3 className="text-sm font-black text-uecg-text uppercase tracking-tight mt-0.5">
                {stats.institutionSummary.name}
              </h3>
              <p className="text-xs text-uecg-gray mt-1">
                Directora Titular: <strong className="text-uecg-text">{stats.institutionSummary.directorName || "Sin asignar"}</strong>
                {stats.institutionSummary.directorEmail && ` (${stats.institutionSummary.directorEmail})`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right sm:border-l sm:border-uecg-line sm:pl-4">
              <span className="text-[8px] font-black uppercase tracking-widest text-uecg-gray block">
                Gestión Escolar
              </span>
              <span className={`text-xs font-black uppercase ${
                stats.institutionSummary.activeYearStatus === "ACTIVE" ? "text-emerald-700" : "text-amber-700"
              }`}>
                {stats.institutionSummary.activeYear 
                  ? `${stats.institutionSummary.activeYear} (${stats.institutionSummary.activeYearStatus})` 
                  : "No configurada"}
              </span>
            </div>
            <Link
              to="/settings"
              className="px-3 py-2 bg-uecg-dark text-white text-[10px] font-black uppercase tracking-widest hover:bg-uecg-blue transition-colors"
            >
              Configurar
            </Link>
          </div>
        </div>
      )}

      {/* 4. Bitácora Forense: Últimos Eventos de Auditoría */}
      <div className="border border-uecg-line bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between border-b border-uecg-line pb-3 mb-4">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-uecg-blue" />
            <h3 className="text-xs font-black uppercase tracking-widest text-uecg-text">
              Últimas Operaciones de Auditoría y Seguridad
            </h3>
          </div>
          <Link
            to="/audit"
            className="text-[9px] font-black uppercase tracking-wider text-uecg-blue hover:underline flex items-center gap-1"
          >
            Ver Bitácora Completa <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {stats?.recentAuditLogs && stats.recentAuditLogs.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-uecg-line text-[9px] font-black uppercase tracking-wider text-uecg-gray bg-gray-50/50">
                  <th className="py-2 px-3">Método</th>
                  <th className="py-2 px-3">Ruta de Operación</th>
                  <th className="py-2 px-3">Operador</th>
                  <th className="py-2 px-3">Rol</th>
                  <th className="py-2 px-3">Estado</th>
                  <th className="py-2 px-3">IP / Origen</th>
                  <th className="py-2 px-3 text-right">Fecha / Hora</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-uecg-line/60">
                {stats.recentAuditLogs.map((log) => {
                  const badgeColor = methodColors[log.method] || "bg-gray-100 text-gray-700 border-gray-200";
                  return (
                    <tr key={log.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="py-2.5 px-3">
                        <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 border ${badgeColor}`}>
                          {log.method}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-uecg-text max-w-xs truncate">
                        {log.route}
                      </td>
                      <td className="py-2.5 px-3 text-uecg-text font-bold">
                        {log.user?.fullName || "Sistema / Anónimo"}
                      </td>
                      <td className="py-2.5 px-3 text-[10px] text-uecg-gray">
                        {log.user?.role || "--"}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[10px]">
                        <span className={log.statusCode < 400 ? "text-emerald-700 font-bold" : "text-rose-700 font-bold"}>
                          {log.statusCode}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[10px] text-uecg-gray">
                        {log.ipAddress || "Localhost"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[10px] text-uecg-gray whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-uecg-gray py-6 text-center">
            No se han registrado eventos de auditoría recientes.
          </p>
        )}
      </div>

      {/* 5. Accesos Rápidos de Administración Raíz */}
      <div className="border border-uecg-line bg-white p-5 shadow-sm">
        <span className="text-[9px] font-black uppercase tracking-widest text-uecg-gray block mb-3">
          Accesos Rápidos de Administración Raíz
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          <Link
            to="/users"
            className="flex flex-col items-center justify-center gap-2 p-3 border border-uecg-line bg-gray-50/50 hover:bg-uecg-dark hover:text-white transition-all text-center group"
          >
            <UserPlus className="w-5 h-5 text-uecg-blue group-hover:text-white transition-colors" />
            <span className="text-[10px] font-black uppercase tracking-wider">
              Personal
            </span>
          </Link>

          <Link
            to="/rbac"
            className="flex flex-col items-center justify-center gap-2 p-3 border border-uecg-line bg-gray-50/50 hover:bg-uecg-dark hover:text-white transition-all text-center group"
          >
            <Sliders className="w-5 h-5 text-uecg-blue group-hover:text-white transition-colors" />
            <span className="text-[10px] font-black uppercase tracking-wider">
              Matriz RBAC
            </span>
          </Link>

          <Link
            to="/settings"
            className="flex flex-col items-center justify-center gap-2 p-3 border border-uecg-line bg-gray-50/50 hover:bg-uecg-dark hover:text-white transition-all text-center group"
          >
            <Building2 className="w-5 h-5 text-uecg-blue group-hover:text-white transition-colors" />
            <span className="text-[10px] font-black uppercase tracking-wider">
              Ajustes SIE
            </span>
          </Link>

          <Link
            to="/academic-years"
            className="flex flex-col items-center justify-center gap-2 p-3 border border-uecg-line bg-gray-50/50 hover:bg-uecg-dark hover:text-white transition-all text-center group"
          >
            <Calendar className="w-5 h-5 text-uecg-blue group-hover:text-white transition-colors" />
            <span className="text-[10px] font-black uppercase tracking-wider">
              Gestión Escolar
            </span>
          </Link>

          <Link
            to="/audit"
            className="flex flex-col items-center justify-center gap-2 p-3 border border-uecg-line bg-gray-50/50 hover:bg-uecg-dark hover:text-white transition-all text-center group"
          >
            <FileText className="w-5 h-5 text-uecg-blue group-hover:text-white transition-colors" />
            <span className="text-[10px] font-black uppercase tracking-wider">
              Auditoría
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
