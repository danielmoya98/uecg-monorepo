import { describe, it, expect, vi, afterEach } from 'vitest'
import { parseAuditAction } from '../lib/parse-audit-action'
import { exportAuditCsv } from '../utils/export-audit-csv'
import type { AuditLog } from '../types/audit.types'

describe('parseAuditAction', () => {
  it('traduce una ruta conocida a categoría y acción legibles', () => {
    const r = parseAuditAction('POST', '/api/v1/auth/login')
    expect(r.category).toBeTruthy()
    expect(r.action).toBeTruthy()
    expect(r.badgeColor).toMatch(/bg-/)
  })

  it('ignora la query string y no falla con datos vacíos', () => {
    expect(parseAuditAction('GET', '/api/v1/students?page=2')).toEqual(parseAuditAction('GET', '/api/v1/students'))
    expect(() => parseAuditAction('', '')).not.toThrow()
  })
})

describe('exportAuditCsv', () => {
  afterEach(() => vi.restoreAllMocks())

  it('neutraliza fórmulas, escapa comillas y agrega BOM para Excel', async () => {
    let blob: Blob | undefined
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
      blob = b as Blob
      return 'blob:x'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    exportAuditCsv([
      {
        id: '1',
        createdAt: '2026-11-20T10:00:00Z',
        actorLabel: '=HYPERLINK("http://malo")',
        description: 'Dijo "hola"',
        method: 'POST',
        route: '/api/v1/x',
        statusCode: 201,
      } as unknown as AuditLog,
    ])

    const bytes = new Uint8Array(await blob!.arrayBuffer())
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]) // BOM UTF-8
    const text = await blob!.text()
    expect(text).toContain(`"'=HYPERLINK(""http://malo"")"`)
    expect(text).toContain('"Dijo ""hola"""')
  })
})
