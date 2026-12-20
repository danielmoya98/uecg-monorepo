import type { ReactNode } from 'react'
import * as Menu from '@radix-ui/react-dropdown-menu'
import { Check, SlidersHorizontal } from 'lucide-react'
import { cn } from '@/shared/utils/cn'
import type { TableColumn, useTableView } from '@/shared/lib/table-view'

interface TableViewMenuProps {
  columns: TableColumn[]
  view: ReturnType<typeof useTableView>
}

const ITEM =
  'flex items-center gap-2.5 px-3 py-2 text-caption text-uecg-text outline-none cursor-pointer select-none data-[highlighted]:bg-uecg-surface'
const HEADING = 'px-3 pt-2 pb-1 text-micro font-black uppercase tracking-widest text-uecg-gray'

function Mark({ round, children }: { round?: boolean; children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className={cn('flex h-4 w-4 shrink-0 items-center justify-center border border-uecg-line-strong', round && 'rounded-full')}
    >
      {children}
    </span>
  )
}

/** «Vista»: qué columnas se ven y con qué espaciado. El menú queda abierto para marcar varias. */
export function TableViewMenu({ columns, view }: TableViewMenuProps) {
  const hiddenCount = columns.filter((c) => view.hidden.includes(c.label)).length
  const stay = (e: Event) => e.preventDefault()
  return (
    <div className="sticky left-0 flex justify-end border-b border-uecg-line px-2 py-1">
      <Menu.Root modal={false}>
        <Menu.Trigger asChild>
          <button
            type="button"
            className="inline-flex h-8 items-center gap-2 px-2.5 text-micro font-black uppercase tracking-widest text-uecg-gray transition-colors cursor-pointer hover:text-uecg-blue hover:bg-uecg-surface data-[state=open]:text-uecg-blue"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Vista
            {hiddenCount > 0 && (
              <span className="text-uecg-blue">· {hiddenCount === 1 ? '1 columna oculta' : `${hiddenCount} columnas ocultas`}</span>
            )}
          </button>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content
            align="end"
            sideOffset={4}
            collisionPadding={8}
            data-uecg-modal="open"
            className="z-[10200] w-60 max-h-[min(26rem,var(--radix-dropdown-menu-content-available-height))] overflow-y-auto border border-uecg-line bg-uecg-elevated py-1 shadow-uecg animate-[uecg-tooltip-in_120ms_var(--ease-uecg)]"
          >
            {columns.length > 0 && (
              <>
                <Menu.Label className={HEADING}>Columnas</Menu.Label>
                {columns.map(({ label }) => (
                  <Menu.CheckboxItem
                    key={label}
                    checked={!view.hidden.includes(label)}
                    onCheckedChange={() => view.toggle(label)}
                    onSelect={stay}
                    className={ITEM}
                  >
                    <Mark>
                      <Menu.ItemIndicator>
                        <Check className="h-3 w-3 text-uecg-blue" strokeWidth={3} />
                      </Menu.ItemIndicator>
                    </Mark>
                    {label}
                  </Menu.CheckboxItem>
                ))}
                {hiddenCount > 0 && (
                  <Menu.Item onSelect={(e) => { stay(e); view.showAll() }} className={cn(ITEM, 'font-bold text-uecg-blue')}>
                    Mostrar todas
                  </Menu.Item>
                )}
              </>
            )}
            {/* En celular cada fila es una tarjeta: el espaciado no cambia nada. */}
            <div className="max-md:hidden">
              {columns.length > 0 && <Menu.Separator className="my-1 h-px bg-uecg-line" />}
              <Menu.Label className={HEADING}>Espaciado en todas las tablas</Menu.Label>
              <Menu.RadioGroup value={view.dense ? 'dense' : 'normal'} onValueChange={(v) => view.setDense(v === 'dense')}>
                {[
                  { id: 'normal', label: 'Cómodo' },
                  { id: 'dense', label: 'Compacto: más filas a la vista' },
                ].map((o) => (
                  <Menu.RadioItem key={o.id} value={o.id} onSelect={stay} className={ITEM}>
                    <Mark round>
                      <Menu.ItemIndicator className="block h-2 w-2 rounded-full bg-uecg-blue" />
                    </Mark>
                    {o.label}
                  </Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
            </div>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
    </div>
  )
}
