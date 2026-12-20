import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import * as RadixDialog from '@radix-ui/react-dialog'
import { useRouteContext, useRouter } from '@tanstack/react-router'
import { hotkeysEnabled, useHotkeyPreferences } from '@/shared/lib/hotkey-preferences'
import {
  ArrowRight,
  Award,
  ClipboardCheck,
  Command,
  CornerDownLeft,
  History,
  IdCard,
  ScrollText,
  Search,
  ShieldAlert,
  UserPlus,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react'
import { useAdvisedClassrooms } from '@/shared/hooks/use-advised-classrooms'
import { MASTER_SIDEBAR_LINKS } from '@/shared/constants/navigation'
import { Skeleton, Spinner, Button } from '@/shared/ui'
import { cn } from '@/shared/utils/cn'
import { usePaletteSearch } from '../hooks/use-palette-search'
import { clearRecents, pushRecent, readRecents } from '../lib/recents'
import { fold, looksLikeCi } from '../lib/text'
import type { PaletteGroup, PaletteItem } from '../model/types'
import { Highlight } from './highlight'
import { isMacPlatform } from '@/shared/hooks/use-hotkey'

const LIST_ID = 'uecg-palette-list'
const optionId = (key: string) => `uecg-palette-opt-${key.replace(/[^\w-]/g, '_')}`

interface CommandPaletteProps {
  /** Acciones que aporta la capa app (p. ej. cambiar el tema), filtradas por el texto. */
  extraActions?: PaletteItem[]
}

/**
 * Buscador global (Ctrl/⌘+K): estudiantes, cursos, módulos y acciones rápidas,
 * navegable por teclado (patrón combobox + listbox con aria-activedescendant).
 */
export function CommandPalette({ extraActions = [] }: CommandPaletteProps) {
  const [open, setOpen] = useState(false)
  const showKeys = useHotkeyPreferences((s) => s.showKeys)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [recentsVersion, setRecentsVersion] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const router = useRouter()
  const { user, can } = useRouteContext({ from: '/_authenticated' })
  const permissions: string[] = useMemo(() => user?.permissions ?? [], [user])
  const isRoot = permissions.includes('manage:all:all')

  // Estudiantes: solo con lectura general (el CI completo identifica a un estudiante exacto).
  const canStudents = can('read:all', 'Enrollment') && can('read:all', 'Student')
  const canClassrooms = canStudents
  const canCarnet = can('create:any', 'Identity')
  const canAnnual = can('read:all', 'AnnualClosure') || can('manage:all', 'AnnualClosure')

  const search = usePaletteSearch(query, { open, students: canStudents, classrooms: canClassrooms })

  // Atajo global
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && hotkeysEnabled()) {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const isAdvisor = !!useAdvisedClassrooms(permissions).data?.length
  const modules: PaletteItem[] = useMemo(() => {
    const seen = new Set<string>()
    return MASTER_SIDEBAR_LINKS.filter((l) => {
      if (seen.has(l.href)) return false
      const allowed = isRoot || l.permissions.some((p) => permissions.includes(p))
      const hidden = !isRoot && l.hideIfHas?.some((p) => permissions.includes(p))
      if (!allowed || hidden || (l.advisorOnly && !isAdvisor)) return false
      seen.add(l.href)
      return true
    }).map((l) => {
      const Icon = l.icon
      return {
        key: `module:${l.href}`,
        kind: 'module' as const,
        label: l.name,
        sub: l.desc,
        href: l.href,
        icon: <Icon className="w-4 h-4" />,
        highlight: true,
        recent: { id: l.href, kind: 'module' as const },
      }
    })
  }, [permissions, isRoot, isAdvisor])

  const quickActions: PaletteItem[] = useMemo(() => {
    const list: (PaletteItem | false)[] = [
      can('write:any', 'Enrollment') && {
        key: 'action:new-enrollment',
        kind: 'action',
        label: 'Nueva inscripción',
        sub: 'Registrar un estudiante en la gestión activa',
        href: '/enrollments/new',
        icon: <UserPlus className="w-4 h-4" />,
      },
      (can('manage:all', 'Discipline') || can('read:all', 'Discipline')) && {
        key: 'action:discipline',
        kind: 'action',
        label: 'Registrar falta disciplinaria',
        sub: 'Kárdex disciplinario y citaciones',
        href: '/discipline',
        icon: <ShieldAlert className="w-4 h-4" />,
      },
      (can('read:all', 'Attendance') || can('manage:all', 'Attendance')) && {
        key: 'action:attendance',
        kind: 'action',
        label: 'Control de asistencia y portería',
        sub: 'Salidas del día, pases y exportar planilla',
        href: '/attendance',
        icon: <ClipboardCheck className="w-4 h-4" />,
      },
      {
        key: 'action:profile',
        kind: 'action',
        label: 'Mi perfil',
        sub: 'Datos personales y contraseña',
        href: '/profile',
        icon: <UserRound className="w-4 h-4" />,
      },
      ...extraActions,
    ]
    return list.filter(Boolean) as PaletteItem[]
  }, [can, extraActions])

  const groups: PaletteGroup[] = useMemo(() => {
    const q = query.trim()
    const fq = fold(q)
    const matches = (it: PaletteItem) => !fq || fold(`${it.label} ${it.sub ?? ''}`).includes(fq)

    if (!q) {
      void recentsVersion
      const recents: PaletteItem[] = readRecents(user?.id).map((r) => ({
        key: `recent:${r.kind}:${r.id}`,
        kind: 'recent',
        label: r.label,
        sub: r.sub,
        href: r.href,
        icon: <History className="w-4 h-4" />,
        recent: r.kind === 'student' || r.kind === 'classroom' || r.kind === 'module' ? { id: r.id, kind: r.kind } : undefined,
      }))
      return [
        { id: 'recents', title: 'Recientes', items: recents },
        { id: 'actions', title: 'Acciones rápidas', items: quickActions.filter((a) => !a.searchOnly) },
        { id: 'modules', title: 'Módulos', items: modules },
      ].filter((g) => g.items.length)
    }

    const students: PaletteItem[] = search.students.map((s) => {
      // RUDE (único) como filtro; si es solo dígitos se usa el nombre (la URL convertiría el RUDE en número).
      const key = s.rudeCode && !/^\d+$/.test(s.rudeCode) ? s.rudeCode : s.name
      const base = `/students?q=${encodeURIComponent(key)}&enrollment=${encodeURIComponent(s.enrollmentId)}`
      return {
        key: `student:${s.enrollmentId}`,
        kind: 'student',
        label: s.name,
        sub: [s.classroom, s.rudeCode && `RUDE ${s.rudeCode}`].filter(Boolean).join(' · '),
        href: `${base}&open=kardex`,
        icon: <UsersRound className="w-4 h-4" />,
        highlight: true,
        badge: looksLikeCi(q) && search.students.length === 1 ? 'CI exacto' : undefined,
        subActions: [
          canCarnet && { label: 'Carnet', href: `${base}&open=carnet` },
          canAnnual && { label: 'Boletín', href: `${base}&open=annual` },
        ].filter(Boolean) as { label: string; href: string }[],
        recent: { id: s.enrollmentId, kind: 'student' },
      }
    })
    const classrooms: PaletteItem[] = search.classrooms.map((c) => ({
      key: `classroom:${c.id}`,
      kind: 'classroom',
      label: c.label,
      sub: ['Ver estudiantes del curso', c.shift].filter(Boolean).join(' · '),
      href: `/students?classroom=${encodeURIComponent(c.id)}`,
      icon: <ScrollText className="w-4 h-4" />,
      highlight: true,
      recent: { id: c.id, kind: 'classroom' },
    }))

    return [
      canStudents && { id: 'students', title: 'Estudiantes', items: students, loading: search.loadingStudents && !students.length },
      canClassrooms && { id: 'classrooms', title: 'Cursos', items: classrooms, loading: search.loadingClassrooms && !classrooms.length },
      { id: 'modules', title: 'Módulos', items: modules.filter(matches) },
      { id: 'actions', title: 'Acciones', items: quickActions.filter(matches) },
    ].filter((g): g is PaletteGroup => !!g && (g.items.length > 0 || !!g.loading))
  }, [query, search, modules, quickActions, canStudents, canClassrooms, canCarnet, canAnnual, user?.id, recentsVersion])

  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups])
  const safeActive = Math.min(active, Math.max(flat.length - 1, 0))
  const activeItem = flat[safeActive]

  // Mantener visible la opción activa al moverse con el teclado.
  useEffect(() => {
    if (!activeItem) return
    document.getElementById(optionId(activeItem.key))?.scrollIntoView?.({ block: 'nearest' })
  }, [activeItem])

  const close = () => {
    setOpen(false)
    setQuery('')
    setActive(0)
  }

  const choose = (item: PaletteItem, newTab = false, href = item.href) => {
    if (item.recent && href) {
      pushRecent(user?.id, { kind: item.recent.kind, id: item.recent.id, label: item.label, sub: item.sub, href })
    }
    if (item.run) {
      close()
      item.run()
      return
    }
    if (!href) return
    if (newTab) {
      window.open(href, '_blank', 'noopener')
      return
    }
    close()
    void router.navigate({ href })
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!flat.length) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((safeActive + 1) % flat.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((safeActive - 1 + flat.length) % flat.length)
    } else if (e.key === 'Home' && e.ctrlKey) {
      e.preventDefault()
      setActive(0)
    } else if (e.key === 'End' && e.ctrlKey) {
      e.preventDefault()
      setActive(flat.length - 1)
    } else if (e.key === 'Enter' && activeItem) {
      e.preventDefault()
      choose(activeItem, e.ctrlKey || e.metaKey)
    }
  }

  const q = query.trim()
  const searching = search.isStale || search.loadingStudents || search.loadingClassrooms
  const hasRecents = !q && groups.some((g) => g.id === 'recents')
  let index = -1

  return (
    <RadixDialog.Root open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
      <RadixDialog.Trigger asChild>
        <button
          type="button"
          id="tour-global-search"
          aria-label="Abrir buscador (Ctrl+K)"
          className="flex items-center justify-center sm:justify-start h-10 w-10 shrink-0 sm:shrink sm:min-w-0 sm:w-full sm:overflow-hidden sm:max-w-[320px] relative group text-left border border-uecg-line bg-uecg-surface hover:bg-uecg-card hover:border-uecg-blue transition-colors cursor-pointer"
        >
          <Search className="sm:absolute sm:left-3 w-4 h-4 text-uecg-gray group-hover:text-uecg-blue transition-colors" />
          <span className="hidden sm:block w-full pl-10 pr-16 py-2.5 truncate text-micro font-black tracking-widest uppercase text-uecg-gray group-hover:text-uecg-text transition-colors">
            Buscar en el sistema
          </span>
          {showKeys && <kbd className="hidden sm:flex absolute right-2.5 items-center gap-1 font-sans text-micro font-black uppercase bg-uecg-card border border-uecg-line px-1.5 py-0.5 text-uecg-gray">
            {isMacPlatform() ? <Command className="w-2.5 h-2.5" /> : 'Ctrl'} K
          </kbd>}
        </button>
      </RadixDialog.Trigger>

      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-[10100] bg-uecg-overlay backdrop-blur-[2px] animate-[uecg-fade-in_150ms_ease-out]" />
        <RadixDialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            ;(e.currentTarget as HTMLElement).querySelector<HTMLInputElement>('input')?.focus()
          }}
          className="fixed left-1/2 top-[8vh] sm:top-[12vh] -translate-x-1/2 z-[10101] w-[calc(100vw-2rem)] max-w-2xl bg-uecg-elevated border border-uecg-line shadow-uecg flex flex-col overflow-hidden animate-[uecg-tooltip-in_160ms_var(--ease-uecg)]"
        >
          <RadixDialog.Title className="sr-only">Buscador del sistema</RadixDialog.Title>

          <div className="relative flex items-center border-b border-uecg-line">
            <Search className="absolute left-4 w-5 h-5 text-uecg-blue" aria-hidden="true" />
            <input
              role="combobox"
              aria-expanded={flat.length > 0}
              aria-controls={LIST_ID}
              aria-activedescendant={activeItem ? optionId(activeItem.key) : undefined}
              aria-autocomplete="list"
              aria-label="Buscar estudiantes, cursos, módulos o acciones"
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActive(0)
              }}
              onKeyDown={onKeyDown}
              placeholder={canStudents ? 'Estudiante, CI, RUDE, curso o módulo…' : 'Módulo o acción…'}
              className="w-full bg-transparent pl-12 pr-24 py-4 sm:py-5 text-base sm:text-lg font-black tracking-tight text-uecg-text outline-none placeholder:text-uecg-gray/60 placeholder:font-bold"
            />
            <div className="absolute right-3 flex items-center gap-2">
              {searching && q.length >= 2 && <Spinner size="sm" label="Buscando" className="text-uecg-blue" />}
              <RadixDialog.Close
                aria-label="Cerrar buscador"
                className="h-8 w-8 inline-flex items-center justify-center text-uecg-gray hover:text-uecg-text hover:bg-uecg-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </RadixDialog.Close>
            </div>
          </div>

          <div
            ref={listRef}
            id={LIST_ID}
            role="listbox"
            aria-label="Resultados"
            className="max-h-[60vh] sm:max-h-[56vh] overflow-y-auto overscroll-contain p-2 custom-scrollbar"
          >
            {groups.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-caption font-black uppercase tracking-widest text-uecg-text">Sin resultados</p>
                <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray mt-1">
                  {q.length < 2 ? 'Escribe al menos 2 letras' : `No hay coincidencias para «${q}»`}
                </p>
              </div>
            ) : (
              groups.map((g) => (
                <div key={g.id} role="group" aria-labelledby={`grp-${g.id}`} className="mb-1 last:mb-0">
                  <div className="flex items-center justify-between px-3 pt-2 pb-1">
                    <span id={`grp-${g.id}`} className="text-micro font-black uppercase tracking-widest text-uecg-gray">
                      {g.title}
                    </span>
                    {g.id === 'recents' && hasRecents && (
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => {
                          clearRecents(user?.id)
                          setRecentsVersion((v) => v + 1)
                        }}
                        className="text-micro font-black uppercase tracking-widest text-uecg-gray hover:text-uecg-danger cursor-pointer"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                  {g.loading && (
                    <div className="flex flex-col gap-1 px-3 py-1" aria-hidden="true">
                      {[0, 1].map((i) => (
                        <div key={i} className="flex items-center gap-3 py-2">
                          <Skeleton className="w-8 h-8" />
                          <div className="flex-1 flex flex-col gap-1.5">
                            <Skeleton className="h-3 w-1/2" />
                            <Skeleton className="h-2.5 w-1/3" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {g.items.map((item) => {
                    index += 1
                    const i = index
                    const isActive = i === safeActive
                    return (
                      <div
                        key={item.key}
                        id={optionId(item.key)}
                        role="option"
                        aria-selected={isActive}
                        onMouseMove={() => !isActive && setActive(i)}
                        onClick={(e) => choose(item, e.ctrlKey || e.metaKey)}
                        className={cn(
                          'group flex items-center gap-3 px-3 py-2.5 cursor-pointer border-l-2 transition-colors',
                          isActive ? 'bg-uecg-surface border-uecg-blue' : 'border-transparent',
                        )}
                      >
                        <span
                          className={cn(
                            'w-8 h-8 shrink-0 inline-flex items-center justify-center border transition-colors',
                            isActive
                              ? 'bg-uecg-blue text-uecg-on-blue border-uecg-blue'
                              : 'bg-uecg-card text-uecg-gray border-uecg-line',
                          )}
                          aria-hidden="true"
                        >
                          {item.icon}
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="flex items-center gap-2">
                            <span className="truncate text-caption font-black uppercase tracking-wider text-uecg-text">
                              {item.highlight ? <Highlight text={item.label} query={q} /> : item.label}
                            </span>
                            {item.badge && (
                              <span className="shrink-0 text-micro font-black uppercase tracking-wider px-1.5 py-0.5 bg-uecg-blue text-uecg-on-blue">
                                {item.badge}
                              </span>
                            )}
                          </span>
                          {item.sub && (
                            <span className="block truncate text-micro font-bold uppercase tracking-widest text-uecg-gray mt-0.5">
                              {item.highlight && item.kind !== 'module' ? <Highlight text={item.sub} query={q} /> : item.sub}
                            </span>
                          )}
                        </span>
                        {item.subActions && item.subActions.length > 0 && (
                          <span className={cn('hidden sm:flex items-center gap-1', !isActive && 'opacity-0 group-hover:opacity-100')}>
                            {item.subActions.map((a) => (
                              <Button variant="secondary" size="sm"
                                key={a.label}
                                tabIndex={-1}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  choose(item, e.ctrlKey || e.metaKey, a.href)
                                }}
                              >
                                {a.label === 'Carnet' ? <IdCard className="w-3 h-3" /> : <Award className="w-3 h-3" />}
                                {a.label}
                              </Button>
                            ))}
                          </span>
                        )}
                        {isActive ? (
                          <CornerDownLeft className="w-4 h-4 text-uecg-blue shrink-0" aria-hidden="true" />
                        ) : (
                          <ArrowRight className="w-4 h-4 text-uecg-gray/50 shrink-0" aria-hidden="true" />
                        )}
                      </div>
                    )
                  })}
                </div>
              ))
            )}
          </div>

          <div className="hidden sm:flex items-center gap-4 border-t border-uecg-line px-4 py-2.5 text-micro font-bold uppercase tracking-widest text-uecg-gray">
            <span>
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd> Navegar
            </span>
            <span>
              <Kbd>Enter</Kbd> Abrir
            </span>
            <span>
              <Kbd>Ctrl</Kbd>+<Kbd>Enter</Kbd> Nueva pestaña
            </span>
            <span className="ml-auto">
              <Kbd>Esc</Kbd> Cerrar
            </span>
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-5 h-5 px-1 mx-0.5 border border-uecg-line bg-uecg-card font-sans text-micro font-black text-uecg-text">
      {children}
    </kbd>
  )
}
