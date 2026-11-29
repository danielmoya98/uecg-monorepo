import YearSelector from "./topnav/year-selector";
import NotificationBell from "./topnav/notification-bell";
import UserProfileDropdown from "./topnav/user-profile-dropdown";
import ThemeSwitcher from "./topnav/theme-switcher";
import DirectorTourButton from "./topnav/director-tour-button";
import { useRouteContext } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import type { ReactNode } from "react";
import { useMobileNav } from "./mobile-nav.store";

/** `search`: buscador global que inyecta la capa app (vive en features, que shared no puede importar). */
export function TopNav({ search }: { search?: ReactNode }) {
  // 🟢 Consumo de seguridad síncrono inyectado desde el Layout
  const { user } = useRouteContext({ from: '/_authenticated' });
  const toggleNav = useMobileNav((s) => s.toggle);
  const isAdmin = user?.role === "ADMINISTRADOR" || user?.role === "SUPER_ADMIN";

  return (
    <header className="flex h-[64px] sm:h-[72px] w-full items-center justify-between gap-2 border-b border-uecg-line bg-white px-3 sm:px-6 relative z-30 transition-colors duration-300 shadow-[0_4px_24px_rgba(0,0,0,0.02)]">
      <div className="flex-1 max-w-md flex items-center gap-2 sm:gap-4 min-w-0">
        <button
          type="button"
          onClick={toggleNav}
          className="lg:hidden flex h-10 w-10 shrink-0 items-center justify-center border border-uecg-line text-uecg-dark hover:bg-gray-50 cursor-pointer"
          aria-label="Abrir menú de navegación"
        >
          <Menu className="h-5 w-5" />
        </button>
        {search}
      </div>

      <div className="flex items-center gap-2 sm:gap-3 md:gap-5 shrink-0">
        <div className="hidden md:block"><DirectorTourButton /></div>

        <div className="hidden sm:block"><YearSelector /></div>
        <div className="h-6 w-px bg-uecg-line hidden md:block" />

        <div className="flex items-center gap-2">
          <NotificationBell />
          {!isAdmin && <ThemeSwitcher />}
        </div>

        <div className="h-6 w-px bg-uecg-line" />
        <UserProfileDropdown />
      </div>
    </header>
  );
}
