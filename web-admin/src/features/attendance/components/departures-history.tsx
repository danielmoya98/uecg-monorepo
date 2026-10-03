import { useEffect, useState, useCallback } from 'react'
import {
  History,
  RefreshCw,
  LogOut,
  Calendar,
  CheckCircle2,
  FileBadge,
  Sparkles,
} from 'lucide-react'
import { DeparturesService } from '../api/departures.service'
import type { StudentDepartureRecord } from '../types/departures.types'

export const DeparturesHistory = () => {
  const [history, setHistory] = useState<StudentDepartureRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [dateFilter, setDateFilter] = useState(
    new Date().toISOString().split('T')[0],
  )
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)

  const loadHistory = useCallback(async () => {
    setLoading(true)
    try {
      const res = await DeparturesService.getHistory({
        date: dateFilter,
        page,
        limit: 30,
      })
      setHistory(res.items || [])
      setTotal(res.total || 0)
    } catch (err) {
      console.error('Error al cargar historial de salidas:', err)
    } finally {
      setLoading(false)
    }
  }, [dateFilter, page])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  const getDepartureBadge = (type: string) => {
    switch (type) {
      case 'TUTOR_PICKUP':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 bg-emerald-100 text-emerald-800">
            <CheckCircle2 className="w-3 h-3" /> Tutor Legal
          </span>
        )
      case 'TEMPORARY_PASS':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 bg-amber-100 text-amber-800">
            <FileBadge className="w-3 h-3" /> Pase Tercero
          </span>
        )
      case 'AUTONOMOUS':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 bg-purple-100 text-purple-800">
            <Sparkles className="w-3 h-3" /> Autónomo
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 bg-blue-100 text-blue-800">
            <LogOut className="w-3 h-3" /> Autorizado
          </span>
        )
    }
  }

  return (
    <div className="flex flex-col gap-6 w-full animate-in fade-in duration-300">
      {/* BARRA DE FILTROS */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-5 bg-white border border-uecg-line shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-uecg-blue/10 flex items-center justify-center text-uecg-blue font-black border border-uecg-blue/20">
            <History className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider text-uecg-dark">
              Auditoría y Bitácora de Salidas
            </h2>
            <p className="text-[11px] font-bold text-uecg-gray tracking-wide">
              Registro trazable de retiros escolares, entregas a tutores y salidas de portería.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 border border-uecg-line px-3 py-1.5 bg-gray-50 text-xs">
            <Calendar className="w-4 h-4 text-uecg-gray" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value)
                setPage(1)
              }}
              className="bg-transparent font-bold text-uecg-dark focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => loadHistory()}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 bg-gray-100 hover:bg-gray-200 text-xs font-black uppercase tracking-wider transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            />{' '}
            Actualizar
          </button>
        </div>
      </div>

      {/* TABLA DE SALIDAS */}
      <div className="bg-white border border-uecg-line shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 border-b border-uecg-line text-[10px] font-black uppercase tracking-wider text-uecg-gray">
              <tr>
                <th className="py-3 px-4">Hora</th>
                <th className="py-3 px-4">Estudiante</th>
                <th className="py-3 px-4">Curso / Nivel</th>
                <th className="py-3 px-4">Modalidad</th>
                <th className="py-3 px-4">Entregado a / CI</th>
                <th className="py-3 px-4">Registrado Por</th>
                <th className="py-3 px-4">Notas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-uecg-line font-medium text-uecg-dark">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-uecg-gray">
                    <div className="w-6 h-6 border-2 border-uecg-blue border-t-transparent animate-spin mx-auto mb-2" />
                    Cargando bitácora de salidas...
                  </td>
                </tr>
              ) : history.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 text-center text-xs font-bold text-uecg-gray"
                  >
                    No se han registrado salidas en la fecha seleccionada.
                  </td>
                </tr>
              ) : (
                history.map((record) => {
                  const classroom = record.student?.enrollments?.[0]?.classroom
                  const time = new Date(record.departureTime).toLocaleTimeString(
                    'es-BO',
                    { hour: '2-digit', minute: '2-digit', second: '2-digit' },
                  )

                  return (
                    <tr
                      key={record.id}
                      className="hover:bg-gray-50/80 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-bold text-uecg-dark whitespace-nowrap">
                        {time}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-black text-uecg-dark">
                          {record.student?.fullName}
                        </div>
                        <div className="text-[10px] text-uecg-gray font-mono">
                          RUDE: {record.student?.rude}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {classroom ? (
                          <span className="text-[11px] font-bold text-uecg-blue">
                            {classroom.grade} &quot;{classroom.section}&quot; ({classroom.level})
                          </span>
                        ) : (
                          <span className="text-gray-400">Sin curso activo</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {getDepartureBadge(record.departureType)}
                      </td>
                      <td className="py-3 px-4">
                        {record.departureType === 'TUTOR_PICKUP' &&
                        record.guardian ? (
                          <div>
                            <div className="font-bold">
                              {record.guardian.fullName} (
                              {record.guardian.relationship})
                            </div>
                            {record.guardian.phone && (
                              <div className="text-[10px] text-uecg-gray font-mono">
                                Tel: {record.guardian.phone}
                              </div>
                            )}
                          </div>
                        ) : record.departureType === 'TEMPORARY_PASS' &&
                          record.temporaryPass ? (
                          <div>
                            <div className="font-bold text-amber-900">
                              {record.temporaryPass.guestNames}{' '}
                              {record.temporaryPass.guestLastNamePaterno} (
                              {record.temporaryPass.relationship})
                            </div>
                            <div className="text-[10px] font-mono text-rose-700 font-bold">
                              CI: {record.temporaryPass.guestCi}
                            </div>
                          </div>
                        ) : record.departureType === 'AUTONOMOUS' ? (
                          <span className="text-[11px] italic text-purple-900 font-bold">
                            Retiro autónomo (Sin acompañante)
                          </span>
                        ) : (
                          <span className="text-gray-500">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-[11px] text-uecg-gray">
                        {record.registeredBy?.fullName || 'Portería'}
                      </td>
                      <td className="py-3 px-4 text-[11px] text-gray-600 max-w-xs truncate">
                        {record.notes || '—'}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINACIÓN */}
        <div className="p-4 border-t border-uecg-line flex items-center justify-between text-xs text-uecg-gray">
          <span>Total de salidas: <strong>{total}</strong></span>
          {total > 30 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-2.5 py-1 border border-uecg-line bg-gray-50 disabled:opacity-40"
              >
                Anterior
              </button>
              <span>Página {page}</span>
              <button
                type="button"
                disabled={page * 30 >= total}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 border border-uecg-line bg-gray-50 disabled:opacity-40"
              >
                Siguiente
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
