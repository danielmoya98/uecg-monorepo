import type { ReactNode } from 'react'
import { useFormContext } from 'react-hook-form'
import { useQuery } from '@tanstack/react-query'
import { PencilLine } from 'lucide-react'
import { Button } from '@/shared/ui'
import { ClassroomsService } from '@/features/classrooms/api/classrooms.service'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import type { RudeFormValues } from '../../api/student.schema'

const TYPES: Record<string, string> = { NUEVO: 'Nuevo', ANTIGUO: 'Antiguo', TRASPASO: 'Traspaso', EXTRANJERO: 'Extranjero' }
const LIVES_WITH: Record<string, string> = {
  PADRE_Y_MADRE: 'Padre y madre',
  SOLO_PADRE: 'Solo padre',
  SOLO_MADRE: 'Solo madre',
  TUTOR: 'Tutor(a)',
  SOLO: 'Solo(a)',
  CENTRO_ACOGIDA: 'Centro de acogida',
}
const RELATIONSHIPS: Record<string, string> = {
  PADRE: 'Padre',
  MADRE: 'Madre',
  TUTOR: 'Tutor(a)',
  TUTOR_EXTRAORDINARIO: 'Tutor extraordinario',
}

const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(' ')
/** «2015-05-20» → «20/05/2015». */
const day = (iso?: string) => iso?.slice(0, 10).split('-').reverse().join('/')

function Section({ title, onEdit, rows }: { title: string; onEdit: () => void; rows: [string, ReactNode][] }) {
  return (
    <section className="border border-uecg-line">
      <header className="flex items-center justify-between gap-3 border-b border-uecg-line bg-uecg-surface px-4 py-2">
        <h3 className="text-caption font-bold text-uecg-text">{title}</h3>
        <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`Corregir ${title}`} leftIcon={<PencilLine className="h-3.5 w-3.5" />}>
          Corregir
        </Button>
      </header>
      <dl className="grid gap-x-6 gap-y-3 p-4 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-micro text-uecg-gray">{label}</dt>
            <dd className="text-caption font-bold uppercase text-uecg-text">{value || '—'}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

interface StepReviewProps {
  academicYearId: string
  onEdit: (step: number) => void
  /** Papeles que la familia debe entregar según el tipo de inscripción. */
  documents: (enrollmentType: string) => { label: string; optional?: boolean }[]
}

/** Último paso: lo esencial de la ficha para confirmarlo con la familia antes de guardar. */
export default function StepReview({ academicYearId, onEdit, documents }: StepReviewProps) {
  const v = useFormContext<RudeFormValues>().getValues()
  // Misma consulta que el selector de curso: ya está en caché.
  const { data } = useQuery({
    queryKey: ['classrooms_enrollment', academicYearId],
    queryFn: () => ClassroomsService.getAll(1, 100, '', academicYearId, undefined, undefined, undefined, true),
  })
  const classroom = data?.data?.find((c) => c.id === v.classroomId)

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-black text-uecg-text">Revisa antes de guardar</h2>
        <p className="text-caption text-uecg-secondary">
          Confirma estos datos con la familia. Si algo está mal, corrígelo: no se pierde lo demás.
        </p>
      </div>
      <Section
        title="Estudiante"
        onEdit={() => onEdit(1)}
        rows={[
          ['Nombre completo', join(v.names, v.lastNamePaterno, v.lastNameMaterno)],
          ['Documento', join(v.ci, v.complement, v.expedition)],
          ['Fecha de nacimiento', day(v.birthDate)],
          ['Lugar de nacimiento', [v.birthDepartment, v.birthCountry].filter(Boolean).join(', ')],
        ]}
      />
      <Section
        title="Domicilio"
        onEdit={() => onEdit(2)}
        rows={[
          ['Dirección', [join(v.street, v.houseNumber), v.zone].filter(Boolean).join(', ')],
          ['Municipio', [v.municipality, v.department].filter(Boolean).join(', ')],
          ['Celular', v.cellphone],
        ]}
      />
      <Section
        title="Tutores"
        onEdit={() => onEdit(3)}
        rows={[
          ['Vive con', LIVES_WITH[v.livesWith]],
          ...v.guardians.map((g, i): [string, ReactNode] => [
            v.guardians.length > 1 ? `${i + 1}. ${RELATIONSHIPS[g.relationship]}` : RELATIONSHIPS[g.relationship],
            [join(g.names, g.lastNamePaterno, g.lastNameMaterno), g.ci && `CI ${g.ci}`, g.phone].filter(Boolean).join(' · '),
          ]),
        ]}
      />
      <Section
        title="Asignación"
        onEdit={() => onEdit(4)}
        rows={[
          ['Curso', classroom && classroomLabel(classroom)],
          ['Tipo de inscripción', TYPES[v.enrollmentType]],
          ...(v.enrollmentType === 'TRASPASO' ? ([['Código RUDE', v.rudeCode]] as [string, ReactNode][]) : []),
        ]}
      />
      <section className="border-l-4 border-uecg-blue bg-uecg-surface p-4">
        <h3 className="text-caption font-bold text-uecg-text">Documentos que debe entregar</h3>
        <ul className="mt-1 list-disc pl-5 text-caption text-uecg-secondary">
          {documents(v.enrollmentType).map((d) => (
            <li key={d.label}>
              {d.label}
              {d.optional && ' (opcional)'}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-micro text-uecg-gray">Se marcan como recibidos al aprobar la inscripción en la bandeja.</p>
      </section>
    </div>
  )
}
