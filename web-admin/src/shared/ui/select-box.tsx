import { CheckSquare, MinusSquare, Square } from 'lucide-react'
import { IconButton } from './icon-button'

interface SelectBoxProps {
  /** «Seleccionar a Ana Choque». */
  label: string
  checked: boolean
  /** Solo la casilla de la cabecera: hay algunas filas elegidas. */
  indeterminate?: boolean
  onToggle: () => void
  disabled?: boolean
  disabledReason?: string
}

/** Casilla de selección de las tablas con acciones en lote. */
export function SelectBox({ label, checked, indeterminate = false, onToggle, disabled, disabledReason }: SelectBoxProps) {
  return (
    <IconButton
      label={label}
      size="sm"
      role="checkbox"
      aria-checked={checked ? true : indeterminate ? 'mixed' : false}
      onClick={onToggle}
      disabled={disabled}
      disabledReason={disabledReason}
      className="mx-auto"
    >
      {checked ? (
        <CheckSquare className="w-4 h-4 text-uecg-blue" />
      ) : indeterminate ? (
        <MinusSquare className="w-4 h-4 text-uecg-blue" />
      ) : (
        <Square className="w-4 h-4 opacity-40 hover:opacity-100" />
      )}
    </IconButton>
  )
}
