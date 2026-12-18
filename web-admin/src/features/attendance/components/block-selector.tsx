import { CalendarDays } from 'lucide-react'

import { m } from 'framer-motion'
import type { DailyBlock } from '../types/attendance.types'
import { Skeleton } from '@/shared/ui'
import { Tooltip } from '@/shared/ui/tooltip'

interface BlockSelectorProps {
  dailyBlocks: DailyBlock[]
  isLoadingBlocks: boolean
  selectedBlock: DailyBlock | null
  setSelectedBlock: (block: DailyBlock) => void
  isPowerUser: boolean
  currentBlockId?: string
}

export const BlockSelector = ({
  dailyBlocks,
  isLoadingBlocks,
  selectedBlock,
  setSelectedBlock,
  isPowerUser,
  currentBlockId,
}: BlockSelectorProps) => {
  const todayStr = new Date().toLocaleDateString('es-BO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })

  return (
    <div className="bg-white border border-uecg-line p-5 shadow-sm relative">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <label className="text-micro font-black uppercase tracking-widest text-uecg-gray flex items-center gap-2">
          <span className="w-4 h-4 bg-uecg-blue text-white flex items-center justify-center tabular-nums text-micro">
            1
          </span>
          Seleccione un Bloque de Clases
        </label>
        <div className="border border-uecg-line bg-gray-50 px-3 py-1 flex items-center gap-2 text-micro font-bold text-uecg-gray uppercase tracking-widest">
          <CalendarDays className="w-3 h-3 text-uecg-blue" />
          HOY ({todayStr})
        </div>
      </div>

      {isLoadingBlocks ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={`block-sk-${i}`} className="p-4 border border-uecg-line bg-gray-50 flex flex-col gap-2">
              <div className="flex justify-between items-center">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-16" />
              </div>
              <Skeleton className="h-5 w-40 mt-1" />
              <Skeleton className="h-3 w-28 mt-1" />
            </div>
          ))}
        </div>
      ) : dailyBlocks.length === 0 ? (

        <div className="p-8 border border-dashed border-uecg-line text-center bg-gray-50 select-none">
          <p className="text-xs font-bold text-uecg-gray uppercase tracking-widest">
            No tiene clases asignadas para el día de hoy.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {dailyBlocks.map((block) => {
            const isSelected = selectedBlock?.id === block.id
            const covered = !isPowerUser && !!block.coveredBy

            return (
              <Tooltip
                key={block.id}
                content={covered ? `Hoy dicta esta clase ${block.coveredBy} por suplencia: la asistencia la registra el suplente.` : undefined}
                wrap={covered}
              >
              <m.button
                type="button"
                disabled={covered}
                onClick={() => setSelectedBlock(block)}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                className={`p-4 border text-left transition-all relative overflow-hidden outline-none cursor-pointer group disabled:cursor-not-allowed disabled:opacity-60 ${
                  isSelected
                    ? 'border-uecg-blue bg-uecg-blue text-white shadow-md'
                    : 'border-uecg-line bg-white hover:border-uecg-blue hover:shadow-sm'
                }`}
                aria-pressed={isSelected}
              >
                {isSelected && (
                  <m.div
                    layoutId="activeBlockBorder"
                    className="absolute right-0 top-0 bottom-0 w-1 bg-yellow-400"
                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                  />
                )}
                <div className="flex items-center justify-between mb-2 select-none flex-wrap gap-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-micro font-black uppercase tracking-widest px-2 py-0.5 border ${
                        isSelected
                          ? 'bg-white/20 border-white/30 text-white'
                          : 'bg-gray-100 border-gray-200 text-uecg-gray'
                      }`}
                    >
                      {block.startTime} - {block.endTime}
                    </span>
                    {block.id === currentBlockId && (
                      <span
                        className={`text-micro font-black uppercase tracking-wider px-1.5 py-0.5 border ${
                          isSelected
                            ? 'bg-emerald-500 text-white border-emerald-300'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        ● En curso
                      </span>
                    )}
                    {block.isWinterSchedule && (
                      <Tooltip content={`${block.season?.name ?? 'Horario de invierno'} (horario regular: ${block.originalStartTime} - ${block.originalEndTime})`}>
                        <span
                          className={`text-micro font-black uppercase tracking-wider px-1.5 py-0.5 border ${
                            isSelected
                              ? 'bg-blue-800 text-white border-blue-400'
                              : 'bg-sky-50 text-sky-700 border-sky-200'
                          }`} tabIndex={0}
                        >
                          ❄️ Invierno
                        </span>
                      </Tooltip>
                    )}
                    {block.isSubstitution && (
                      <Tooltip content={"Clase asignada como docente suplente activo"}>
                        <span
                          className={`text-micro font-black uppercase tracking-wider px-1.5 py-0.5 border ${
                            isSelected
                              ? 'bg-amber-600 text-white border-amber-400'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`} tabIndex={0}
                        >
                          🔁 Suplencia
                        </span>
                      </Tooltip>
                    )}
                    {covered && (
                      <span className="text-micro font-black uppercase tracking-wider px-1.5 py-0.5 border bg-amber-50 text-amber-800 border-amber-200">
                        🔁 La dicta {block.coveredBy}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-micro font-bold uppercase tracking-widest ${
                      isSelected ? 'text-blue-200' : 'text-uecg-gray'
                    }`}
                  >
                    {block.classPeriodIds.length} Periodo(s)
                  </span>
                </div>
                <h3
                  className={`text-sm font-black uppercase tracking-tighter truncate leading-tight ${
                    isSelected ? 'text-white' : 'text-uecg-dark'
                  }`}
                >
                  {block.subjectName}
                </h3>

                {isPowerUser && block.teacherName && (
                  <p
                    className={`text-micro font-black uppercase truncate mt-0.5 ${
                      isSelected ? 'text-blue-200' : 'text-uecg-blue'
                    }`}
                  >
                    Prof. {block.teacherName}
                  </p>
                )}

                <p
                  className={`text-micro font-bold uppercase tracking-widest mt-1.5 ${
                    isSelected ? 'text-blue-100' : 'text-uecg-gray'
                  }`}
                >
                  {block.classroom.grade} "{block.classroom.section}" - {block.classroom.level}
                </p>
              </m.button>
              </Tooltip>
            )
          })}
        </div>
      )}
    </div>
  )
}
