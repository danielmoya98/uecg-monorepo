import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'

/** Enfoca como con Tab: Radix abre el tooltip al recibir el foco. */
const focus = (el: HTMLElement) => act(() => el.focus())
import '@testing-library/jest-dom'
import { Trash2 } from 'lucide-react'
import { IconButton } from '@/shared/ui/icon-button'
import { Button } from '@/shared/ui/button'
import { Hint } from '@/shared/ui/tooltip'
import { gradeTermHint, GRADE_TERMS } from '@/shared/constants/glossary'
import { useHotkeyPreferences } from '@/shared/lib/hotkey-preferences'

describe('tooltips (paso 9)', () => {
  beforeEach(() => {
    act(() => useHotkeyPreferences.setState({ showKeys: true, enabled: true }))
  })

  it('el botón de ícono muestra su nombre y el atajo al enfocarlo', async () => {
    render(<IconButton label="Eliminar actividad" shortcut="Del"><Trash2 /></IconButton>)
    focus(screen.getByRole('button', { name: 'Eliminar actividad' }))
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Eliminar actividad')
    expect(screen.getByRole('tooltip')).toHaveTextContent('Del')
  })

  it('el atajo sigue en el tooltip aunque se oculten las teclas de los botones', async () => {
    act(() => useHotkeyPreferences.setState({ showKeys: false }))
    render(<IconButton label="Nuevo" shortcut="N"><Trash2 /></IconButton>)
    focus(screen.getByRole('button', { name: 'Nuevo' }))
    expect(await screen.findByRole('tooltip')).toHaveTextContent('N')
  })

  it('un botón deshabilitado explica por qué', async () => {
    render(
      <>
        <IconButton label="Editar nota" disabled disabledReason="El trimestre está cerrado"><Trash2 /></IconButton>
        <Button disabled disabledReason="Elige un curso primero">Exportar</Button>
      </>,
    )
    const [first, second] = screen.getAllByRole('button').map((b) => b.parentElement as HTMLElement)
    expect(first.tabIndex).toBe(0)
    focus(first)
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Editar nota: El trimestre está cerrado')
    act(() => first.blur())
    focus(second)
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Elige un curso primero')
  })

  it('las siglas se leen con teclado y el glosario las explica', async () => {
    render(<Hint content={GRADE_TERMS.SABER}>SAB</Hint>)
    const sigla = screen.getByText('SAB')
    expect(sigla.tabIndex).toBe(0)
    focus(sigla)
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Saber: conocimientos')
    expect(gradeTermHint('HACER (/40)')).toBe(GRADE_TERMS.HACER)
    expect(gradeTermHint('rec')).toBe(GRADE_TERMS.REC)
    expect(gradeTermHint('Estudiante')).toBeUndefined()
  })
})
