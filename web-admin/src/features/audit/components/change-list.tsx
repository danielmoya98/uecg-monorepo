import { ArrowRight, Lock } from 'lucide-react'
import { Badge } from '@/shared/ui'
import { changeTitle, fieldLabel, valueLabel } from '../lib/change-view'
import type { AuditChange } from '../types/audit.types'

const OPERATION = {
  CREATE: { label: 'Nuevo', tone: 'success' },
  DELETE: { label: 'Eliminado', tone: 'danger' },
} as const

/** El antes y el después de cada dato, agrupado por registro. */
export function ChangeList({ changes }: { changes: AuditChange[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {changes.map((change) => {
        const operation = change.operation === 'UPDATE' ? null : OPERATION[change.operation]
        return (
          <li key={change.id} className="border-l-2 border-uecg-line pl-3">
            <p className="flex flex-wrap items-center gap-2 text-caption font-bold text-uecg-text">
              {change.studentName && <span>{change.studentName} ·</span>}
              {changeTitle(change)}
              {operation && <Badge tone={operation.tone}>{operation.label}</Badge>}
            </p>
            <dl className="mt-1 flex flex-col gap-1">
              {change.diff.map((c) => (
                <div key={c.field} className="flex flex-wrap items-baseline gap-x-2 text-caption">
                  <dt className="text-uecg-gray">{fieldLabel(c.field)}:</dt>
                  <dd className="flex min-w-0 flex-wrap items-baseline gap-x-2 break-words">
                    {c.masked ? (
                      <span className="inline-flex items-center gap-1 text-uecg-gray">
                        <Lock className="h-3 w-3 self-center" aria-hidden="true" /> cambió (valor protegido)
                      </span>
                    ) : change.operation === 'UPDATE' ? (
                      <>
                        <del className="text-uecg-danger">
                          <span className="sr-only">antes </span>
                          {valueLabel(c.before, c.field, change.entity)}
                        </del>
                        <ArrowRight className="h-3 w-3 self-center text-uecg-gray" aria-hidden="true" />
                        <ins className="font-bold text-uecg-success no-underline">
                          <span className="sr-only">después </span>
                          {valueLabel(c.after, c.field, change.entity)}
                        </ins>
                      </>
                    ) : (
                      <span className="text-uecg-text">
                        {valueLabel(change.operation === 'CREATE' ? c.after : c.before, c.field, change.entity)}
                      </span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        )
      })}
    </ul>
  )
}
