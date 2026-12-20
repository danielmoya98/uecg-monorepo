import { useState, useEffect, useRef } from "react";
import { Link, useRouteContext } from "@tanstack/react-router";
import { LogOut, ChevronDown, User, Compass } from "lucide-react";
import { useWelcomeTourRequest } from "../welcome-tour.store";
import SetupGuideMenuItem from "./setup-guide-menu-item";
import { AuthService } from "@/features/auth/api/auth.service";
import { useAuthStore } from "@/features/auth/store/auth.store";
import { roleLabel } from "@/shared/constants/role-labels";

export default function UserProfileDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Consumo reactivo directo de la sesión en Zustand (instantáneo) con fallback al contexto
  const authUser = useAuthStore((state) => state.user);
  const { user: contextUser } = useRouteContext({ from: '/_authenticated' });
  const user = authUser || contextUser;
  const requestWelcomeTour = useWelcomeTourRequest((s) => s.request);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const getInitials = (name?: string) => {
    if (!name) return "U";
    const parts = name.trim().split(" ");
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.substring(0, 2).toUpperCase();
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button 
        id="user-profile-dropdown-button"
        onClick={() => setIsOpen(!isOpen)} 
        className="flex items-center gap-3 focus:outline-none group bg-transparent cursor-pointer"
        aria-label="Menú de perfil de usuario"
      >
        <div className="text-right hidden xl:block">
          <span className="label-swiss !mb-0 !text-micro text-uecg-gray tracking-widest uppercase block truncate max-w-[180px]">{user?.fullName ?? "Tu cuenta"}</span>
          <span className="font-black text-uecg-text text-micro uppercase group-hover:text-uecg-blue transition-colors block mt-0.5 tracking-widest">{roleLabel(user?.role)}</span>
        </div>
        <div 
          id="topbar-avatar-initials"
          className="w-10 h-10 bg-uecg-dark flex items-center justify-center text-white font-black text-sm border-2 border-transparent group-hover:border-uecg-blue group-hover:bg-uecg-blue transition-colors shadow-sm"
        >
          {getInitials(user?.fullName)}
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-uecg-gray transition-transform ${isOpen ? "rotate-180 text-uecg-blue" : ""}`} strokeWidth={2.5} />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-4 w-64 border border-uecg-line bg-white shadow-2xl z-50 transition-all duration-200">
          <div className="p-5 border-b border-uecg-line bg-uecg-dark text-white relative overflow-hidden">
            <p className="text-micro uppercase tracking-widest text-blue-200 font-bold mb-1">Sesión iniciada</p>
            <p 
              id="dropdown-user-fullname"
              className="text-sm font-black text-white uppercase tracking-tight truncate leading-none"
            >
              {user?.fullName || "Docente"}
            </p>
            <p className="text-micro font-bold mt-1.5 text-gray-300 truncate">{user?.email || "--"}</p>
          </div>
          <div className="flex flex-col bg-white">
            <Link
              to="/profile"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 px-5 py-4 text-micro font-black uppercase tracking-widest text-uecg-text hover:bg-gray-50 hover:text-uecg-blue transition-colors cursor-pointer"
            >
              <User className="w-4 h-4" /> Perfil de Usuario
            </Link>

            <button
              type="button"
              id="btn-welcome-tour"
              onClick={() => {
                setIsOpen(false);
                requestWelcomeTour();
              }}
              className="flex items-center gap-3 px-5 py-4 text-micro font-black uppercase tracking-widest text-uecg-text hover:bg-gray-50 hover:text-uecg-blue transition-colors w-full text-left border-t border-uecg-line cursor-pointer"
            >
              <Compass className="w-4 h-4" /> Guía de uso
            </button>

            <SetupGuideMenuItem onSelect={() => setIsOpen(false)} />

            <button
              onClick={() => AuthService.logout()}
              className="flex items-center gap-3 px-5 py-4 text-micro font-black uppercase tracking-widest text-red-600 bg-red-50 border-t border-uecg-line hover:bg-red-600 hover:text-white transition-colors w-full text-left cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Finalizar Sesión
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

