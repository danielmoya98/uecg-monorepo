import { AlertTriangle, ArrowRightLeft, Crown } from 'lucide-react'
import { Spinner, SwissFormSelect } from '@/shared/ui'
import type { StaffResponsibilities, User } from '../types/users.types'

interface StaffHandoverProps {
  duties: StaffResponsibilities | undefined
  isLoading: boolean
  hasTeaching: boolean
  teachers: User[]
  toUserId: string
  onChange: (toUserId: string) => void
}

/**
 * Al inactivar una cuenta: lo que tiene a cargo y a quién pasarlo. Sin traspaso,
 * sus cursos quedan sin quien tome lista ni cargue notas.
 */
export default function StaffHandover({ duties, isLoading, hasTeaching, teachers, toUserId, onChange }: StaffHandoverProps) {
  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-micro font-bold uppercase tracking-widest text-uecg-gray">
        <Spinner size="sm" label="" /> Revisando lo que tiene a cargo…
      </div>
    )
  }
  if (!duties || (!hasTeaching && !duties.isDirectorTitular)) return null

  const items = [
    ...duties.assignments.map((a) => `${a.subject} · ${a.classroom}`),
    ...duties.advisorOf.map((c) => `Asesor de ${c.classroom}`),
    ...(duties.activeSubstitutions > 0 ? [`${duties.activeSubstitutions} suplencia(s) en curso`] : []),
  ]

  return (
    <div className="flex flex-col gap-4" data-testid="staff-handover">
      {duties.isDirectorTitular && (
        <div role="note" className="flex gap-3 border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs text-uecg-text">
          <Crown className="w-4 h-4 shrink-0 text-amber-600" />
          <p>
            Es el <strong>director titular</strong>. Al inactivarla, el cargo queda <strong>vacante</strong> y el
            panel lo avisa: el SUPER_ADMIN asigna al nuevo director en la ficha de la institución. Las
            planillas de gestiones ya cerradas conservan su nombre.
          </p>
        </div>
      )}

      {hasTeaching && (
        <div className="border border-uecg-line p-4 flex flex-col gap-3">
          <p className="flex items-center gap-2 text-micro font-black uppercase tracking-widest text-uecg-text">
            <ArrowRightLeft className="w-4 h-4 text-uecg-blue" /> Tiene a cargo ({items.length})
          </p>
          <ul className="max-h-36 overflow-y-auto custom-scrollbar text-xs text-uecg-secondary list-disc pl-5 space-y-0.5">
            {items.map((it) => (
              <li key={it}>{it}</li>
            ))}
          </ul>

          <div>
            <label htmlFor="handover-to" className="label-swiss !text-micro !mb-1.5 block">
              Pasar todo a
            </label>
            <SwissFormSelect
              id="handover-to"
              value={toUserId}
              onChange={(e) => onChange(e.target.value)}
              className="uecg-field w-full font-bold"
            >
              <option value="">— Sin traspaso —</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName}
                </option>
              ))}
            </SwissFormSelect>
            <p className="mt-1.5 text-micro text-uecg-gray leading-relaxed">
              Las materias van con su horario. Notas, asistencia y auditoría ya registradas siguen a nombre de quien las hizo.
            </p>
          </div>

          {!toUserId && (
            <p role="alert" className="flex gap-2 text-xs text-red-700 dark:text-red-400">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Sin traspaso, estos cursos quedarán sin docente que tome lista ni cargue notas hasta que los reasignes en Carga horaria.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
