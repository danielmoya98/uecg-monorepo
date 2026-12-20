import { Fragment, useState, type ReactNode } from 'react'
import type { TableSort } from '@/shared/lib/table-sort'
import { ChevronDown, ServerCrash } from 'lucide-react'
import { Button, SwissTableContainer, SwissEmptyState, Skeleton, SortTh } from '@/shared/ui'
import type { AuditLog } from '../types/audit.types'
import { LogChanges } from './log-changes'
import { cn } from '@/shared/utils/cn'
import { parseAuditAction } from '../lib/parse-audit-action'
import { roleLabel } from '@/shared/constants/role-labels'

/** Columnas por las que se puede ordenar. */
const SORT_COLUMNS = { date: 'Fecha', actor: 'Actor', method: 'Método', status: 'Estado' }

interface AuditTableProps {
  logs: AuditLog[]
  isLoading: boolean
  /** Estado vacío que arma la página (sin datos o sin resultados con filtros). */
  emptyState?: ReactNode
  /** Orden elegido: la lista llega ordenada de la API. */
  sort?: TableSort
}


const getMethodColor = (method: string) => {
  switch (method.toUpperCase()) {
    case 'POST':
      return 'bg-blue-50 text-uecg-blue border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800'
    case 'PUT':
    case 'PATCH':
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800'
    case 'DELETE':
      return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800'
    case 'GET':
    default:
      return 'bg-green-50 text-green-700 border-green-200 dark:bg-green-950/40 dark:text-green-400 dark:border-green-800'
  }
}

const getStatusColor = (status: number) => {
  if (status >= 200 && status < 300) return 'text-green-600 dark:text-green-400'
  if (status >= 300 && status < 400) return 'text-blue-600 dark:text-blue-400'
  if (status >= 400 && status < 500) return 'text-amber-600 dark:text-amber-400'
  return 'text-red-600 dark:text-red-400'
}

