import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { BookOpen, CalendarClock, Save, FileSpreadsheet, NotebookPen, ShieldCheck, Calculator } from 'lucide-react'
import { SwissKbd, Skeleton, Button, Tabs } from '@/shared/ui'
import { useHotkey, modKeyLabel } from '@/shared/hooks/use-hotkey'

import { AgendaDrawer } from '@/features/agenda'
import { ObservationsDrawer, type ObservationTarget } from '@/features/student-observations'

// Hooks SRP
import { useGradesWorkspace } from '../hooks/use-grades-workspace'

// Componentes
import { GradesHeader } from './grades-header'
import { useGradeSheetExport } from '../hooks/use-grade-sheet-export'
import { GradesFilters } from './grades-filters'
import { ClosedTrimesterWarning } from './closed-trimester-warning'
import { ActiveExtensionBanner } from './active-extension-banner'
import { GradeRow } from './grade-row'
import ChangeRequestsDrawer from './change-requests-drawer'
import { GradeExtensionsDrawer } from './grade-extensions-drawer'
import { GradeExtensionRequestDrawer } from './grade-extension-request-drawer'
import { ContinuousAssessmentTab } from './continuous-assessment-tab'
import { PreSieMatrixTab } from './pre-sie-matrix-tab'

const GradesTableSkeleton = () => (
  <div className="overflow-x-auto custom-scrollbar flex-1">
    <table className="w-full text-left border-collapse min-w-[940px]">
      <thead>
        <tr className="bg-uecg-dark text-white text-micro font-black uppercase tracking-widest leading-none">
          <th className="p-3 border-r border-white/20">Estudiante</th>
          <th className="p-3 text-center border-r border-white/20 w-16">SER</th>
          <th className="p-3 text-center border-r border-white/20 w-16">SAB</th>
          <th className="p-3 text-center border-r border-white/20 w-16">HAC</th>
          <th className="p-3 text-center border-r border-white/20 w-16">AUT</th>
          <th className="p-2 text-center border-r border-white/20 w-16">SUMA</th>
          <th className="p-2 text-center border-r border-white/20 w-20">RECUP.</th>
          <th className="p-3 text-center bg-blue-600 w-20">FINAL</th>
          <th className="p-2 border-l border-white/20 w-40">PARA APROBAR</th>
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: 6 }).map((_, i) => (
          <tr key={`grades-sk-${i}`} className="border-b border-uecg-line">
            <td className="p-3 border-r border-uecg-line">
              <Skeleton className="h-3.5 w-44" />
            </td>
            <td className="p-2 border-r border-uecg-line">
              <Skeleton className="h-8 w-12 mx-auto" />
            </td>
            <td className="p-2 border-r border-uecg-line">
              <Skeleton className="h-8 w-12 mx-auto" />
            </td>
            <td className="p-2 border-r border-uecg-line">
              <Skeleton className="h-8 w-12 mx-auto" />
            </td>
            <td className="p-2 border-r border-uecg-line">
              <Skeleton className="h-8 w-12 mx-auto" />
            </td>
            <td className="p-2 border-r border-uecg-line">
              <Skeleton className="h-4 w-8 mx-auto" />
            </td>
            <td className="p-2 border-r border-uecg-line">
              <Skeleton className="h-8 w-14 mx-auto" />
            </td>
            <td className="p-3 text-center bg-blue-50/30">
              <div className="h-5 w-10 bg-blue-200 mx-auto" />
            </td>
            <td className="p-2 border-l border-uecg-line">
              <Skeleton className="h-3.5 w-24" />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)

type GradeViewMode = 'CONSOLIDATED' | 'CONTINUOUS' | 'PRE_SIE'

export default function GradesPage() {
  const [activeView, setActiveView] = useState<GradeViewMode>('CONSOLIDATED')
  // El cajón abierto va en la dirección: un aviso abre «Solicitudes» directamente.
  const { panel } = useSearch({ strict: false }) as { panel?: string }
  const navigate = useNavigate()
  const openPanel = (next?: 'requests' | 'extensions') =>
    void navigate({ to: '.', search: next ? { panel: next } : {}, replace: !next, resetScroll: false } as never)
  const [observed, setObserved] = useState<ObservationTarget | null>(null)
  const [isAgendaOpen, setIsAgendaOpen] = useState(false)
  const [isRequestExtensionOpen, setIsRequestExtensionOpen] = useState(false)

  // Inyectamos todo el cerebro de operaciones
  const workspace = useGradesWorkspace()
  // Ctrl+S (⌘S en Mac) guarda la planilla, también con el foco en una celda.
  useHotkey(
    's',
    (e) => {
      e.preventDefault()
      void workspace.handleBulkSave()
    },
    { mod: true, allowInInputs: true, enabled: workspace.canEdit && !workspace.isSaving },
  )
  const gradeSheetExport = useGradeSheetExport()

  // Si no tiene acceso, el useEffect del hook lo redirecciona mientras muestra skeleton
  if (!workspace.hasAccess) {
    return (
      <div className="flex flex-col gap-6 w-full pb-20 relative animate-in fade-in duration-300">
        <div className="flex justify-between items-center border-b border-uecg-line pb-4">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-6 w-56" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border border-uecg-line bg-white p-4">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
        <div className="border border-uecg-line bg-white shadow-sm min-h-[400px]">
          <GradesTableSkeleton />
        </div>
      </div>
    )
  }

  // En planilla directa no existe el cuaderno pedagógico.
  const view: GradeViewMode = activeView === 'CONTINUOUS' && !workspace.isNotebookMode ? 'CONSOLIDATED' : activeView

  const showBulkSaveButton =
    view === 'CONSOLIDATED' &&
    workspace.selectedAssignment &&
    workspace.selectedTrimester &&
    (workspace.studentsGrades?.length ?? 0) > 0

  return (
    <div className="flex flex-col gap-6 w-full pb-20 relative animate-in fade-in duration-300 min-h-[calc(100vh-140px)]">
      <ObservationsDrawer target={observed} onClose={() => setObserved(null)} />
      {workspace.canManageGrades && (
        <>
          <ChangeRequestsDrawer
            isOpen={panel === 'requests'}
            onClose={() => openPanel()}
          />
          <GradeExtensionsDrawer
            isOpen={panel === 'extensions'}
            onClose={() => openPanel()}
            trimestersOptions={workspace.trimestersOptions}
          />
        </>
      )}

      {!workspace.canManageGrades && (
        <GradeExtensionRequestDrawer
          isOpen={isRequestExtensionOpen}
          onClose={() => setIsRequestExtensionOpen(false)}
          trimestersOptions={workspace.trimestersOptions}
          defaultTrimesterId={workspace.selectedTrimester}
          currentAssignment={
            workspace.selectedAssignment
              ? {
                  id: workspace.selectedAssignment,
                  label:
                    workspace.assignmentsOptions.find((a) => a.value === workspace.selectedAssignment)?.label ?? '',
                }
              : null
          }
        />
      )}

      <GradesHeader
        canManageGrades={workspace.canManageGrades}
        pendingRequestsCount={workspace.pendingRequests.length}
        onOpenRequests={() => openPanel('requests')}
        onOpenExtensions={() => openPanel('extensions')}
        onRequestExtension={() => setIsRequestExtensionOpen(true)}
        canExport
        isExporting={gradeSheetExport.isExporting}
        canExportTrimester={!!workspace.selectedClassroom && !!workspace.selectedTrimester}
        canExportAnnual={!!workspace.selectedClassroom}
        onExport={(type) =>
          gradeSheetExport.exportSheet({
            type,
            classroomId: workspace.selectedClassroom,
            trimesterId: workspace.selectedTrimester || undefined,
            label: [
              workspace.classroomsOptions.find((c) => c.value === workspace.selectedClassroom)?.label,
              type === 'TRIMESTER' && workspace.trimestersOptions.find((t) => t.value === workspace.selectedTrimester)?.label,
            ].filter(Boolean).join(' · '),
          })
        }
      />

      {/* TABS DE MÓDULOS DE CALIFICACIÓN */}
      <Tabs
        aria-label="Módulos de calificación"
        value={view}
        onValueChange={(v) => setActiveView(v as GradeViewMode)}
        items={[
          ...(workspace.isNotebookMode
            ? [{ value: 'CONTINUOUS', label: 'Cuaderno Pedagógico', icon: <NotebookPen className="w-4 h-4" /> }]
            : []),
          { value: 'CONSOLIDATED', label: 'Planilla Trimestral (Ley 070)', icon: <FileSpreadsheet className="w-4 h-4" /> },
          { value: 'PRE_SIE', label: 'Revisión antes del SIE', icon: <ShieldCheck className="w-4 h-4" /> },
        ]}
      />

      <GradesFilters
        selectedTrimester={workspace.selectedTrimester}
        setSelectedTrimester={workspace.setSelectedTrimester}
        trimestersOptions={workspace.trimestersOptions}
        selectedClassroom={workspace.selectedClassroom}
        setSelectedClassroom={(val) => {
          workspace.setSelectedClassroom(val)
          workspace.setSelectedAssignment('')
        }}
        classroomsOptions={workspace.classroomsOptions}
        selectedAssignment={workspace.selectedAssignment}
        setSelectedAssignment={workspace.setSelectedAssignment}
        assignmentsOptions={workspace.assignmentsOptions}
      />

      {workspace.selectedAssignment && (
        <div className="flex justify-end">
          <Button variant="secondary" onClick={() => setIsAgendaOpen(true)} leftIcon={<CalendarClock className="w-4 h-4" />}>
            Exámenes y tareas
          </Button>
          <AgendaDrawer
            isOpen={isAgendaOpen}
            onClose={() => setIsAgendaOpen(false)}
            assignmentId={workspace.selectedAssignment}
            label={[
              workspace.classroomsOptions.find((c) => c.value === workspace.selectedClassroom)?.label,
              workspace.assignmentsOptions.find((a) => a.value === workspace.selectedAssignment)?.label,
            ].filter(Boolean).join(' · ')}
          />
        </div>
      )}

      {/* AVISOS DE ESTADO Y PRÓRROGA */}
      {workspace.selectedTrimester && (
        <>
          {workspace.hasActiveExtension && workspace.activeExtension ? (
            <ActiveExtensionBanner extension={workspace.activeExtension} />
          ) : !workspace.isCurrentTrimesterOpen ? (
            <ClosedTrimesterWarning />
          ) : null}
        </>
      )}

      {/* VISTA 1: PLANILLA TRIMESTRAL OFICIAL */}
      {view === 'CONSOLIDATED' && (
        <div className="flex flex-col gap-4">
          {workspace.isNotebookMode && (
            <div className="flex gap-3 items-start border border-blue-200 bg-blue-50 p-3">
              <Calculator className="w-4 h-4 text-uecg-blue shrink-0 mt-0.5" />
              <p className="text-caption text-uecg-blue">
                <strong>Calculada desde el cuaderno pedagógico.</strong> Ser, Saber, Hacer y Autoevaluación se
                actualizan solos al registrar actividades; aquí solo se registra el reforzamiento y se publica.
              </p>
            </div>
          )}
          {showBulkSaveButton && (
            <div className="flex justify-end">
              <Button variant="dark" size="lg"
                onClick={workspace.handleBulkSave}
                loading={workspace.isSaving}
                loadingText="Guardando planilla…"
                saved={workspace.isSaved}
                savedText="Planilla guardada"
                leftIcon={<Save size={18} strokeWidth={2} className="text-white" />}
                disabled={!workspace.canEdit}
                disabledReason="El trimestre está cerrado y no tienes una prórroga activa"
              >
                <span>Guardar Planilla Completa</span>
                <SwissKbd tone="inverse" className="ml-1 opacity-80">{modKeyLabel()} S</SwissKbd>
              </Button>
            </div>
          )}

          <div className="bg-white border border-uecg-line shadow-sm overflow-hidden min-h-[400px] flex flex-col">
            {!workspace.selectedAssignment || !workspace.selectedTrimester ? (
              <div className="flex-1 flex flex-col items-center justify-center p-20 bg-gray-50/50">
                <BookOpen className="w-12 h-12 text-gray-300 mb-4" />
                <h3 className="text-caption font-black uppercase tracking-widest text-uecg-gray">
                  Seleccione parámetros para cargar
                </h3>
              </div>
            ) : workspace.isGradesLoading ? (
              <GradesTableSkeleton />
            ) : (
              <div className="isolate overflow-auto custom-scrollbar flex-1 max-h-[calc(100vh-320px)]">
                <table className="w-full text-left border-collapse min-w-[940px]">
                  <caption className="sr-only">
                    Planilla de notas académicas del curso seleccionado
                  </caption>
                  <thead className="sticky top-0 z-20 bg-uecg-dark dark:bg-black shadow-sm">
                    <tr className="bg-uecg-dark dark:bg-black text-white text-micro font-black uppercase tracking-widest leading-none">
                      <th className="p-3 border-r border-white/20 bg-uecg-dark dark:bg-black" scope="col">
                        Estudiante
                      </th>
                      <th className="p-3 text-center border-r border-white/20 w-16" scope="col">
                        SER
                      </th>
                      <th className="p-3 text-center border-r border-white/20 w-16" scope="col">
                        SAB
                      </th>
                      <th className="p-3 text-center border-r border-white/20 w-16" scope="col">
                        HAC
                      </th>
                      <th className="p-3 text-center border-r border-white/20 w-16" scope="col">
                        AUT
                      </th>
                      <th
                        className="p-2 text-center border-r border-white/20 text-gray-400 bg-black/20 w-16"
                        scope="col"
                      >
                        SUMA
                      </th>
                      <th
                        className="p-2 text-center border-r border-white/20 text-red-200 bg-red-900/50 w-20"
                        scope="col"
                      >
                        RECUP.
                      </th>
                      <th className="p-3 text-center bg-blue-600 w-20" scope="col">
                        FINAL
                      </th>
                      <th
                        className="p-2 border-l border-white/20 w-40"
                        scope="col"
                        title="Puntos que faltan para llegar a 51 en el trimestre y en el promedio anual"
                      >
                        PARA APROBAR
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {workspace.studentsGrades?.map((studentData) => (
                      <GradeRow
                        key={studentData.enrollmentId}
                        studentData={studentData}
                        onOpenObservations={
                          workspace.seesObservations
                            ? (fullName) => setObserved({ enrollmentId: studentData.enrollmentId, fullName })
                            : undefined
                        }
                        isTrimesterOpen={workspace.canEdit}
                        dimensionsLocked={workspace.isNotebookMode}
                        scores={
                          workspace.gradesDict[studentData.enrollmentId] || {
                            ser: '',
                            saber: '',
                            hacer: '',
                            auto: '',
                            recovery: '',
                          }
                        }
                        onScoreChange={(field, value) =>
                          workspace.handleScoreChange(studentData.enrollmentId, field, value)
                        }
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VISTA 2: CUADERNO PEDAGÓGICO (EVALUACIÓN CONTINUA) */}
      {view === 'CONTINUOUS' && (
        <>
          {!workspace.selectedAssignment || !workspace.selectedTrimester ? (
            <div className="bg-white border border-uecg-line p-16 text-center">
              <NotebookPen className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <h4 className="text-xs font-black uppercase tracking-widest text-uecg-gray">
                Seleccione Curso, Asignatura y Trimestre
              </h4>
              <p className="text-caption text-gray-400 mt-1">
                El Cuaderno Pedagógico registra actividades específicas para la materia seleccionada.
              </p>
            </div>
          ) : (
            <ContinuousAssessmentTab
              teacherAssignmentId={workspace.selectedAssignment}
              trimesterId={workspace.selectedTrimester}
              isEditable={workspace.canEdit}
            />
          )}
        </>
      )}

      {/* VISTA 3: MATRIZ ESPEJO PRE-SIE */}
      {view === 'PRE_SIE' && (
        <PreSieMatrixTab
          classroomId={workspace.selectedClassroom}
          trimesterId={workspace.selectedTrimester}
        />
      )}
    </div>
  )
}
