import { describe, it, expect } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useState } from 'react'
import { buildXlsx } from '../xlsx-writer'
import { useResetOnChange } from '@/shared/hooks/use-reset-on-change'

describe('buildXlsx', () => {
  it('genera un ZIP válido con las partes mínimas de un libro Excel', async () => {
    const blob = buildXlsx([['Nombres', 'CI_Estudiante'], ['JUAN & ÑAÑA <x>', 123]], { sheetName: 'Estudiantes' })
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    const bytes = new Uint8Array(await blob.arrayBuffer())
    expect([...bytes.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]) // «PK\x03\x04»
    const text = new TextDecoder().decode(bytes)
    for (const part of ['[Content_Types].xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml', 'xl/styles.xml']) {
      expect(text).toContain(part)
    }
    // Texto escapado como XML y números como valor numérico
    expect(text).toContain('JUAN &amp; ÑAÑA &lt;x&gt;')
    expect(text).toContain('<c r="B2"><v>123</v></c>')
    expect(text).toContain('name="Estudiantes"')
  })
})

describe('useResetOnChange', () => {
  function useCounter(dep: unknown, immediate = false) {
    const [resets, setResets] = useState(0)
    useResetOnChange([dep], () => setResets((n) => n + 1), { immediate })
    return resets
  }

  it('reinicia cuando cambia el contenido, no la referencia', () => {
    const { result, rerender } = renderHook(({ dep }) => useCounter(dep), { initialProps: { dep: [1, 2] as unknown } })
    expect(result.current).toBe(0)
    rerender({ dep: [1, 2] }) // lista nueva, mismo contenido
    expect(result.current).toBe(0)
    rerender({ dep: [1, 3] })
    expect(result.current).toBe(1)
  })

  it('con immediate también se ejecuta al montar', () => {
    const { result } = renderHook(() => useCounter('x', true))
    expect(result.current).toBe(1)
  })
})
