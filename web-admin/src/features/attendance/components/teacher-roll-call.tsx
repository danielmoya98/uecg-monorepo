import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Clock, XCircle, FileHeart, RotateCcw, Save, Search, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { AttendanceService } from '../api/attendance.service'
import type { DailyBlock } from '../types/attendance.types'
import { ReportIncidentDialog } from './report-incident-dialog'
import { Spinner, Button, IconButton } from '@/shared/ui'
import { useResetOnChange } from '@/shared/hooks/use-reset-on-change'
import { apiErrorMessage } from '@/shared/api/api-error'
import { matchesWords } from '@/shared/lib/search'

type Status = 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED'

interface RollRow {
  enrollmentId: string
  student: { id: string; names: string; lastNamePaterno?: string; lastNameMaterno?: string }
  record: { status: Status; timestamp?: string } | null
  activeJustification: { reason: string } | null
}

const todayStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const fullName = (s: RollRow['student']) =>
  [s.lastNamePaterno, s.lastNameMaterno, s.names].filter(Boolean).join(' ')

const OPTIONS: Array<{
  status: 'PRESENT' | 'LATE' | 'ABSENT'
  label: string
  icon: typeof CheckCircle2
  on: string
}> = [
  { status: 'PRESENT', label: 'Presente', icon: CheckCircle2, on: 'bg-green-600 text-white border-green-600' },
  { status: 'LATE', label: 'Atraso', icon: Clock, on: 'bg-yellow-500 text-white border-yellow-500' },
  { status: 'ABSENT', label: 'Falta', icon: XCircle, on: 'bg-red-600 text-white border-red-600' },
]

/**
 * Pase de lista del docente: todos parten como PRESENTES y solo se tocan las
 * excepciones (atrasos y faltas). Un solo botón guarda el bloque completo.
 */