const formatAuditDate = (dateString: string) => {
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return 'Fecha inválida'

  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const year = date.getFullYear()
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const seconds = String(date.getSeconds()).padStart(2, '0')

  return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`
}

export const AuditTable = ({ logs, isLoading, emptyState, sort }: AuditTableProps) => {
  const [openId, setOpenId] = useState<string | null>(null)
  return (
    <SwissTableContainer viewId="audit" fixedColumns={['Acción Realizada']} sort={sort} sortColumns={SORT_COLUMNS} isPending={isLoading}>
      <table className="w-full text-left border-collapse" aria-busy={isLoading}>
        <caption className="sr-only">
          Registro de lo que se hizo en el sistema
        </caption>
        <thead className="sticky top-0 z-20 bg-gray-50 dark:bg-uecg-card border-b border-uecg-line shadow-sm">
          <tr className="bg-gray-50 dark:bg-uecg-card border-b border-uecg-line">
            <SortTh sort={sort} column="date" className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line bg-gray-50 dark:bg-uecg-card">
              Timestamp
            </SortTh>
            <SortTh sort={sort} column="actor" className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line bg-gray-50 dark:bg-uecg-card">
              Actor
            </SortTh>
            <th scope="col" className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line bg-gray-50 dark:bg-uecg-card">
              Acción Realizada
            </th>
            <SortTh sort={sort} column="method" className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line text-center bg-gray-50 dark:bg-uecg-card">
              Método
            </SortTh>
            <SortTh sort={sort} column="status" className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray border-r border-uecg-line text-center bg-gray-50 dark:bg-uecg-card">
              Status
            </SortTh>
            <th scope="col" className="px-4 py-3.5 text-micro font-black uppercase tracking-widest text-uecg-gray text-right bg-gray-50 dark:bg-uecg-card">
              Dirección IP
            </th>
          </tr>
        </thead>
        <tbody>
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={`skeleton-audit-${i}`} className="border-b border-uecg-line">
                <td className="px-4 py-4 border-r border-uecg-line">
                  <Skeleton className="h-3 w-32" />
                </td>
                <td className="px-4 py-4 border-r border-uecg-line">
                  <Skeleton className="h-3 w-24 mb-1.5" />
                  <Skeleton className="h-2 w-32" />
                </td>
                <td className="px-4 py-4 border-r border-uecg-line">
                  <Skeleton className="h-4 w-44 mb-1" />
                  <Skeleton className="h-2.5 w-60" />
                </td>
                <td className="px-4 py-4 border-r border-uecg-line">
                  <Skeleton className="h-5 w-12 mx-auto" />
                </td>
                <td className="px-4 py-4 border-r border-uecg-line">
                  <Skeleton className="h-3 w-8 mx-auto" />
                </td>
                <td className="px-4 py-4">
                  <Skeleton className="h-3 w-24 ml-auto" />
                </td>
              </tr>
            ))
          ) : logs.length === 0 ? (
            <tr>
              <td colSpan={6} className="p-0">
                {emptyState ?? (<SwissEmptyState
                  icon={ServerCrash}
                  title="Sistema en Blanco"
                  description="No hay eventos registrados en el servidor."
                />)}
              </td>
            </tr>
          ) : (
            logs.map((log: AuditLog, index: number) => {
              const legacy = parseAuditAction(log.method, log.route)
              // Los logs nuevos traen la clasificación resuelta por la API; los antiguos usan el análisis por ruta.
              const semantic = {
                category: log.category || legacy.category,
                action: log.description || legacy.action,
                badgeColor: legacy.badgeColor,
              }
              const actorRole = log.user?.role?.name || log.actorRole ? roleLabel(log.user?.role?.name || log.actorRole) : ''
              const open = openId === log.id
              return (
                <Fragment key={log.id}>
                <tr
                  className="border-b border-uecg-line hover:bg-blue-50/20 dark:hover:bg-uecg-surface/40 transition-colors group animate-in fade-in slide-in-from-bottom-2 fill-mode-both"
                  style={{ animationDelay: `${index * 25}ms` }}
                >
                  <td className="px-4 py-3 border-r border-uecg-line text-uecg-gray whitespace-nowrap tabular-nums text-micro">
                    {formatAuditDate(log.createdAt)}
                  </td>
                  <td className="px-4 py-3 border-r border-uecg-line">
                    {log.user ? (
                      <div className="flex flex-col">
                        <span className="font-black text-uecg-text text-xs uppercase tracking-tight">
                          {log.user.fullName}
                        </span>
                        <span className="text-micro text-uecg-gray font-bold tracking-widest mt-0.5">
                          {log.user.email}
                        </span>
                        {actorRole && (
                          <span className="mt-1 w-fit border border-uecg-line bg-gray-50 px-1.5 py-0.5 text-micro font-black uppercase tracking-widest text-uecg-blue">
                            {actorRole}
                          </span>
                        )}
                      </div>
                    ) : log.actorLabel ? (
                      <div className="flex flex-col">
                        <span className="font-black text-uecg-text text-xs uppercase tracking-tight">
                          {log.actorLabel}
                        </span>
                        <span className="mt-1 w-fit border border-uecg-line bg-gray-50 px-1.5 py-0.5 text-micro font-black uppercase tracking-widest text-uecg-gray">
                          {actorRole || (log.statusCode >= 400 ? 'Intento sin sesión' : 'Cuenta eliminada')}
                        </span>
                      </div>
                    ) : (
                      <span className="text-gray-400 font-bold uppercase tracking-widest text-micro">
                        Sin sesión / Sistema
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 border-r border-uecg-line">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`text-micro font-black uppercase tracking-widest px-1.5 py-0.5 border ${semantic.badgeColor}`}>
                          {semantic.category}
                        </span>
                        <span className="text-xs font-bold text-uecg-text">
                          {semantic.action}
                        </span>
                      </div>
                      <span
                        className="tabular-nums text-micro text-uecg-gray truncate max-w-sm"
                        title={log.route}
                      >
                        {log.route}
                      </span>
                      {!!log.changeCount && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="self-start"
                          aria-expanded={open}
                          rightIcon={<ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />}
                          onClick={() => setOpenId(open ? null : log.id)}
                        >
                          {open ? 'Ocultar cambios' : `Ver qué cambió (${log.changeCount})`}
                        </Button>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 border-r border-uecg-line text-center">
                    <span
                      className={`text-micro font-black uppercase tracking-widest px-2.5 py-0.5 border shadow-sm ${getMethodColor(log.method)}`}
                    >
                      {log.method}
                    </span>
                  </td>
                  <td
                    className={`px-4 py-3 border-r border-uecg-line text-center font-black tabular-nums text-caption ${getStatusColor(log.statusCode)}`}
                  >
                    {log.statusCode}
                  </td>
                  <td className="px-4 py-3 text-right text-uecg-gray tabular-nums text-micro">
                    {log.ipAddress?.replace('::ffff:', '') || 'Desconocida'}
                  </td>
                </tr>
                {open && (
                  <tr className="border-b border-uecg-line bg-uecg-surface-tint">
                    <td colSpan={6} className="px-4 py-4">
                      <LogChanges logId={log.id} />
                    </td>
                  </tr>
                )}
                </Fragment>
              )
            })
          )}
        </tbody>
      </table>
    </SwissTableContainer>
  )
}
export default AuditTable
