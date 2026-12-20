import React, { useMemo } from 'react'
import { Bell, Moon, Palette, Sun } from 'lucide-react'
import { DelegationBanner } from '@/features/delegations/components/delegation-banner'
import { m } from 'framer-motion'
import { useLocation, useRouteContext } from '@tanstack/react-router'
import { Sidebar } from '@/shared/ui/layout/sidebar'
import { TopNav } from '@/shared/ui/layout/topnav'
import { useResponsiveTables } from '@/shared/hooks/use-responsive-tables'
import { CommandPalette, type PaletteItem } from '@/features/command-palette'
import { KeyboardShortcutsDialog } from '@/shared/ui/keyboard-shortcuts-dialog'
import { useTheme } from '@/app/providers/theme-provider'
import { findNavMatch } from '@/shared/constants/navigation'
import { THEME_PALETTES } from '@/shared/constants/theme-palettes'
import { useDocumentTitle } from '@/shared/hooks/use-document-title'
import { DownloadCenter } from '@/features/exports'
import { SeasonBanner, WorkingYearBanner } from '@/features/academic-years'

/** Pantallas que no están en el menú lateral. */
const EXTRA_TITLES: Array<[RegExp, string]> = [
  [/^\/enrollments\/new/, 'Nueva inscripción'],
  [/^\/students\/import/, 'Importar estudiantes'],
  [/^\/profile/, 'Mi perfil'],
  [/^\/notifications/, 'Notificaciones'],
]

/** Nombre de la pantalla según el menú; si una ruta tiene dos nombres por rol, el del rol actual. */
function screenTitle(pathname: string, permissions: string[]): string | undefined {
  const extra = EXTRA_TITLES.find(([rx]) => rx.test(pathname))
  if (extra) return extra[1]
  return findNavMatch(pathname, permissions)?.item.name
}

interface Props {
  children: React.ReactNode
}

export function PrivateDashboardLayout({ children }: Props) {
  const location = useLocation()
  const { user } = useRouteContext({ from: '/_authenticated' })
  useDocumentTitle(screenTitle(location.pathname, user?.permissions ?? []))
  useResponsiveTables()
  const { theme, palette, setMode, setPalette } = useTheme()

  // Acciones de la capa app que el buscador global ofrece junto a las suyas.
  const appActions = useMemo<PaletteItem[]>(
    () => [
      {
        key: 'action:theme',
        kind: 'action',
        label: theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro',
        sub: 'Apariencia del panel',
        icon: theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />,
        run: () => setMode(theme === 'dark' ? 'light' : 'dark'),
      },
      {
        key: 'action:notifications',
        kind: 'action',
        label: 'Ver notificaciones',
        sub: 'Historial completo, por categoría',
        icon: <Bell className="w-4 h-4" />,
        href: '/notifications',
      },
      // Un acceso por tema de la galería («tema grafito», «tema pergamino»…).
      ...THEME_PALETTES.filter((p) => p.id !== palette).map<PaletteItem>((p) => ({
        key: `action:palette:${p.id}`,
        kind: 'action',
        label: `Tema ${p.name}`,
        sub: `${p.scheme === 'dark' ? 'Oscuro' : 'Claro'} · ${p.description}`,
        icon: <Palette className="w-4 h-4" />,
        run: () => setPalette(p.id),
        searchOnly: true,
      })),
    ],
    [theme, palette, setMode, setPalette],
  )

  return (
    <div className="flex h-dvh w-full bg-[var(--color-background)] overflow-hidden">
      <Sidebar />
      <div className="flex flex-1 min-w-0 flex-col overflow-hidden">
        <TopNav search={<CommandPalette extraActions={appActions} />} downloads={<DownloadCenter />} />
        <KeyboardShortcutsDialog />
        <WorkingYearBanner />
        <SeasonBanner />
        <DelegationBanner />
        {/* Contenedor Principal con Transición Suave Suiza */}
        <main className="flex-1 overflow-x-hidden overflow-y-auto p-4 sm:p-6 lg:p-8 relative">
          {/* Solo entrada (sin esperar la salida de la página anterior): antes `mode="wait"`
              sumaba ~0,76 s por navegación. Ahora ~0,22 s y la página nueva aparece al instante. */}
          <m.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.25, 1, 0.5, 1] }}
            className="w-full min-h-full"
          >
            {children}
          </m.div>
        </main>
      </div>
    </div>
  )
}
export default PrivateDashboardLayout
