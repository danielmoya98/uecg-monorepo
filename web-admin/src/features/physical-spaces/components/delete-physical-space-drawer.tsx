import { AlertTriangle, Trash2, MapPin } from 'lucide-react'
import { DrawerShell, DrawerActions } from '@/shared/ui/drawer-shell'
import type { PhysicalSpace } from '../types/physical-spaces.types'
import { Spinner, Button } from '@/shared/ui'

interface DeletePhysicalSpaceDrawerProps {
  isOpen: boolean
  onClose: () => void
  space: PhysicalSpace | null
  onConfirm: (id: string) => void
  isDeleting: boolean
}

export default function DeletePhysicalSpaceDrawer({
  isOpen,
  onClose,
  space,
  onConfirm,
  isDeleting,
}: DeletePhysicalSpaceDrawerProps) {
  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Eliminar Espacio"
      kicker="Infraestructura"
      icon="!"
      headerVariant="danger"
      isSubmitting={isDeleting}
      maxWidth="max-w-[420px]"
    >
      <div className="flex-1 p-4 sm:p-6 overflow-y-auto flex flex-col gap-6 custom-scrollbar animate-in fade-in zoom-in-95 duration-200">
        <div className="border border-red-200 bg-red-50 p-6 flex flex-col items-center text-center gap-3 shadow-sm">
          <AlertTriangle className="w-12 h-12 text-red-600" />
          <div>
            <h3 className="text-sm font-black uppercase tracking-tight text-red-600">
              ADVERTENCIA DE SISTEMA
            </h3>
            <p className="text-xs font-bold text-red-900 mt-2 uppercase tracking-widest border border-red-200 bg-white px-4 py-2 inline-flex items-center gap-2 shadow-sm">
              <MapPin className="w-3.5 h-3.5" /> {space?.name}
            </p>
          </div>
          <p className="text-micro text-red-700/80 uppercase tracking-widest leading-relaxed mt-2">
            Si este espacio ya está asignado a horarios o cursos activos, podría causar conflictos en la
            planificación escolar. Esta acción no se puede deshacer.
          </p>
        </div>

        <div className="bg-gray-50 border border-uecg-line p-4 flex flex-col gap-2">
          <span className="text-micro font-black text-uecg-gray uppercase tracking-widest">
            Información Técnica:
          </span>
          <span className="text-xs font-bold text-uecg-dark uppercase tracking-widest">
            ID: {space?.id}
          </span>
          <span className="text-xs font-bold text-uecg-dark uppercase tracking-widest">
            Tipo: {space?.type}
          </span>
        </div>

        {/* FOOTER BUTTONS */}
        <DrawerActions className="mt-auto flex gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="flex-1 py-3 text-caption font-bold uppercase tracking-widest border border-uecg-line text-uecg-gray hover:bg-gray-50 shadow-sm disabled:opacity-50 cursor-pointer bg-white"
          >
            Cancelar
          </button>
          <Button variant="danger" size="lg"
            onClick={() => space && onConfirm(space.id)}
            disabled={isDeleting} className="flex-1"
          >
            {isDeleting ? <Spinner size="md" label="" /> : <Trash2 className="w-4 h-4" />}
            Eliminar Definitivo
          </Button>
        </DrawerActions>
      </div>
    </DrawerShell>
  )
}

