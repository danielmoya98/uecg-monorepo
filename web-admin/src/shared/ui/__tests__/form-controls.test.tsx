import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import { SwissFormSelect } from '../swiss-form-select'
import { SwissSelect } from '../swiss-select'
import { DrawerShell } from '../drawer-shell'
import { SwissTextarea } from '../swiss-textarea'
import { pickOption } from '@/shared/tests/pick-option'

type Form = { turno: string }
function TurnoForm({ onSubmit }: { onSubmit: (v: Form) => void }) {
  const form = useForm<Form>({ defaultValues: { turno: 'M' } })
  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      <label htmlFor="turno">Turno</label>
      <SwissFormSelect id="turno" {...form.register('turno')}>
        <option value="">Elige…</option>
        <option value="M">Mañana</option>
        <option value="T">Tarde</option>
      </SwissFormSelect>
      <button type="button" onClick={() => form.reset({ turno: 'M' })}>Restablecer</button>
      <button type="submit">Guardar</button>
    </form>
  )
}

describe('SwissFormSelect', () => {
  it('funciona con register(): valor inicial, elegir, reset y envío', async () => {
    const onSubmit = vi.fn()
    render(<TurnoForm onSubmit={(v) => onSubmit(v)} />)
    const box = screen.getByRole('combobox', { name: 'Turno' })
    expect(box).toHaveTextContent('Mañana')
    pickOption(box, 'Tarde')
    expect(box).toHaveTextContent('Tarde')
    fireEvent.click(screen.getByRole('button', { name: 'Restablecer' }))
    expect(box).toHaveTextContent('Mañana')
    pickOption(box, 'Tarde')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ turno: 'T' }))
  })

  it('controlado: avisa con el mismo evento que un <select>', () => {
    const onChange = vi.fn()
    render(
      <SwissFormSelect aria-label="Curso" value="1" onChange={(e) => onChange(e.target.value)}>
        <option value="1">Primero</option>
        <option value="2">Segundo</option>
      </SwissFormSelect>,
    )
    pickOption(screen.getByRole('combobox', { name: 'Curso' }), 'Segundo')
    expect(onChange).toHaveBeenCalledWith('2')
  })

  it('se maneja con el teclado y salta las opciones deshabilitadas', () => {
    const onChange = vi.fn()
    render(
      <SwissFormSelect aria-label="Curso" value="1" onChange={(e) => onChange(e.target.value)}>
        <option value="1">Primero</option>
        <option value="2" disabled>Segundo</option>
        <option value="3">Tercero</option>
      </SwissFormSelect>,
    )
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Curso' }), { key: 'ArrowDown' })
    const list = screen.getByRole('listbox')
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    fireEvent.keyDown(list, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith('3')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('con más de 10 opciones ofrece buscador', () => {
    render(
      <SwissFormSelect aria-label="Docente" defaultValue="">
        <option value="">Elige…</option>
        {Array.from({ length: 12 }, (_, i) => (
          <option key={i} value={String(i)}>{`Docente ${i + 1}`}</option>
        ))}
      </SwissFormSelect>,
    )
    fireEvent.click(screen.getByRole('combobox', { name: 'Docente' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar opción' }), { target: { value: '12' } })
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Docente 12'])
  })
})

describe('Escape dentro de un cajón', () => {
  it.each(['formulario', 'filtro'])('cierra la lista de %s y deja el cajón abierto', (tipo) => {
    const onClose = vi.fn()
    render(
      <DrawerShell isOpen onClose={onClose} title="Cajón">
        {tipo === 'formulario' ? (
          <SwissFormSelect aria-label="Curso" options={[{ value: '1', label: 'Primero' }]} />
        ) : (
          <SwissSelect value="" onChange={() => {}} placeholder="Curso" options={[{ id: '1', label: 'Primero' }]} />
        )}
      </DrawerShell>,
    )
    fireEvent.click(screen.getByText(tipo === 'formulario' ? 'Primero' : 'Curso', { selector: 'span' }))
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

describe('SwissTextarea', () => {
  it('cuenta los caracteres y marca el error', () => {
    render(<SwissTextarea id="motivo" aria-label="Motivo" maxLength={20} showCount error="Escribe el motivo" defaultValue="Hola" />)
    const area = screen.getByRole('textbox', { name: 'Motivo' })
    expect(screen.getByText('4 / 20')).toBeInTheDocument()
    fireEvent.change(area, { target: { value: 'Viaje' } })
    expect(screen.getByText('5 / 20')).toBeInTheDocument()
    expect(area).toHaveAttribute('aria-invalid', 'true')
    expect(area).toHaveAccessibleDescription('Escribe el motivo')
  })
})
