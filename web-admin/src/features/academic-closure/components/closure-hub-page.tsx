import { useState } from 'react'
import { GraduationCap, ListChecks, Table2 } from 'lucide-react'
import { PageHeader, Tabs } from '@/shared/ui'
import AcademicClosurePage from './academic-closure-page'
import { ClosureWizard } from './closure-wizard'

/**
 * Cierre de gestión: el asistente guía paso a paso; la sábana y las
 * herramientas sueltas siguen disponibles para consultas puntuales.
 */
export default function ClosureHubPage() {
  const [tab, setTab] = useState<'wizard' | 'tools'>('wizard')
  return (
    <div className="flex flex-col gap-4 w-full pb-16 animate-in fade-in duration-300">
      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as typeof tab)}
        aria-label="Cierre de gestión"
        items={[
          { value: 'wizard', label: 'Asistente de cierre', icon: <ListChecks className="w-4 h-4" /> },
          { value: 'tools', label: 'Sábana y herramientas', icon: <Table2 className="w-4 h-4" /> },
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
          <ClosureWizard />
        </>
      ) : (
        <AcademicClosurePage />
      )}
    </div>
  )
}