export function TeacherRollCall({ block }: { block: DailyBlock }) {
  const queryClient = useQueryClient()
  const date = todayStr()
  const periodId = block.classPeriodIds[0]
  const [marks, setMarks] = useState<Record<string, Status>>({})
  const [dirty, setDirty] = useState(false)
  const [search, setSearch] = useState('')
  const [incidentFor, setIncidentFor] = useState<{ id: string; name: string } | null>(null)

  const { data: rows = [], isLoading } = useQuery<RollRow[]>({
    queryKey: ['rollCall', block.classroomId, periodId, date],
    queryFn: () => AttendanceService.getClassroomAttendance(block.classroomId, periodId, date),
  })

  // Al cargar (o cambiar de clase) se arma el estado inicial: todos presentes
  // Un refetch con los mismos datos ya no borra lo que el docente marcó.
  useResetOnChange([rows], () => {
    const initial: Record<string, Status> = {}
    for (const r of rows) {
      initial[r.enrollmentId] = r.activeJustification
        ? 'EXCUSED'
        : (r.record?.status ?? 'PRESENT')
    }
    setMarks(initial)
    setDirty(false)
  }, { immediate: true })

  const alreadySaved = rows.some((r) => r.record)

  const counts = useMemo(() => {
    const c = { PRESENT: 0, LATE: 0, ABSENT: 0, EXCUSED: 0 }
    Object.values(marks).forEach((s) => (c[s] += 1))
    return c
  }, [marks])

  const saveMutation = useMutation({
    mutationFn: () =>
      AttendanceService.saveBulk({
        classroomId: block.classroomId,
        teacherAssignmentId: block.teacherAssignmentId,
        classPeriodIds: block.classPeriodIds,
        date,
        records: Object.entries(marks).map(([enrollmentId, status]) => ({ enrollmentId, status })),
      }),
    onSuccess: () => {
      toast.success('Asistencia guardada', {
        description: `${counts.PRESENT + counts.EXCUSED} presentes · ${counts.LATE} atrasos · ${counts.ABSENT} faltas`,
      })
      setDirty(false)
      queryClient.invalidateQueries({ queryKey: ['rollCall'] })
      queryClient.invalidateQueries({ queryKey: ['attendanceMonitor'] })
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudo guardar la asistencia. Intenta de nuevo.')),
  })

  const setStatus = (enrollmentId: string, status: Status) => {
    setMarks((prev) => ({
      ...prev,
      // Tocar de nuevo el estado activo lo devuelve a "Presente"
      [enrollmentId]: prev[enrollmentId] === status ? 'PRESENT' : status,
    }))
    setDirty(true)
  }

  const resetAll = () => {
    setMarks((prev) => {
      const next: Record<string, Status> = {}
      for (const r of rows) next[r.enrollmentId] = r.activeJustification ? 'EXCUSED' : 'PRESENT'
      return Object.keys(prev).length ? next : prev
    })
    setDirty(true)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 p-16 border border-uecg-line bg-white text-micro font-black uppercase tracking-widest text-uecg-gray">
        <Spinner size="md" label="" className="text-uecg-blue" /> Cargando lista del curso...
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <div className="p-12 border border-uecg-line bg-white text-center">
        <p className="text-xs font-black uppercase tracking-widest text-uecg-dark">
          Este curso no tiene estudiantes inscritos
        </p>
        <p className="text-caption text-uecg-gray mt-1">
          Si es un error, avisa a Secretaría para revisar las inscripciones.
        </p>
      </div>
    )
  }

  const visible = search.trim() ? rows.filter((r) => matchesWords(fullName(r.student), search)) : rows

  return (
    <div className="flex flex-col gap-4 pb-24">
      {alreadySaved && !dirty && (
        <div className="px-4 py-2.5 border border-emerald-200 bg-emerald-50 text-caption font-bold text-emerald-800">
          La asistencia de esta clase ya fue registrada hoy. Puedes corregirla y volver a guardar.
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between bg-white border border-uecg-line p-3">
        <div className="flex flex-wrap gap-2 text-micro font-black uppercase tracking-widest">
          <span className="px-2.5 py-1 border border-green-200 bg-green-50 text-green-700">
            Presentes {counts.PRESENT + counts.EXCUSED}
          </span>
          <span className="px-2.5 py-1 border border-yellow-200 bg-yellow-50 text-yellow-700">
            Atrasos {counts.LATE}
          </span>
          <span className="px-2.5 py-1 border border-red-200 bg-red-50 text-red-700">
            Faltas {counts.ABSENT}
          </span>
          <span className="px-2.5 py-1 border border-uecg-line bg-gray-50 text-uecg-gray">
            Total {rows.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-uecg-gray absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar estudiante..."
              className="uecg-field w-full"
            />
          </div>
          <Button variant="secondary"
            onClick={resetAll}
          >
            <RotateCcw className="w-3.5 h-3.5" /> Todos presentes
          </Button>
        </div>
      </div>

      <div className="bg-white border border-uecg-line divide-y divide-uecg-line">
        {visible.map((r) => {
          const index = rows.indexOf(r) + 1
          const current = marks[r.enrollmentId] ?? 'PRESENT'
          const locked = !!r.activeJustification
          return (
            <div
              key={r.enrollmentId}
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 ${
                current === 'ABSENT' ? 'bg-red-50/60' : current === 'LATE' ? 'bg-yellow-50/60' : ''
              }`}
            >
              <div className="min-w-0">
                <span className="text-gray-400 font-mono text-caption mr-2">{index}.</span>
                <span className="text-xs font-bold uppercase text-uecg-text">{fullName(r.student)}</span>
                <IconButton label={`Reportar incidente: ${fullName(r.student)}`} variant="danger" size="sm"
                  onClick={() => setIncidentFor({ id: r.student.id, name: fullName(r.student) })} className="ml-2"
                >
                  <ShieldAlert className="w-3.5 h-3.5 inline" />
                </IconButton>
              </div>

              {locked ? (
                <span className="flex items-center gap-1.5 px-3 py-1.5 border border-blue-200 bg-blue-50 text-blue-700 text-micro font-black uppercase tracking-widest w-fit">
                  <FileHeart className="w-3.5 h-3.5" /> Licencia aprobada
                </span>
              ) : (
                <div className="grid grid-cols-3 gap-1.5 sm:w-72">
                  {OPTIONS.map((o) => {
                    const Icon = o.icon
                    const active = current === o.status
                    return (
                      <button
                        key={o.status}
                        type="button"
                        onClick={() => setStatus(r.enrollmentId, o.status)}
                        aria-pressed={active}
                        aria-label={`${o.label}: ${fullName(r.student)}`}
                        className={`flex items-center justify-center gap-1 px-2 py-2 border text-micro font-black uppercase tracking-wider transition-colors cursor-pointer ${
                          active ? o.on : 'bg-white text-uecg-gray border-uecg-line hover:border-gray-400'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {o.label}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <ReportIncidentDialog student={incidentFor} onClose={() => setIncidentFor(null)} />

      {/* Barra de guardado fija */}
      <div className="fixed bottom-0 left-0 right-0 z-20 bg-white/95 backdrop-blur border-t border-uecg-line px-4 py-3 flex items-center justify-between gap-3 lg:pl-[calc(16rem+1rem)]">
        <p className="text-caption font-bold text-uecg-gray">
          {counts.ABSENT + counts.LATE === 0
            ? 'Todos presentes. Si nadie faltó, solo guarda.'
            : `${counts.ABSENT} falta(s) y ${counts.LATE} atraso(s) por registrar.`}
        </p>
        <Button variant="primary" size="lg"
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
        >
          {saveMutation.isPending ? <Spinner size="md" label="" /> : <Save className="w-4 h-4" />}
          Guardar asistencia
        </Button>
      </div>
    </div>
  )
}
