import { useState } from 'react'
import { GraduationCap, ListChecks, Table2 } from 'lucide-react'
import { PageHeader, Tabs } from '@/shared/ui'
import AnnualSheetPage, { type SheetTarget } from './annual-sheet-page'
import { ClosureWizard } from './closure-wizard'
import type { WizardStepId } from '../types/closure-wizard.types'

/**
 * Cierre de gestión: el asistente es el único camino para hacer el cierre;
 * la sábana por curso es solo de consulta y lleva al paso que falte.
 */
export default function ClosureHubPage() {
  const [tab, setTab] = useState<'wizard' | 'sheet'>('wizard')
  const [sheetTarget, setSheetTarget] = useState<SheetTarget | null>(null)
  const [wizardStep, setWizardStep] = useState<WizardStepId | null>(null)

  return (
    <div className="flex flex-col gap-4 w-full pb-16 animate-in fade-in duration-300">
      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as typeof tab)}
        aria-label="Cierre de gestión"
        items={[
          { value: 'wizard', label: 'Asistente de cierre', icon: <ListChecks className="w-4 h-4" /> },
          { value: 'sheet', label: 'Sábana por curso', icon: <Table2 className="w-4 h-4" /> },
        ]}
      />
      {tab === 'wizard' ? (
        <>
          <PageHeader
            kickerIcon={GraduationCap}
            kicker="RM 0001/2026 · Reglamento de Evaluación"
            title="Cierre de gestión"
            description="Te guía paso a paso: qué falta, quién debe hacerlo y qué bloquea el cierre. Cada paso se revisa con los datos reales del sistema."
          />
          <ClosureWizard
            key={wizardStep ?? 'auto'}
            initialStep={wizardStep}
            onOpenSheet={(target) => {
              setSheetTarget(target)
              setTab('sheet')
            }}
          />
        </>
      ) : (
        <AnnualSheetPage
          key={sheetTarget ? `${sheetTarget.classroomId}:${sheetTarget.search ?? ''}` : 'libre'}
          target={sheetTarget}
          onGoToWizard={(step) => {
            setWizardStep(step)
            setTab('wizard')
          }}
        />
      )}
    </div>
  )
}
