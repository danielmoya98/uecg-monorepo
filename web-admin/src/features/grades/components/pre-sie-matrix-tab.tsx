import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Download,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  FileSpreadsheet,
  Loader2,
  Eye,
} from 'lucide-react'
import { toast } from 'sonner'
import { GradesService } from '../api/grades.service'
import { DrawerShell } from '@/shared/ui/drawer-shell'
import type { PreSieMatrixResponse } from '../types/grades.types'

interface PreSieMatrixTabProps {
  classroomId: string
  trimesterId: string
}

export const PreSieMatrixTab = ({ classroomId, trimesterId }: PreSieMatrixTabProps) => {
  const [isIssuesDrawerOpen, setIsIssuesDrawerOpen] = useState(false)
  const [filterSeverity, setFilterSeverity] = useState<'ALL' | 'CRITICO' | 'ADVERTENCIA'>('ALL')

  // 1. Query Pre-SIE Matrix
  const { data: matrix, isLoading } = useQuery<PreSieMatrixResponse>({
    queryKey: ['pre-sie-matrix', classroomId, trimesterId],
    queryFn: () => GradesService.getPreSieMatrix(classroomId, trimesterId),
    enabled: !!classroomId && !!trimesterId,
  })

  if (!classroomId || !trimesterId) {
    return (
      <div className="p-16 text-center bg-white border border-dashed border-gray-300">
        <FileSpreadsheet className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <h4 className="text-xs font-black uppercase tracking-widest text-uecg-gray">
          Seleccione Curso y Trimestre en los filtros superiores
        </h4>
        <p className="text-[11px] text-gray-400 mt-1">
          La matriz ministerial Pre-SIE requiere seleccionar el aula y el trimestre a auditar.
        </p>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-20 bg-white border border-uecg-line">
        <Loader2 className="w-8 h-8 animate-spin text-uecg-dark mb-2" />
        <span className="text-xs font-bold uppercase tracking-widest text-gray-500">
          Generando y Auditando Matriz Espejo Pre-SIE...
        </span>
      </div>
    )
  }

  if (!matrix) {
    return null
  }

  const { consistencySummary, subjects, students } = matrix
  const issues = consistencySummary.issues || []

  const filteredIssues = issues.filter((iss) => {
    if (filterSeverity === 'ALL') return true
    return iss.severity === filterSeverity
  })

  // Export to CSV
  const handleExportCSV = () => {
    try {
      // Header row
      const headers = ['NRO', 'RUDE', 'ESTUDIANTE', 'ESTADO_MATRICULA']
      subjects.forEach((s) => {
        headers.push(
          `${s.name}_SER`,
          `${s.name}_SABER`,
          `${s.name}_HACER`,
          `${s.name}_AUTO`,
          `${s.name}_TOTAL`,
          `${s.name}_REC`,
          `${s.name}_FINAL`,
        )
      })
      headers.push('ESTADO_CONSISTENCIA')

      const rows: string[][] = []

      students.forEach((st, idx) => {
        const row = [
          (idx + 1).toString(),
          st.rudeCode || '',
          `"${st.fullName}"`,
          st.studentStatus,
        ]

        subjects.forEach((sub) => {
          const sc = st.subjects[sub.assignmentId]
          if (sc) {
            row.push(
              sc.scoreSer !== null ? sc.scoreSer.toString() : '',
              sc.scoreSaber !== null ? sc.scoreSaber.toString() : '',
              sc.scoreHacer !== null ? sc.scoreHacer.toString() : '',
              sc.scoreAuto !== null ? sc.scoreAuto.toString() : '',
              sc.totalScore !== null ? sc.totalScore.toString() : '',
              sc.recoveryScore !== null ? sc.recoveryScore.toString() : '',
              sc.finalScore !== null ? sc.finalScore.toString() : '',
            )
          } else {
            row.push('', '', '', '', '', '', '')
          }
        })

        row.push(st.overallStatus)
        rows.push(row)
      })

      const csvContent =
        'data:text/csv;charset=utf-8,\uFEFF' +
        [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n')

      const encodedUri = encodeURI(csvContent)
      const link = document.createElement('a')
      link.setAttribute('href', encodedUri)
      link.setAttribute(
        'download',
        `Pre_SIE_${matrix.classroomName}_${matrix.trimesterName}.csv`.replace(/\s+/g, '_'),
      )
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      toast.success('Matriz Pre-SIE exportada a CSV exitosamente')
    } catch (e) {
      toast.error('Error al exportar archivo CSV')
    }
  }

  const compliancePercent =
    consistencySummary.totalGradesExpected > 0
      ? Math.round(
          (consistencySummary.compliantGrades / consistencySummary.totalGradesExpected) * 100,
        )
      : 0

  return (
    <div className="flex flex-col gap-6">
      {/* Issues Audit Drawer */}
      <DrawerShell
        isOpen={isIssuesDrawerOpen}
        onClose={() => setIsIssuesDrawerOpen(false)}
        title="Auditoría Ministerial Pre-SIE"
        kicker="AUDITORÍA MINISTERIAL"
      >
        <div className="flex flex-col gap-4">
          <div className="flex gap-2 border-b border-uecg-line pb-2">
            <button
              type="button"
              onClick={() => setFilterSeverity('ALL')}
              className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider ${
                filterSeverity === 'ALL'
                  ? 'bg-uecg-dark text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Todos ({issues.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterSeverity('CRITICO')}
              className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider flex items-center gap-1 ${
                filterSeverity === 'CRITICO'
                  ? 'bg-red-600 text-white'
                  : 'bg-red-50 text-red-700 hover:bg-red-100'
              }`}
            >
              <XCircle className="w-3.5 h-3.5" />
              Críticos ({consistencySummary.criticalCount})
            </button>
            <button
              type="button"
              onClick={() => setFilterSeverity('ADVERTENCIA')}
              className={`px-3 py-1.5 text-xs font-black uppercase tracking-wider flex items-center gap-1 ${
                filterSeverity === 'ADVERTENCIA'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Advertencias ({consistencySummary.warningCount})
            </button>
          </div>

          {filteredIssues.length === 0 ? (
            <div className="p-8 text-center bg-emerald-50 border border-emerald-200">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
              <p className="text-xs font-black uppercase tracking-wider text-emerald-800">
                No se registran inconsistencias en este criterio
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2 max-h-[calc(100vh-260px)] overflow-y-auto custom-scrollbar">
              {filteredIssues.map((iss, i) => (
                <div
                  key={`issue-${i}`}
                  className={`p-3 border flex flex-col gap-1 ${
                    iss.severity === 'CRITICO'
                      ? 'bg-red-50/80 border-red-200 text-red-950'
                      : 'bg-amber-50/80 border-amber-200 text-amber-950'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[9px] font-black uppercase px-2 py-0.5 border ${
                        iss.severity === 'CRITICO'
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-amber-500 text-white border-amber-500'
                      }`}
                    >
                      {iss.severity}
                    </span>
                    <span className="text-[10px] font-bold text-gray-500">
                      Materia: <strong>{iss.subjectName}</strong>
                    </span>
                  </div>
                  <h5 className="text-xs font-black uppercase tracking-tight mt-1">
                    {iss.studentName} {iss.studentRude && `(RUDE: ${iss.studentRude})`}
                  </h5>
                  <p className="text-xs font-medium mt-0.5 text-gray-800">{iss.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </DrawerShell>

      {/* SEMÁFORO DE CONSISTENCIA MINISTERIAL */}
      <div className="bg-white border border-uecg-line p-5 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-sm">
        <div className="flex items-center gap-4">
          <div
            className={`w-14 h-14 flex items-center justify-center font-black text-xl border ${
              consistencySummary.overallStatus === 'CONFORME'
                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                : consistencySummary.overallStatus === 'ADVERTENCIA'
                ? 'bg-amber-100 text-amber-800 border-amber-300'
                : 'bg-red-100 text-red-800 border-red-300'
            }`}
          >
            {consistencySummary.overallStatus === 'CONFORME' ? (
              <CheckCircle2 className="w-8 h-8 text-emerald-600" />
            ) : consistencySummary.overallStatus === 'ADVERTENCIA' ? (
              <AlertTriangle className="w-8 h-8 text-amber-600" />
            ) : (
              <XCircle className="w-8 h-8 text-red-600" />
            )}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-widest text-uecg-dark">
                Semáforo de Consistencia Pre-SIE
              </span>
              <span
                className={`text-[10px] font-black uppercase px-2 py-0.5 border ${
                  consistencySummary.overallStatus === 'CONFORME'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : consistencySummary.overallStatus === 'ADVERTENCIA'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-red-600 text-white border-red-600'
                }`}
              >
                {consistencySummary.overallStatus}
              </span>
            </div>

            <p className="text-xs text-gray-500 mt-1">
              {consistencySummary.overallStatus === 'CONFORME'
                ? 'Todas las calificaciones del curso cumplen la normativa Ley 070. Listo para exportar al sistema SIE.'
                : consistencySummary.overallStatus === 'ADVERTENCIA'
                ? 'Existen advertencias no bloqueantes (reforzamientos o autoevaluaciones pendientes). Se recomienda revisar.'
                : 'Existen inconsistencias críticas bloqueantes (notas faltantes, fuera de rango o errores de sumatoria).'}
            </p>
          </div>
        </div>

        {/* Metric Counters & Actions */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3 bg-gray-50 border border-uecg-line px-4 py-2">
            <div className="text-center">
              <span className="text-[9px] font-black uppercase text-emerald-700 block">Conforme</span>
              <span className="text-sm font-black text-emerald-800">
                {consistencySummary.compliantGrades} / {consistencySummary.totalGradesExpected} ({compliancePercent}%)
              </span>
            </div>
            <div className="w-px h-8 bg-gray-200" />
            <div className="text-center">
              <span className="text-[9px] font-black uppercase text-amber-700 block">Advertencias</span>
              <span className="text-sm font-black text-amber-800">{consistencySummary.warningCount}</span>
            </div>
            <div className="w-px h-8 bg-gray-200" />
            <div className="text-center">
              <span className="text-[9px] font-black uppercase text-red-700 block">Críticos</span>
              <span className="text-sm font-black text-red-800">{consistencySummary.criticalCount}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {issues.length > 0 && (
              <button
                type="button"
                onClick={() => setIsIssuesDrawerOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 border border-uecg-line bg-white hover:bg-gray-100 text-uecg-dark text-xs font-black uppercase tracking-wider transition-all"
              >
                <Eye className="w-4 h-4 text-uecg-blue" />
                Auditoría ({issues.length})
              </button>
            )}

            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-2 px-4 py-2 bg-uecg-dark text-white text-xs font-black uppercase tracking-wider hover:bg-uecg-blue transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,0.2)]"
            >
              <Download className="w-4 h-4" />
              Exportar Pre-SIE (CSV)
            </button>
          </div>
        </div>
      </div>

      {/* MATRIZ TABLA ESPEJO MINISTERIAL */}
      <div className="bg-white border border-uecg-line shadow-sm overflow-hidden flex flex-col">
        <div className="p-3 bg-gray-50 border-b border-uecg-line flex items-center justify-between">
          <span className="text-[11px] font-black uppercase tracking-widest text-uecg-dark">
            Sábana Ministerial Espejo: {matrix.classroomName} • {matrix.trimesterName}
          </span>
          <span className="text-[10px] text-gray-500 font-bold">
            Total Alumnos: {students.length} • Total Materias: {subjects.length}
          </span>
        </div>

        <div className="overflow-x-auto max-h-[calc(100vh-340px)] custom-scrollbar">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-uecg-dark text-white text-[10px] font-black uppercase tracking-widest z-20">
              <tr>
                <th className="p-2.5 border-r border-white/20 w-10 text-center sticky left-0 bg-uecg-dark z-30">
                  N°
                </th>
                <th className="p-2.5 border-r border-white/20 w-28 sticky left-10 bg-uecg-dark z-30">
                  RUDE
                </th>
                <th className="p-2.5 border-r border-white/20 min-w-[200px] sticky left-38 bg-uecg-dark z-30">
                  Estudiante
                </th>

                {/* Subject Group Headers */}
                {subjects.map((sub) => (
                  <th
                    key={sub.id}
                    colSpan={7}
                    className="p-2 text-center border-r border-white/20 bg-blue-950"
                  >
                    <div className="font-black truncate max-w-[200px] mx-auto">{sub.name}</div>
                    <div className="text-[8px] text-gray-300 font-normal">
                      Prof. {sub.teacherName.split(' ')[0]}
                    </div>
                  </th>
                ))}
                <th className="p-2.5 text-center w-20 bg-uecg-dark">Estado</th>
              </tr>

              <tr className="bg-black/30 text-[9px] text-gray-300">
                <th className="p-1 border-r border-white/10 sticky left-0 bg-uecg-dark z-30" />
                <th className="p-1 border-r border-white/10 sticky left-10 bg-uecg-dark z-30" />
                <th className="p-1 border-r border-white/10 sticky left-38 bg-uecg-dark z-30" />

                {subjects.map((sub) => (
                  <tr key={`cols-${sub.id}`} className="contents">
                    <th className="p-1 text-center border-r border-white/10 w-9">SER</th>
                    <th className="p-1 text-center border-r border-white/10 w-9">SAB</th>
                    <th className="p-1 text-center border-r border-white/10 w-9">HAC</th>
                    <th className="p-1 text-center border-r border-white/10 w-9">AUT</th>
                    <th className="p-1 text-center border-r border-white/10 w-9 text-gray-400">TOT</th>
                    <th className="p-1 text-center border-r border-white/10 w-9 text-red-300">REC</th>
                    <th className="p-1 text-center border-r border-white/20 w-10 text-white font-black bg-blue-900/60">
                      FIN
                    </th>
                  </tr>
                ))}
                <th className="p-1 text-center bg-uecg-dark" />
              </tr>
            </thead>

            <tbody>
              {students.map((st, idx) => (
                <tr
                  key={st.enrollmentId}
                  className={`border-b border-uecg-line font-black tabular-nums transition-colors hover:bg-blue-50/20 ${
                    idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/40'
                  }`}
                >
                  <td className="p-2 text-center border-r border-uecg-line text-gray-400 sticky left-0 bg-inherit z-10 text-[11px]">
                    {idx + 1}
                  </td>
                  <td className="p-2 border-r border-uecg-line text-gray-600 font-mono text-[10px] sticky left-10 bg-inherit z-10 truncate max-w-[110px]">
                    {st.rudeCode || '-'}
                  </td>
                  <td className="p-2 border-r border-uecg-line text-uecg-dark uppercase text-[11px] sticky left-38 bg-inherit z-10 truncate max-w-[200px]">
                    {st.fullName}
                  </td>

                  {subjects.map((sub) => {
                    const sc = st.subjects[sub.assignmentId]
                    if (!sc) {
                      return (
                        <td
                          key={sub.assignmentId}
                          colSpan={7}
                          className="p-1 text-center border-r border-uecg-line text-red-500 bg-red-50/30 text-[10px]"
                        >
                          Sin registro
                        </td>
                      )
                    }

                    const isFailing = sc.finalScore !== null && sc.finalScore < 51

                    return (
                      <tr key={`scores-${sub.assignmentId}`} className="contents">
                        <td className="p-1 text-center border-r border-uecg-line text-gray-700 text-[11px]">
                          {sc.scoreSer ?? '-'}
                        </td>
                        <td className="p-1 text-center border-r border-uecg-line text-gray-700 text-[11px]">
                          {sc.scoreSaber ?? '-'}
                        </td>
                        <td className="p-1 text-center border-r border-uecg-line text-gray-700 text-[11px]">
                          {sc.scoreHacer ?? '-'}
                        </td>
                        <td className="p-1 text-center border-r border-uecg-line text-gray-700 text-[11px]">
                          {sc.scoreAuto ?? '-'}
                        </td>
                        <td className="p-1 text-center border-r border-uecg-line text-gray-400 text-[11px] bg-gray-50">
                          {sc.totalScore ?? '-'}
                        </td>
                        <td className="p-1 text-center border-r border-uecg-line text-red-700 text-[11px] bg-red-50/30">
                          {sc.recoveryScore ?? '-'}
                        </td>
                        <td
                          className={`p-1 text-center border-r border-uecg-line font-black text-[11px] ${
                            isFailing ? 'bg-red-100 text-red-700' : 'bg-uecg-dark text-white'
                          }`}
                        >
                          {sc.finalScore ?? '-'}
                        </td>
                      </tr>
                    )
                  })}

                  <td className="p-2 text-center">
                    {st.overallStatus === 'CONFORME' ? (
                      <span className="text-emerald-600" title="Conforme Ley 070">
                        🟢
                      </span>
                    ) : st.overallStatus === 'ADVERTENCIA' ? (
                      <span className="text-amber-500" title="Advertencia">
                        🟡
                      </span>
                    ) : (
                      <span className="text-red-600" title="Crítico / Inconsistente">
                        🔴
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
