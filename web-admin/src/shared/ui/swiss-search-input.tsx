import React, { useRef, useEffect } from 'react'
import { Search, X, List, LayoutGrid } from 'lucide-react'
import { SwissMorphIcon as MorphIcon } from './morph-icon'
import { SwissKbd } from './swiss-kbd'
import { modKeyLabel } from '../hooks/use-hotkey'


export interface SwissSearchInputProps {
  value: string
  onChange: (val: string) => void
  placeholder?: string
  hotkeyHint?: string
  viewMode?: 'table' | 'grid'
  onViewModeChange?: (mode: 'table' | 'grid') => void
  showViewToggle?: boolean
  className?: string
  inputRef?: React.RefObject<HTMLInputElement | null>
  onlyLetters?: boolean
  /** Nombre accesible del campo; por defecto se deriva del placeholder. */
  ariaLabel?: string
}

export function SwissSearchInput({
  value,
  onChange,
  placeholder = 'BUSCAR ESTUDIANTE...',
  hotkeyHint = `${modKeyLabel()} K`,
  viewMode,
  onViewModeChange,
  showViewToggle = false,
  className = '',
  inputRef: externalRef,
  onlyLetters = false,
  ariaLabel,
}: SwissSearchInputProps) {
  const localRef = useRef<HTMLInputElement>(null)
  const inputRef = externalRef || localRef

  // Atajo de teclado (CTRL+K / CMD+K) para enfocar búsqueda
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [inputRef])

  // Restricción estricta de teclas: bloquear dígitos numéricos y símbolos si onlyLetters es true
  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (onlyLetters) {
      if (e.ctrlKey || e.metaKey || e.altKey) return

      const allowedNavKeys = [
        'Backspace',
        'Delete',
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'Home',
        'End',
        'Tab',
        'Enter',
        'Escape',
      ]
      if (allowedNavKeys.includes(e.key)) return

      // Si es un número (0-9) u otro caracter no alfabético/espacio, prevenir
      if (!/^[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]$/.test(e.key)) {
        e.preventDefault()
      }
    }
  }

  // Sanitización reactiva en tiempo real
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let nextVal = e.target.value
    if (onlyLetters) {
      nextVal = nextVal.replace(/[^a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]/g, '')
    }
    onChange(nextVal)
  }

  // Sanitización ante eventos de pegado (Paste)
  const handleInputPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (onlyLetters) {
      e.preventDefault()
      const pasted = e.clipboardData.getData('text')
      const sanitized = pasted.replace(/[^a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]/g, '')
      const input = e.currentTarget
      const start = input.selectionStart || 0
      const end = input.selectionEnd || 0
      const current = input.value
      const result = current.slice(0, start) + sanitized + current.slice(end)
      onChange(result)
    }
  }

  return (
    <div className={`flex flex-1 gap-2 ${className}`}>
      {/* Input de Buscador */}
      <div className="relative flex-1 group">
        <div className="absolute left-4 top-1/2 transform -translate-y-1/2 pointer-events-none text-uecg-gray group-focus-within:text-uecg-blue transition-colors flex items-center justify-center">
          <MorphIcon
            icon={Search}
            size={16}
            strokeWidth={2}
          />
        </div>
        <input
          ref={inputRef}
          type="text"
          placeholder={placeholder}
          aria-label={ariaLabel ?? placeholder.replace(/\s*\([^)]*\)\s*$/, '').replace(/\.+$/, '').trim()}
          value={value}
          onKeyDown={handleInputKeyDown}
          onChange={handleInputChange}
          onPaste={handleInputPaste}
          className="w-full h-full border border-uecg-line bg-white dark:bg-uecg-card dark:border-uecg-line-strong pl-11 pr-16 py-3 text-uecg-text focus:border-uecg-blue focus:outline-none uppercase text-caption font-bold tracking-widest placeholder:text-gray-400 dark:placeholder:text-uecg-gray transition-colors shadow-sm"
        />

        {value ? (
          <button
            type="button"
            onClick={() => onChange('')}
            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-red-500 focus:outline-none p-1 transition-colors cursor-pointer flex items-center justify-center"
            aria-label="Limpiar búsqueda"
          >
            <MorphIcon icon={X} size={16} strokeWidth={2} />
          </button>
        ) : hotkeyHint ? (
          <div className="absolute right-3 top-1/2 transform -translate-y-1/2 flex items-center pointer-events-none">
            <SwissKbd className="opacity-70">{hotkeyHint}</SwissKbd>
          </div>
        ) : null}
      </div>

      {/* Toggle opcional de modo de visualización */}
      {showViewToggle && onViewModeChange && viewMode && (
        <div className="flex border border-uecg-line dark:border-uecg-line-strong bg-white dark:bg-uecg-card shadow-sm shrink-0">
          <button
            type="button"
            onClick={() => onViewModeChange('table')}
            className={`px-4 py-3 flex items-center justify-center transition-colors cursor-pointer ${
              viewMode === 'table'
                ? 'bg-uecg-dark text-white shadow-inner dark:bg-uecg-surface'
                : 'text-uecg-gray hover:text-uecg-dark hover:bg-gray-50 dark:hover:bg-uecg-surface dark:hover:text-uecg-text'
            }`}
            title="Vista de Lista"
            aria-label="Vista de Lista"
          >
            <MorphIcon icon={List} size={16} strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('grid')}
            className={`px-4 py-3 flex items-center justify-center transition-colors cursor-pointer border-l border-uecg-line dark:border-uecg-line-strong ${
              viewMode === 'grid'
                ? 'bg-uecg-dark text-white shadow-inner border-transparent dark:bg-uecg-surface'
                : 'text-uecg-gray hover:text-uecg-dark hover:bg-gray-50 dark:hover:bg-uecg-surface dark:hover:text-uecg-text'
            }`}
            title="Vista de Cuadrícula"
            aria-label="Vista de Cuadrícula"
          >
            <MorphIcon icon={LayoutGrid} size={16} strokeWidth={2} />
          </button>
        </div>
      )}
    </div>
  )
}
export default SwissSearchInput
