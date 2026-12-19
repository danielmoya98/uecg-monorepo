import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import { useFormDraft } from '../use-form-draft'
import { clearAllDrafts, readDraft, writeDraft } from '@/shared/lib/form-draft'

const useDraftForm = (active = true) => {
  const methods = useForm({ defaultValues: { names: '' } })
  const draft = useFormDraft({ draftKey: 'f:u1', scope: 'browser', methods, step: 2, active })
  return { methods, draft, isDirty: methods.formState.isDirty }
}

describe('useFormDraft', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
  })
  afterEach(() => vi.useRealTimers())

  it('guarda solo al dejar de escribir y lo borra al terminar', () => {
    const { result } = renderHook(() => useDraftForm())
    act(() => result.current.methods.setValue('names', 'ANA'))
    expect(readDraft('browser', 'f:u1')).toBeNull()
    act(() => void vi.advanceTimersByTime(900))
    expect(readDraft('browser', 'f:u1')).toMatchObject({ step: 2, values: { names: 'ANA' } })
    expect(result.current.draft.savedAt).not.toBeNull()
    act(() => result.current.draft.clear())
    expect(readDraft('browser', 'f:u1')).toBeNull()
  })

  it('con un borrador pendiente no lo pisa; al continuar, cuenta como cambio sin guardar', () => {
    writeDraft('browser', 'f:u1', { savedAt: Date.now(), step: 3, values: { names: 'LUIS' } })
    const { result } = renderHook(() => useDraftForm())
    act(() => void vi.advanceTimersByTime(900))
    expect(readDraft('browser', 'f:u1')).toMatchObject({ values: { names: 'LUIS' } })
    let step = 0
    act(() => void (step = result.current.draft.restore()))
    expect(step).toBe(3)
    expect(result.current.methods.getValues('names')).toBe('LUIS')
    expect(result.current.isDirty).toBe(true)
  })

  it('vence a los tres días, ignora lo dañado y se borra al cerrar sesión', () => {
    writeDraft('browser', 'viejo', { savedAt: Date.now() - 4 * 86_400_000, step: 1, values: {} })
    expect(readDraft('browser', 'viejo')).toBeNull()
    localStorage.setItem('uecg_draft:malo', '{')
    expect(readDraft('browser', 'malo')).toBeNull()
    writeDraft('browser', 'a', { savedAt: Date.now(), step: 1, values: {} })
    writeDraft('tab', 'b', { savedAt: Date.now(), step: 1, values: {} })
    localStorage.setItem('uecg_theme', 'dark')
    clearAllDrafts()
    expect(readDraft('browser', 'a')).toBeNull()
    expect(readDraft('tab', 'b')).toBeNull()
    expect(localStorage.getItem('uecg_theme')).toBe('dark')
  })
})
