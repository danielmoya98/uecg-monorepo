import { NotebookPen } from 'lucide-react'
import { DrawerBody, DrawerShell } from '@/shared/ui'
import type { ObservationTarget } from '../types/student-observations.types'
import { StudentObservationsPanel } from './student-observations'

export function ObservationsDrawer({ target, onClose }: { target: ObservationTarget | null; onClose: () => void }) {
  return (
    <DrawerShell
      isOpen={!!target}
      onClose={onClose}
      title={target?.fullName}
      kicker="Observaciones"
      icon={<NotebookPen className="w-5 h-5" />}
      maxWidth="max-w-[480px]"
    >
      <DrawerBody>
        {target && <StudentObservationsPanel key={target.enrollmentId} enrollmentId={target.enrollmentId} />}
      </DrawerBody>
    </DrawerShell>
  )
}
