import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ClipboardCheck, ClipboardList, QrCode, Clock, FileDown } from 'lucide-react'
import { PageHeader } from '@/shared/ui/page-header'
import { useAttendanceData } from '../hooks/use-attendance-data'
import type { DailyBlock } from '../types/attendance.types'
import { BlockSelector } from './block-selector'
import { TeacherRollCall } from './teacher-roll-call'
import { QRScanner } from './qr-scanner'
import { AttendanceExportDialog } from './attendance-export-dialog'
import { Button } from '@/shared/ui'
import { useResetOnChange } from '@/shared/hooks/use-reset-on-change'

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}

/**
 * Vista simplificada para el docente: elige su clase y marca asistencia a sus
 * estudiantes, de forma manual o escaneando su credencial QR (si la institución
 * lo tiene habilitado). Sin monitor general, portería ni bitácoras.
 */
export function TeacherAttendanceView() {
  const { settings, dailyBlocks, isLoadingBlocks } = useAttendanceData()
  const [selectedBlock, setSelectedBlock] = useState<DailyBlock | null>(null)
  const [mode, setMode] = useState<'manual' | 'qr'>('manual')
  const [autoPicked, setAutoPicked] = useState(false)
  const queryClient = useQueryClient()
  const [exportOpen, setExportOpen] = useState(false)

  const qrEnabled = !!settings?.enableQrAttendance

  // Clase que se está dictando ahora mismo (si la hay)
  const currentBlock = useMemo(() => {
    const now = new Date()
    const minutes = now.getHours() * 60 + now.getMinutes()
    return (
      dailyBlocks.find(
        (b) => minutes >= toMinutes(b.startTime) && minutes <= toMinutes(b.endTime),
      ) ?? null
    )
  }, [dailyBlocks])

  // Preselecciona la clase en curso, o la única del día, para ahorrar un paso
  useResetOnChange([currentBlock?.id, dailyBlocks.map((b) => b.id), isLoadingBlocks], () => {
    if (autoPicked || isLoadingBlocks || dailyBlocks.length === 0) return
    const auto = currentBlock ?? (dailyBlocks.length === 1 ? dailyBlocks[0] : null)
    if (auto) {
      setSelectedBlock(auto)
      setAutoPicked(true)
    }
  }, { immediate: true })

  // Si el QR no está habilitado, siempre manual
  const activeMode = qrEnabled ? mode : 'manual'

  return (
    <div className="flex flex-col gap-6 w-full pb-16 animate-in fade-in duration-300">
      <PageHeader
        breadcrumbs={[
          { label: 'GESTIÓN DE AULA' },
          { label: 'TOMAR ASISTENCIA', icon: ClipboardCheck },
        ]}
        title="Tomar Asistencia"
        description="Elige tu clase y marca a tus estudiantes."
      >
        <Button variant="secondary"
          onClick={() => setExportOpen(true)}
        >
          <FileDown className="w-4 h-4" /> Exportar PDF
        </Button>
      </PageHeader>
      <AttendanceExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        defaultClassroomId={selectedBlock?.classroomId}
      />

      <BlockSelector
        dailyBlocks={dailyBlocks}
        isLoadingBlocks={isLoadingBlocks}
        selectedBlock={selectedBlock}
        setSelectedBlock={setSelectedBlock}
        isPowerUser={false}
        currentBlockId={currentBlock?.id}
      />

      {!selectedBlock ? (
        dailyBlocks.length > 0 && (
          <div className="text-center p-12 border-2 border-dashed border-uecg-line bg-white flex flex-col items-center justify-center select-none">
            <Clock className="w-12 h-12 text-uecg-gray opacity-30 mb-3" />
            <p className="text-micro font-black uppercase tracking-widest text-uecg-gray max-w-xs">
              Toca una de tus clases para empezar a marcar asistencia.
            </p>
          </div>
        )
      ) : (
        <div className="flex flex-col gap-4">
          {qrEnabled && (
            <div className="grid grid-cols-2 gap-2 sm:max-w-md">
              {[
                { id: 'manual' as const, label: 'Pasar lista', icon: ClipboardList },
                { id: 'qr' as const, label: 'Escanear QR', icon: QrCode },
              ].map((opt) => {
                const Icon = opt.icon
                const active = activeMode === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMode(opt.id)}
                    aria-pressed={active}
                    className={`flex items-center justify-center gap-2 px-4 py-3 border font-black uppercase tracking-widest text-caption transition-colors cursor-pointer ${
                      active
                        ? 'bg-uecg-blue text-white border-uecg-blue'
                        : 'bg-white text-uecg-dark border-uecg-line hover:border-uecg-blue'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {opt.label}
                  </button>
                )
              })}
            </div>
          )}

          {activeMode === 'manual' ? (
            <TeacherRollCall key={selectedBlock.id} block={selectedBlock} />
          ) : (
            <div className="animate-in fade-in duration-300">
              <QRScanner
                classPeriodIds={selectedBlock.classPeriodIds}
                classroomId={selectedBlock.classroomId}
                teacherAssignmentId={selectedBlock.teacherAssignmentId}
                onResult={() => queryClient.invalidateQueries({ queryKey: ['rollCall'] })}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
