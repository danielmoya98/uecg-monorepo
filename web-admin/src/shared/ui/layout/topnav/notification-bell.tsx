import { useState, useEffect, useRef } from "react";
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Info,
  Clock,
  CheckCheck,
  ExternalLink,
  Download,
} from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { useNotifications, type SystemNotificationType } from "@/features/notifications";
import { downloadFileFromApi } from "@/shared/utils/download";
import type { SystemNotification } from '@/features/notifications/types/notifications.types'

function getNotificationVisuals(type: SystemNotificationType) {
  switch (type) {
    case "SUCCESS":
      return {
        icon: CheckCircle2,
        bgClass: "bg-green-50 text-green-600 border-green-200 group-hover:bg-green-600 group-hover:text-white",
      };
    case "WARNING":
      return {
        icon: AlertTriangle,
        bgClass: "bg-amber-50 text-amber-600 border-amber-200 group-hover:bg-amber-500 group-hover:text-white",
      };
    case "CRITICAL":
      return {
        icon: AlertOctagon,
        bgClass: "bg-red-50 text-red-600 border-red-200 group-hover:bg-red-600 group-hover:text-white",
      };
    case "ACTION_REQUIRED":
      return {
        icon: Clock,
        bgClass: "bg-blue-50 text-uecg-blue border-blue-200 group-hover:bg-uecg-blue group-hover:text-white",
      };
    case "INFO":
    default:
      return {
        icon: Info,
        bgClass: "bg-slate-50 text-slate-600 border-slate-200 group-hover:bg-slate-600 group-hover:text-white",
      };
  }
}

function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return "Hace un momento";
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `Hace ${diffInMinutes} min`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `Hace ${diffInHours} h`;
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) return `Hace ${diffInDays} d`;

  return date.toLocaleDateString("es-BO", { day: "2-digit", month: "2-digit" });
}

export default function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    isMarkingAll,
  } = useNotifications();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleNotificationClick = (id: string, read: boolean, link?: string | null) => {
    if (!read) {
      markAsRead(id);
    }
    // Solo rutas del panel: un enlace externo o «javascript:» no se sigue desde la campana.
    if (link && /^\/(?![/\\])\S*$/.test(link)) {
      setIsOpen(false);
      navigate({ href: link });
    }
  };

  const getDownloadInfo = (notif: SystemNotification) => {
    const meta = notif.metadata;
    if (!meta) return null;
    if (meta.downloadEndpoint && meta.fileName) {
      return { endpoint: meta.downloadEndpoint, fileName: meta.fileName };
    }
    if (meta.fileName) {
      const link = notif.link || "";
      const title = (notif.title || "").toLowerCase();
      if (link.includes("identity") || title.includes("carnet")) {
        return { endpoint: `/identity/export/zip/download/${meta.fileName}`, fileName: meta.fileName };
      }
      if (link.includes("timetables") || title.includes("horario")) {
        return { endpoint: `/timetables/export/zip/download/${meta.fileName}`, fileName: meta.fileName };
      }
      if (link.includes("reports") || title.includes("libreta")) {
        return { endpoint: `/reports/export/zip/download/${meta.fileName}`, fileName: meta.fileName };
      }
    }
    return null;
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notificaciones"
        className={`w-9 h-9 flex items-center justify-center border transition-all relative cursor-pointer outline-none ${
          isOpen
            ? "bg-blue-50 border-uecg-blue text-uecg-blue shadow-inner"
            : "bg-white border-uecg-line text-uecg-gray hover:border-gray-400 hover:text-uecg-dark shadow-sm"
        }`}
      >
        <Bell className="w-4 h-4" strokeWidth={2} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center bg-red-600 text-white text-micro font-black tracking-tight leading-none shadow-sm">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed inset-x-3 top-[68px] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-3 sm:w-88 border border-uecg-line bg-white shadow-2xl z-50 flex flex-col transition-all duration-200 animate-in fade-in zoom-in-95">
          {/* Header */}
          <div className="flex justify-between items-center px-4 py-3 border-b border-uecg-line bg-gray-50/80">
            <div className="flex items-center gap-2">
              <Bell className="w-3.5 h-3.5 text-uecg-blue" />
              <p className="text-micro uppercase tracking-wider text-uecg-dark font-black">
                Notificaciones
              </p>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 bg-red-100 text-red-700 text-micro font-bold">
                  {unreadCount} nuevas
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                onClick={() => markAllAsRead()}
                disabled={isMarkingAll}
                className="text-micro font-bold text-uecg-blue hover:text-blue-700 uppercase tracking-wider flex items-center gap-1 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <CheckCheck className="w-3 h-3" />
                Marcar leídas
              </button>
            )}
          </div>

          {/* List */}
          <div className="flex flex-col max-h-80 overflow-y-auto divide-y divide-uecg-line/60 custom-scrollbar">
            {notifications.length === 0 ? (
              <div className="py-10 px-4 flex flex-col items-center justify-center text-center text-gray-400">
                <Bell className="w-8 h-8 stroke-1 mb-2 text-gray-300" />
                <p className="text-caption font-bold uppercase tracking-wider text-gray-500">
                  Sin notificaciones
                </p>
                <p className="text-micro text-gray-400 mt-0.5">
                  Los avisos y alertas en tiempo real aparecerán aquí.
                </p>
              </div>
            ) : (
              notifications.map((notif) => {
                const { icon: Icon, bgClass } = getNotificationVisuals(notif.type);
                const downloadInfo = getDownloadInfo(notif);

                return (
                  <div
                    key={notif.id}
                    onClick={() => handleNotificationClick(notif.id, notif.read, notif.link)}
                    className={`flex items-start gap-3 p-3.5 transition-colors cursor-pointer group ${
                      notif.read ? "bg-white hover:bg-gray-50" : "bg-blue-50/40 hover:bg-blue-50/70"
                    }`}
                  >
                    <div
                      className={`w-7 h-7 flex items-center justify-center shrink-0 border ${bgClass} transition-colors mt-0.5`}
                    >
                      <Icon className="w-3.5 h-3.5" strokeWidth={2} />
                    </div>

                    <div className="flex flex-col flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`text-micro tracking-tight leading-snug truncate ${
                            notif.read ? "font-bold text-gray-800" : "font-black text-uecg-dark"
                          }`}
                        >
                          {notif.title}
                        </p>
                        {!notif.read && (
                          <span className="w-1.5 h-1.5 rounded-full bg-uecg-blue shrink-0" />
                        )}
                      </div>

                      <p className="text-micro text-gray-600 line-clamp-2 mt-0.5 leading-relaxed">
                        {notif.message}
                      </p>

                      {downloadInfo && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!notif.read) markAsRead(notif.id);
                            downloadFileFromApi(downloadInfo.endpoint, downloadInfo.fileName);
                          }}
                          className="mt-2 py-1 px-2.5 bg-blue-50 hover:bg-uecg-blue text-uecg-blue hover:text-white border border-uecg-blue/30 text-micro font-black uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer w-fit shadow-xs"
                        >
                          <Download className="w-3 h-3" />
                          Descargar ZIP
                        </button>
                      )}

                      <div className="flex items-center justify-between mt-1.5">
                        <span className="text-micro text-uecg-gray font-bold uppercase tracking-wider">
                          {formatRelativeTime(notif.createdAt)}
                        </span>
                        {notif.link && (
                          <span className="text-micro text-uecg-blue font-bold flex items-center gap-0.5 group-hover:underline">
                            Ver <ExternalLink className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
