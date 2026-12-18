import { useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CheckCircle2 } from 'lucide-react'
import { AcademicClosureService } from '../api/academic-closure.service'
import { ClassroomsService } from '@/features/classrooms/api/classrooms.service'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { DrawerShell, DrawerHeader, DrawerActions } from '@/shared/ui/drawer-shell'
import { Button, Spinner, SkeletonList, SwissFormSelect, SwissTextarea } from '@/shared/ui'
import { apiErrorMessage, asApiError } from '@/shared/api/api-error'

interface Candidate {
  enrollmentId: string
  studentName: string
  subjectId: string
  subjectName: string
  average: number
  decemberScore: number | null
  finalScore: number | null
}

/**
 * Examen de diciembre (solo si Dirección lo activó en Ajustes): por curso,
 * las materias con promedio menor a 51 y su nota del examen.
 */
export function DecemberExamsStep({ academicYearId, onChanged }: { academicYearId: string; onChanged: () => void }) {
  const qc = useQueryClient()
  const [picked, setClassroomId] = useState('')
  const [editing, setEditing] = useState<Candidate | null>(null)
  const [score, setScore] = useState(51)
  const [notes, setNotes] = useState('')

  const classrooms = useQuery({
    queryKey: ['annual-sheet-classrooms', academicYearId],
    queryFn: () => ClassroomsService.getAll(1, 50, undefined, academicYearId),
    select: (r) => r?.data ?? [],
  })
  const classroomId = picked || (classrooms.data?.[0]?.id ?? '')

  const sheet = useQuery({
    queryKey: ['annual-sheet', classroomId],
    queryFn: () => AcademicClosureService.getAnnualSheet(classroomId),
    enabled: !!classroomId,
  })

  // Primaria no rinde recuperatorio: pasa de grado con refuerzo (RM 0001/2026).
  const isPrimaria = sheet.data?.classroom.level === 'PRIMARIA'
  const candidates = useMemo<Candidate[]>(() => {
    const out: Candidate[] = []
    if (sheet.data?.classroom.level === 'PRIMARIA') return out
    for (const s of sheet.data?.students ?? [])
      for (const g of s.gradesBySubject)
        if (g.needsDecemberExam || (g.annualAverage !== null && g.annualAverage < 51))
          out.push({
            enrollmentId: s.enrollmentId,
            studentName: s.fullName,
            subjectId: g.subjectId,
            subjectName: g.subjectName,
            average: g.annualAverage ?? 0,
            decemberScore: g.decemberScore,
            finalScore: g.finalScore,
          })
    return out
  }, [sheet.data])

  const save = useMutation({
    mutationFn: (c: Candidate) =>
      AcademicClosureService.recordDecemberExam({
        enrollmentId: c.enrollmentId,
        subjectId: c.subjectId,
        decemberScore: score,
        notes: notes.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Nota del examen guardada.')
      setEditing(null)
      qc.invalidateQueries({ queryKey: ['annual-sheet', classroomId] })
      onChanged()
    },
    onError: (e) => toast.error(apiErrorMessage(asApiError(e), 'No se pudo guardar la nota del examen.')),
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (editing) save.mutate(editing)
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 max-w-xs">
        <span className="text-micro font-black uppercase tracking-wider text-uecg-secondary">Curso</span>
        <SwissFormSelect value={classroomId} onChange={(e) => setClassroomId(e.target.value)} className="uecg-field">
          {(classrooms.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {classroomLabel(c)}
            </option>
          ))}
        </SwissFormSelect>
      </label>

      {sheet.isLoading ? (
        <SkeletonList rows={4} label="Cargando estudiantes para el examen de diciembre" />
      ) : isPrimaria ? (
        <p className="border border-uecg-line p-3 text-caption text-uecg-gray">
          En Primaria no hay examen de diciembre: el estudiante es promovido con refuerzo pedagógico en las materias con promedio menor a 51.
        </p>
      ) : candidates.length === 0 ? (
        <p className="border border-uecg-line p-3 text-caption text-uecg-gray">En este curso nadie tiene materias con promedio menor a 51.</p>
      ) : (
        <ul className="border border-uecg-line divide-y divide-uecg-line">
          {candidates.map((c) => (
            <li key={`${c.enrollmentId}-${c.subjectId}`} className="px-3 py-2 flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="flex-1 min-w-0">
                <span className="block text-caption font-bold text-uecg-text">{c.studentName}</span>
                <span className="block text-micro text-uecg-gray">
                  {c.subjectName} · promedio {c.average}
                  {c.decemberScore !== null && ` · examen ${c.decemberScore} → ${c.finalScore !== null && c.finalScore >= 51 ? 'aprobada' : 'reprobada'}`}
                </span>
              </span>
              <Button
                variant={c.decemberScore === null ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => {
                  setEditing(c)
                  setScore(c.decemberScore ?? 51)
                  setNotes('')
                }}
              >
                {c.decemberScore === null ? 'Cargar nota' : 'Corregir'}
              </Button>
            </li>
          ))}
        </ul>
      )}

      <DrawerShell
        isOpen={!!editing}
        onClose={() => setEditing(null)}
        maxWidth="max-w-[440px]"
        header={<DrawerHeader title="Examen de diciembre" kicker={editing?.subjectName ?? ''} onClose={() => setEditing(null)} variant="default" />}
      >
        <form onSubmit={submit} className="p-4 sm:p-6 flex flex-col gap-4 text-xs">
          <div className="p-3 bg-uecg-surface border border-uecg-line">
            <p className="font-bold text-uecg-text">{editing?.studentName}</p>
            <p className="text-uecg-danger font-bold">Promedio anual: {editing?.average}</p>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-bold text-uecg-text uppercase text-caption">Nota del examen (0 a 100)</span>
            <input
              type="number"
              min={0}
              max={100}
              value={score}
              onChange={(e) => setScore(Math.max(0, Math.min(100, parseInt(e.target.value) || 0)))}
              className="uecg-field tabular-nums font-bold"
              required
            />
            <span className="text-micro text-uecg-secondary">Con 51 o más la materia queda aprobada con 51.</span>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-bold text-uecg-text uppercase text-caption">Observaciones (opcional)</span>
            <SwissTextarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="uecg-field" />
          </label>
          <DrawerActions className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
            <Button variant="primary" type="submit" disabled={save.isPending}>
              {save.isPending ? <Spinner /> : <CheckCircle2 className="w-4 h-4" />} Guardar nota
            </Button>
          </DrawerActions>
        </form>
      </DrawerShell>
    </div>
  )
}
