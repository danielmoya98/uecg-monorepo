import { SwissEmptyState, SwissSearchInput, SwissSelect } from '@/shared/ui'
import { GRADE_DISPLAY_MAP, type Classroom } from '@/features/classrooms/types/classrooms.types'
import { classroomCode, classroomLabel } from '@/features/discipline/lib/classroom-label'
import { LEVEL_LABELS, levelClasses, type EducationLevel } from '@/shared/lib/level-colors'
import { matchesWords } from '@/shared/lib/search'
import { shiftLabel } from '@/shared/lib/shift-label'
import type { CourseProgress } from '../lib/workload'

const LEVEL_ORDER: EducationLevel[] = ['INICIAL', 'PRIMARIA', 'SECUNDARIA']

interface ClassroomSelectorProps {
  classrooms: Classroom[]
  selectedId?: string
  onSelect: (classroom: Classroom) => void
  search: string
  onSearchChange: (value: string) => void
  level: string
  onLevelChange: (level: string) => void
  onClearFilters: () => void
  /** Materias con docente por curso; sin él (rol que no ve todo), no se muestra. */
  progress?: ReadonlyMap<string, CourseProgress>
}

/** Cursos de la gestión agrupados por nivel, con su avance de asignación (DECISIONES_UX §10). */
export const ClassroomSelector = ({
  classrooms,
  selectedId,
  onSelect,
  search,
  onSearchChange,
  level,
  onLevelChange,
  onClearFilters,
  progress,
}: ClassroomSelectorProps) => {
  const levels = LEVEL_ORDER.filter((l) => classrooms.some((c) => c.level === l))
  const visible = classrooms.filter(
    (c) =>
      (!level || c.level === level) &&
      (!search.trim() || matchesWords(`${classroomLabel(c)} ${classroomCode(c)} ${shiftLabel(c.shift)}`, search)),
  )
  const byCode = (a: Classroom, b: Classroom) => classroomCode(a).localeCompare(classroomCode(b))

  return (
    <div className="flex flex-col gap-3 lg:sticky lg:top-4">
      <SwissSearchInput value={search} onChange={onSearchChange} placeholder="Buscar curso..." />
      {levels.length > 1 && (
        <SwissSelect
          value={level}
          onChange={onLevelChange}
          options={[{ id: '', label: 'Todos los niveles' }, ...levels.map((l) => ({ id: l, label: LEVEL_LABELS[l] }))]}
          placeholder="Todos los niveles"
        />
      )}

      <nav aria-label="Cursos" className="border border-uecg-line bg-uecg-card shadow-sm max-h-72 overflow-y-auto lg:max-h-[calc(100dvh-230px)] custom-scrollbar">
        {visible.length === 0 ? (
          <SwissEmptyState
            className="!py-10"
            variant={classrooms.length ? 'no-results' : 'no-data'}
            title={classrooms.length ? 'Ningún curso coincide' : 'Todavía no hay cursos'}
            description={classrooms.length ? undefined : 'Créalos en Cursos y paralelos.'}
            onClearFilters={onClearFilters}
          />
        ) : (
          levels.map((l) => {
            const rows = visible.filter((c) => c.level === l).sort(byCode)
            if (!rows.length) return null
            return (
              <section key={l} aria-label={LEVEL_LABELS[l]}>
                <h2 className="border-b border-uecg-line bg-uecg-surface px-3 py-2 text-micro font-black uppercase tracking-widest text-uecg-gray">
                  {LEVEL_LABELS[l]}
                </h2>
                <ul>
                  {rows.map((c) => {
                    const active = selectedId === c.id
                    const p = progress?.get(c.id)
                    const missing = p ? p.total - p.assigned : 0
                    return (
                      <li key={c.id} className="border-b border-uecg-line last:border-b-0">
                        <button
                          type="button"
                          onClick={() => onSelect(c)}
                          aria-current={active ? 'true' : undefined}
                          className={`flex w-full items-center gap-3 border-l-4 px-3 py-2.5 text-left transition-colors cursor-pointer ${
                            active ? 'border-l-uecg-blue bg-uecg-surface-tint' : 'border-l-transparent hover:bg-uecg-surface'
                          }`}
                        >
                          <span className={`flex h-8 w-9 shrink-0 items-center justify-center border text-xs font-black ${levelClasses(c.level, 'solid')}`}>
                            {classroomCode(c)}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-xs">
                            <span className={`font-black ${active ? 'text-uecg-blue' : 'text-uecg-text'}`}>
                              {GRADE_DISPLAY_MAP[c.grade] ?? c.grade} "{c.section}"
                            </span>
                            <span className="text-uecg-gray lg:hidden xl:inline"> · {shiftLabel(c.shift)}</span>
                          </span>
                          {p && p.total > 0 && (
                            <span
                              title={missing ? `Faltan ${missing} materias por asignar` : 'Todas las materias tienen docente'}
                              aria-label={`${p.assigned} de ${p.total} materias con docente`}
                              className={`shrink-0 border px-1.5 py-0.5 text-micro font-black tabular-nums ${
                                missing
                                  ? 'border-uecg-warning/25 bg-uecg-warning-soft text-uecg-warning'
                                  : 'border-uecg-success/25 bg-uecg-success-soft text-uecg-success'
                              }`}
                            >
                              {p.assigned}/{p.total}
                            </span>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })
        )}
      </nav>
    </div>
  )
}

export default ClassroomSelector
