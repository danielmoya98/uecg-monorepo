import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { SlidersHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/shared/api/api-error'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { Button, DrawerActions, DrawerBody, DrawerShell, SwissInput, SwissSwitch } from '@/shared/ui'
import { EarlyAlertsService } from '../api/early-alerts.service'
import { RULE_FIELDS } from '../lib/reasons'
import type { AlertRules } from '../types/early-alerts.types'

interface RulesDrawerProps {
  isOpen: boolean
  onClose: () => void
  rules?: AlertRules
}

export function RulesDrawer({ isOpen, onClose, rules }: RulesDrawerProps) {
  return (
    <DrawerShell
      isOpen={isOpen && !!rules}
      onClose={onClose}
      title="Reglas de las alertas"
      kicker="Para todo el colegio"
      icon={<SlidersHorizontal className="w-5 h-5" />}
      maxWidth="max-w-[480px]"
    >
      {rules && <RulesForm rules={rules} onClose={onClose} />}
    </DrawerShell>
  )
}

type Draft = Record<keyof AlertRules, { on: boolean; value: string }>

function RulesForm({ rules, onClose }: { rules: AlertRules; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<Draft>(
    () =>
      Object.fromEntries(
        RULE_FIELDS.map((f) => [f.key, { on: rules[f.key] > 0, value: String(rules[f.key] || f.initial) }]),
      ) as Draft,
  )
  const patch = (key: keyof AlertRules, change: Partial<Draft[keyof AlertRules]>) =>
    setDraft((d) => ({ ...d, [key]: { ...d[key], ...change } }))

  const errorOf = ({ key, max }: (typeof RULE_FIELDS)[number]) => {
    const { on, value } = draft[key]
    const n = Number(value)
    return on && !(Number.isInteger(n) && n >= 1 && n <= max) ? `Un número del 1 al ${max}` : undefined
  }
  const next = Object.fromEntries(RULE_FIELDS.map((f) => [f.key, draft[f.key].on ? Number(draft[f.key].value) : 0])) as unknown as AlertRules
  const changed = RULE_FIELDS.some((f) => next[f.key] !== rules[f.key])
  const invalid = RULE_FIELDS.some((f) => errorOf(f))

  const save = useMutation({
    mutationFn: () => EarlyAlertsService.updateRules(next),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['early-alerts'] })
      toast.success('Reglas guardadas', { description: 'La lista ya usa las reglas nuevas.' })
      onClose()
    },
    onError: (e) => toast.error(apiErrorMessage(e, 'No se pudieron guardar las reglas.')),
  })
  useUnsavedChanges(changed && !save.isPending && !save.isSuccess, { label: 'las reglas' })

  return (
    <DrawerBody className="flex flex-col gap-6">
      <p className="text-xs leading-relaxed text-uecg-gray">
        Un estudiante aparece cuando cumple al menos una regla. Con dos o más motivos, o con una falta muy grave, se marca como urgente.
      </p>
      {RULE_FIELDS.map((f) => (
        <div key={f.key} className="flex flex-col gap-3 border-b border-uecg-line pb-5">
          <SwissSwitch
            label={f.label}
            description={f.hint}
            checked={draft[f.key].on}
            onChange={(on) => patch(f.key, { on })}
          />
          {draft[f.key].on && (
            <div className="max-w-80">
              <SwissInput
                id={`rule-${f.key}`}
                label={`Avisar desde (${f.unit})`}
                type="number"
                inputMode="numeric"
                min={1}
                max={f.max}
                value={draft[f.key].value}
                onChange={(e) => patch(f.key, { value: e.target.value })}
                error={errorOf(f)}
              />
            </div>
          )}
        </div>
      ))}
      <DrawerActions className="mt-auto flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={save.isPending}>Cancelar</Button>
        <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!changed || invalid}>Guardar reglas</Button>
      </DrawerActions>
    </DrawerBody>
  )
}
