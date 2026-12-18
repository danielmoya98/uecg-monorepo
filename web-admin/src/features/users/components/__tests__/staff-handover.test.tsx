import { pickOption } from '@/shared/tests/pick-option'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import StaffHandover from '../staff-handover'
import type { StaffResponsibilities, User } from '../../types/users.types'

const duties: StaffResponsibilities = {
  assignments: [{ id: 'a1', subject: 'Lenguaje', classroom: 'SEGUNDO "A" SECUNDARIA' }],
  advisorOf: [{ id: 'c1', classroom: 'SEGUNDO "A" SECUNDARIA' }],
  activeSubstitutions: 0,
  isDirectorTitular: false,
}
const teachers = [{ id: 't2', fullName: 'Ana Reemplazo', status: 'ACTIVE', role: 'DOCENTE' }] as User[]

describe('Traspaso al inactivar una cuenta', () => {
  it('lista lo que tiene a cargo y avisa si se inactiva sin traspaso', () => {
    render(<StaffHandover duties={duties} isLoading={false} hasTeaching teachers={teachers} toUserId="" onChange={() => {}} />)
    expect(screen.getByText('Lenguaje · SEGUNDO "A" SECUNDARIA')).toBeInTheDocument()
    expect(screen.getByText('Asesor de SEGUNDO "A" SECUNDARIA')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('quedarán sin docente')
  })

  it('al elegir a quién pasarlo, desaparece el aviso', () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <StaffHandover duties={duties} isLoading={false} hasTeaching teachers={teachers} toUserId="" onChange={onChange} />,
    )
    pickOption(screen.getByRole('combobox', { name: 'Pasar todo a' }), 'Ana Reemplazo')
    expect(onChange).toHaveBeenCalledWith('t2')
    rerender(<StaffHandover duties={duties} isLoading={false} hasTeaching teachers={teachers} toUserId="t2" onChange={onChange} />)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('al director titular le avisa que el cargo queda vacante', () => {
    render(
      <StaffHandover
        duties={{ ...duties, assignments: [], advisorOf: [], isDirectorTitular: true }}
        isLoading={false}
        hasTeaching={false}
        teachers={[]}
        toUserId=""
        onChange={() => {}}
      />,
    )
    expect(screen.getByRole('note')).toHaveTextContent('vacante')
    expect(screen.queryByLabelText('Pasar todo a')).toBeNull()
  })

  it('sin nada a cargo no muestra nada', () => {
    const { container } = render(
      <StaffHandover
        duties={{ assignments: [], advisorOf: [], activeSubstitutions: 0, isDirectorTitular: false }}
        isLoading={false}
        hasTeaching={false}
        teachers={[]}
        toUserId=""
        onChange={() => {}}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })
})
