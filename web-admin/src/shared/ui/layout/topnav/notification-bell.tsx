import { useState, useEffect, useRef } from "react";
import { Bell, CheckCheck, ExternalLink, Download } from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useNotificationActions, useNotifications } from "@/features/notifications";
import {
  TYPE_VIEW, downloadOf, groupNotifications, panelLink, relativeTime, type NotificationGroup,
} from "@/features/notifications/lib/notification-view";
import { downloadFileFromApi } from "@/shared/utils/download";

export default function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const { notifications, unreadCount } = useNotifications();
  const { setRead, markAll, isMarkingAll } = useNotificationActions();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const openGroup = ({ items }: NotificationGroup) => {
    setRead(items, true);
    const link = panelLink(items[0].link);
    if (link) {
      setIsOpen(false);
      void navigate({ href: link });
    }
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
                onClick={() => markAll()}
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
              groupNotifications(notifications).map((group) => {
                const notif = group.items[0];
                const { icon: Icon, className: bgClass } = TYPE_VIEW[notif.type] ?? TYPE_VIEW.INFO;
                const downloadInfo = downloadOf(notif);

                return (
                  <div
                    key={group.key}
                    onClick={() => openGroup(group)}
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
                        {group.items.length > 1 && (
                          <span className="shrink-0 border border-uecg-blue/25 bg-uecg-surface-tint px-1.5 text-micro font-bold text-uecg-blue">
                            {group.items.length} iguales
                          </span>
                        )}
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
                            setRead(group.items, true);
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
                          {relativeTime(notif.createdAt)}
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

          <Link
            to="/notifications"
            onClick={() => setIsOpen(false)}
            className="border-t border-uecg-line bg-uecg-surface px-4 py-3 text-center text-caption font-bold text-uecg-blue hover:underline"
          >
            Ver todas las notificaciones
          </Link>
        </div>
      )}
    </div>
  );
}
