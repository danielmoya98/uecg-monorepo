import { describe, it, expect, vi, afterEach } from 'vitest'
import { useState } from 'react'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { Badge, Button, ConfirmDialogHost, DrawerShell, Tabs, Tooltip, TooltipProvider, confirm, prompt } from '@/shared/ui'

describe('Button', () => {
  it('en carga queda desactivado, anuncia el estado y no dispara clics', () => {
    const onClick = vi.fn()
    render(
      <Button variant="primary" loading loadingText="Guardando…" onClick={onClick}>
        Guardar
      </Button>,
    )
    const btn = screen.getByRole('button', { name: /guardando/i })
    expect(btn).toBeDisabled()
    expect(btn).toHaveAttribute('aria-busy', 'true')
    fireEvent.click(btn)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('por defecto es type="button" (no envía formularios por accidente)', () => {
    render(<Button>Acción</Button>)
    expect(screen.getByRole('button', { name: 'Acción' })).toHaveAttribute('type', 'button')
  })
})

describe('Badge', () => {
  it('usa los tokens del tono elegido', () => {
    render(<Badge tone="danger">Rechazada</Badge>)
    expect(screen.getByText('Rechazada').className).toContain('bg-uecg-danger-soft')
  })
})

/** Espera a que el diálogo actual termine de cerrarse (animación de salida y cola). */
const settle = () =>
  waitFor(() => {
    expect(document.querySelector('[data-uecg-modal="open"]')).toBeNull()
  })

describe('confirm() / prompt()', () => {
  afterEach(async () => {
    await settle()
  })

  it('confirm resuelve true al aceptar y false al cancelar', async () => {
    render(<ConfirmDialogHost />)
    let result: Promise<boolean>
    act(() => {
      result = confirm({ title: '¿Eliminar feriado?', tone: 'danger', confirmLabel: 'Eliminar' })
    })
    fireEvent.click(await screen.findByRole('button', { name: 'Eliminar' }))
    await expect(result!).resolves.toBe(true)
    await settle()

    act(() => {
      result = confirm({ title: '¿Otra vez?' })
    })
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))
    await expect(result!).resolves.toBe(false)
  })

  it('muestra las consecuencias y exige escribir el texto en las acciones críticas', async () => {
    render(<ConfirmDialogHost />)
    let result: Promise<boolean>
    act(() => {
      result = confirm({
        title: '¿Cerrar la gestión 2026?',
        consequences: ['Deja de admitir asistencia, notas e inscripciones.'],
        typeToConfirm: '2026',
        confirmLabel: 'Cerrar 2026',
        tone: 'danger',
      })
    })
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('Qué va a pasar')
    expect(dialog).toHaveTextContent('Deja de admitir asistencia, notas e inscripciones.')
    const accept = screen.getByRole('button', { name: 'Cerrar 2026' })
    expect(accept).toBeDisabled()
    const input = screen.getByTestId('confirm-type')
    fireEvent.change(input, { target: { value: '2025' } })
    expect(accept).toBeDisabled()
    fireEvent.change(input, { target: { value: ' 2026 ' } })
    expect(accept).toBeEnabled()
    fireEvent.click(accept)
    await expect(result!).resolves.toBe(true)
  })

  it('confirm es un alertdialog con la acción enfocada', async () => {
    render(<ConfirmDialogHost />)
    act(() => {
      void confirm({ title: '¿Seguro?', confirmLabel: 'Sí' })
    })
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('¿Seguro?')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sí' })).toHaveFocus())
    fireEvent.click(screen.getByRole('button', { name: 'Sí' }))
  })

  it('prompt devuelve el texto recortado y respeta «obligatorio»', async () => {
    render(<ConfirmDialogHost />)
    let result: Promise<string | null>
    act(() => {
      result = prompt({ title: 'Motivo', label: 'Motivo', required: true, confirmLabel: 'Enviar' })
    })
    const send = await screen.findByRole('button', { name: 'Enviar' })
    expect(send).toBeDisabled()
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '  llamó el tutor  ' } })
    expect(send).toBeEnabled()
    fireEvent.click(send)
    await expect(result!).resolves.toBe('llamó el tutor')
  })

  it('Escape cierra solo el diálogo, no el drawer que está debajo', async () => {
    const onDrawerClose = vi.fn()
    render(
      <>
        <DrawerShell isOpen onClose={onDrawerClose} title="Tutores">
          <p>contenido</p>
        </DrawerShell>
        <ConfirmDialogHost />
      </>,
    )
    let result: Promise<boolean>
    act(() => {
      result = confirm({ title: '¿Desvincular tutor?' })
    })
    await screen.findByRole('alertdialog')
    fireEvent.keyDown(document, { key: 'Escape' })
    await expect(result!).resolves.toBe(false)
    expect(onDrawerClose).not.toHaveBeenCalled()
  })
})

describe('Tabs', () => {
  function Harness() {
    const [v, setV] = useState('hoy')
    return (
      <Tabs
        aria-label="Secciones"
        value={v}
        onValueChange={setV}
        items={[
          { value: 'hoy', label: 'Hoy' },
          { value: 'pendientes', label: 'Pendientes', badge: 3 },
        ]}
        panels={{ hoy: <p>Panel hoy</p>, pendientes: <p>Panel pendientes</p> }}
      />
    )
  }

  it('marca la pestaña activa, muestra el contador y cambia de panel', () => {
    render(<Harness />)
    expect(screen.getByRole('tab', { name: 'Hoy' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: /pendientes/i })).toHaveTextContent('3')
    expect(screen.getByText('Panel hoy')).toBeInTheDocument()
    fireEvent.mouseDown(screen.getByRole('tab', { name: /pendientes/i }))
    expect(screen.getByText('Panel pendientes')).toBeInTheDocument()
  })
})

describe('Tooltip', () => {
  it('se muestra al enfocar el control con el teclado', async () => {
    render(
      <TooltipProvider>
        <Tooltip content="Nuevo registro" shortcut="N">
          <button type="button">+</button>
        </Tooltip>
      </TooltipProvider>,
    )
    fireEvent.focus(screen.getByRole('button', { name: '+' }))
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Nuevo registro')
  })
})
