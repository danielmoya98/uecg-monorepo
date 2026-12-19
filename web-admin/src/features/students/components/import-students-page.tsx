import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, HelpCircle } from 'lucide-react'
import { Button, PageHeader, PageHeaderButton, Stepper } from '@/shared/ui'
import { useFormSteps } from '@/shared/hooks/use-form-steps'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { useImportConfig } from '../hooks/use-import-config'
import { useStudentImport } from '../hooks/use-student-import'
import { missingColumns } from '../constants/import-template'
import ImportGuideDrawer from './ImportGuideDrawer'
import { ColumnsStep, CourseStep, FileStep, ImportResultPanel, ReviewStep } from './import-steps'

const STEPS = [
  { id: 1, title: 'Curso' },
  { id: 2, title: 'Archivo' },
  { id: 3, title: 'Columnas' },
  { id: 4, title: 'Revisar' },
]

export default function ImportStudentsPage() {
  const [isGuideOpen, setIsGuideOpen] = useState(false)
  // Los avisos de «falta elegir» aparecen al intentar avanzar, no antes.
  const [tried, setTried] = useState<number | null>(null)
  const queryClient = useQueryClient()
  const config = useImportConfig()
  const data = useStudentImport({
    academicYearId: config.currentYear?.id,
    classroomId: config.classroomId,
    status: config.status,
  })
  const { setContainer, ...steps } = useFormSteps({
    count: STEPS.length,
    validate: async (step) => {
      setTried(step)
      if (step === 1) return !!config.classroomId
      if (step === 2) return !!data.file && data.readColumns()
      return missingColumns(data.mapping).length === 0 && data.checkRows()
    },
  })
  const classroom = classroomLabel(config.classroom)
  const ready = data.preview ? data.preview.total - data.preview.errorCount : 0

  return (
    <div className="flex flex-col gap-6 w-full">
      <PageHeader
        trail={[{ label: 'Importar desde Excel' }]}
        title="Importar estudiantes"
        description="Inscribe de una vez la lista completa de un curso."
      >
        <PageHeaderButton onClick={() => setIsGuideOpen(true)} icon={HelpCircle} variant="secondary" hotkey="?">
          ¿Cómo funciona esto?
        </PageHeaderButton>
      </PageHeader>

      {data.result ? (
        <ImportResultPanel
          result={data.result}
          classroom={classroom}
          onReset={() => {
            data.reset()
            steps.reset()
            setTried(null)
            void queryClient.invalidateQueries()
          }}
        />
      ) : (
        <div ref={setContainer} className="scroll-mt-20 border border-uecg-line bg-uecg-card shadow-sm">
          <Stepper
            steps={STEPS}
            current={steps.step}
            onStepClick={steps.goTo}
            // Con otro archivo o curso hay que volver a pasar por la revisión.
            canGoTo={(id) => id < steps.step || (steps.canGoTo(id) && !!data.preview)}
            label="Pasos de la importación"
          />
          <div className="p-5 sm:p-8">
            {steps.step === 1 && (
              <CourseStep
                classrooms={config.classrooms}
                classroomId={config.classroomId}
                onClassroomChange={config.setClassroomId}
                status={config.status}
                onStatusChange={config.setStatus}
                showError={tried === 1}
              />
            )}
            {steps.step === 2 && <FileStep data={data} showError={tried === 2} />}
            {steps.step === 3 && <ColumnsStep data={data} showError={tried === 3} />}
            {steps.step === 4 && <ReviewStep data={data} classroom={classroom} />}

            <div className="mt-8 flex flex-wrap justify-between gap-3 border-t border-uecg-line pt-6">
              <Button
                variant="secondary"
                size="lg"
                onClick={steps.back}
                disabled={steps.step === 1 || data.isChecking || data.isImporting}
                leftIcon={<ChevronLeft className="h-4 w-4" />}
              >
                Atrás
              </Button>
              {steps.isLast ? (
                <Button
                  key="import"
                  variant="primary"
                  size="lg"
                  onClick={data.runImport}
                  disabled={!ready}
                  disabledReason="Ninguna fila se puede importar: corrige el Excel"
                  loading={data.isImporting}
                  loadingText="Importando…"
                >
                  {`Importar ${ready} ${ready === 1 ? 'estudiante' : 'estudiantes'}`}
                </Button>
              ) : (
                <Button
                  key="next"
                  variant="primary"
                  size="lg"
                  onClick={steps.next}
                  loading={data.isChecking}
                  loadingText="Revisando el archivo…"
                  rightIcon={<ChevronRight className="h-4 w-4" />}
                >
                  Siguiente
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      <ImportGuideDrawer isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} />
    </div>
  )
}
