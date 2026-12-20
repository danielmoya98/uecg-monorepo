import { useQuery } from '@tanstack/react-query'
import { Button, Skeleton } from '@/shared/ui'
import { AuditService } from '../api/audit.service'
import { ChangeList } from './change-list'

/** Detalle de una acción de Auditoría: se pide al abrir la fila y ya no cambia. */
export function LogChanges({ logId }: { logId: string }) {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['audit-changes', logId],
    queryFn: () => AuditService.getChanges(logId),
    staleTime: Infinity,
  })
  if (isPending) return <Skeleton className="h-12 w-full" />
  if (isError) {
    return (
      <p className="flex flex-wrap items-center gap-3 text-caption text-uecg-danger">
        No se pudo cargar el detalle.
        <Button size="sm" variant="secondary" onClick={() => void refetch()}>Reintentar</Button>
      </p>
    )
  }
  return (
    <div className="max-h-96 overflow-y-auto">
      <ChangeList changes={data.items} />
      {data.total > data.items.length && (
        <p className="mt-3 text-micro text-uecg-gray">Se muestran {data.items.length} de {data.total} registros.</p>
      )}
    </div>
  )
}
