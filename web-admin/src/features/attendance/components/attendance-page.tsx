import { Clock } from 'lucide-react'
import { m, AnimatePresence } from 'framer-motion'
import { useAttendanceWorkspace } from '../hooks/use-attendance-workspace'
import { useAttendanceData } from '../hooks/use-attendance-data'
import { AttendanceHeader } from './attendance-header'
import { BlockSelector } from './block-selector'
import { AttendanceMonitor } from './attendance-monitor'
import { QRScannerView } from './qr-scanner-view'
import { JustificationsPanel } from './justifications-panel'
import { GatekeeperTerminal } from './gatekeeper-terminal'
import { HallwayInspector } from './hallway-inspector'
import { DeparturesHistory } from './departures-history'
import { TeacherAttendanceView } from './teacher-attendance-view'
import { TodayOverview } from './today-overview'

export default function AttendancePage() {
  const {
    activeTab,
    setActiveTab,
    selectedBlock,
    setSelectedBlock,
    canJustify,
    isPowerUser,
  } = useAttendanceWorkspace()

  const { settings, loadingSettings, dailyBlocks, isLoadingBlocks } =
    useAttendanceData()

  const isClassBlockTab = activeTab === 'monitor' || activeTab === 'scanner'

  // Desde "Hoy": abre el monitor del curso, en el bloque en curso (o el último ya iniciado).
  const openClassroomMonitor = (classroomId: string) => {
    const blocks = (dailyBlocks ?? [])
      .filter((b) => b.classroomId === classroomId)
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
    const now = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    const started = blocks.filter((b) => b.startTime <= now)
    const target = started.length ? started[started.length - 1] : blocks[0]
    setSelectedBlock(target ?? null)
    setActiveTab('monitor')
  }

  // El docente solo toma asistencia a sus estudiantes (manual o QR)
  if (!isPowerUser) return <TeacherAttendanceView />

  return (
    <div className="flex flex-col gap-6 w-full pb-16 animate-in fade-in duration-300">
      <AttendanceHeader
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        canJustify={canJustify}
      />

      {/* SELECCIÓN DE BLOQUE (Solo para Monitor y Scanner de Aula) */}
      <AnimatePresence mode="wait">
        {isClassBlockTab && (
          <m.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            <BlockSelector
              dailyBlocks={dailyBlocks}
              isLoadingBlocks={isLoadingBlocks}
              selectedBlock={selectedBlock}
              setSelectedBlock={setSelectedBlock}
              isPowerUser={isPowerUser}
            />
          </m.div>
        )}
      </AnimatePresence>

      {/* RENDERIZADO DEL CONTENIDO BASADO EN TABS Y BLOQUES */}
      <div className="mt-2 relative z-10">
        {isClassBlockTab && !selectedBlock ? (
          <div className="text-center p-16 border-2 border-dashed border-uecg-line bg-white shadow-sm flex flex-col items-center justify-center min-h-[350px] select-none animate-in fade-in duration-350">
            <Clock className="w-16 h-16 text-uecg-gray opacity-30 mb-4" />
            <h3 className="text-lg font-black uppercase tracking-widest text-uecg-dark">
              Pizarra de Control de Aula
            </h3>
            <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray mt-2 max-w-xs">
              Seleccione un bloque de clases en el panel superior para comenzar el pase de lista.
            </p>
          </div>
        ) : (
          <div className="relative">
            {activeTab === 'monitor' && selectedBlock && (
              <AttendanceMonitor
                classroomId={selectedBlock.classroomId}
                classPeriodId={selectedBlock.classPeriodIds[0]}
                allClassPeriodIds={selectedBlock.classPeriodIds}
                teacherAssignmentId={selectedBlock.teacherAssignmentId}
                courseTitle={`${selectedBlock.subjectName} (${selectedBlock.classroom.grade} "${selectedBlock.classroom.section}")`}
              />
            )}

            {activeTab === 'scanner' && selectedBlock && (
              <QRScannerView
                loadingSettings={loadingSettings}
                settings={settings}
                selectedBlock={selectedBlock}
              />
            )}
          </div>
        )}

        {/* RESUMEN DEL DÍA (DIRECCIÓN) */}
        {activeTab === 'today' && (
          <m.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            <TodayOverview onOpenClassroom={openClassroomMonitor} />
          </m.div>
        )}

        {/* TERMINAL DE RETIRO SEGURO Y PORTERÍA */}
        {activeTab === 'departures' && (
          <m.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            <GatekeeperTerminal />
          </m.div>
        )}

        {/* INSPECTOR DE PASILLOS */}
        {activeTab === 'hallway' && (
          <m.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            <HallwayInspector />
          </m.div>
        )}

        {/* BITÁCORA Y AUDITORÍA DE SALIDAS */}
        {activeTab === 'departures-history' && (
          <m.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            <DeparturesHistory />
          </m.div>
        )}

        {/* JUSTIFICACIONES / LICENCIAS */}
        <AnimatePresence>
          {activeTab === 'justifications' && canJustify && (
            <m.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.25 }}
            >
              <JustificationsPanel />
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
