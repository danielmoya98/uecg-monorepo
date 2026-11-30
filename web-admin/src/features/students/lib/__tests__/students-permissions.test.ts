import { describe, it, expect } from 'vitest'
import { studentsPagePermissions } from '../students-permissions'

// Permisos reales de cada rol en la base (roles configurables, sin manage:all:all salvo SUPER_ADMIN).
const ROLES: Record<string, string[]> = {
  DIRECTOR: ['write:any:Enrollment', 'read:all:Enrollment', 'read:all:Grade', 'create:any:Identity', 'read:all:Student'],
  SECRETARIA: ['write:any:Enrollment', 'read:all:Grade', 'create:any:Identity', 'read:all:Student'],
  DOCENTE: ['read:own:Student', 'read:own:Enrollment', 'update:own:Grade'],
  SUPER_ADMIN: ['manage:all:all'],
}
const canFor = (role: string) => (action: string, subject: string) => ROLES[role].includes(`${action}:${subject}`)

describe('studentsPagePermissions', () => {
  it.each(['DIRECTOR', 'SECRETARIA', 'SUPER_ADMIN'])('%s ve Migración Excel, Registrar Alumno y Boletines', (role) => {
    const p = studentsPagePermissions(canFor(role))
    expect(p.canCreateStudent).toBe(true)
    expect(p.canDownloadReports).toBe(true)
    expect(p.capabilities).toEqual({ identity: true, manage: true, bulletin: true })
  })

  it('DOCENTE solo consulta', () => {
    const p = studentsPagePermissions(canFor('DOCENTE'))
    expect(p).toMatchObject({ canCreateStudent: false, canDownloadReports: false })
    expect(p.capabilities).toEqual({ identity: false, manage: false, bulletin: false })
  })
})
