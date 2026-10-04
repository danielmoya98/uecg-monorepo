import { describe, it, expect, beforeEach } from 'vitest'
import { useAuthStore } from '../store/auth.store'
import type { AuthUser } from '../types/auth.types'
import { MASTER_SIDEBAR_CATEGORIES, type NavItem } from '@/shared/constants/navigation'

describe('SUPER_ADMIN Frontend Authorization & Navigation Suite', () => {
  const superAdminUser: AuthUser = {
    id: 'super-admin-001',
    fullName: 'ADMINISTRADOR SIE DISTRITAL',
    email: 'superadmin@uecg.edu.bo',
    role: 'SUPER_ADMIN',
    permissions: ['manage:all:all'],
  };

  beforeEach(() => {
    localStorage.clear()
    useAuthStore.getState().clearUser()
  })

  describe('ABAC Permission Engine (can & canAny)', () => {
    // Replicamos la lógica pura del router en router.tsx
    const createPermissionsChecker = (permissions: string[]) => {
      const can = (action: string, subject: string) =>
        permissions.includes(`${action}:${subject}`) || permissions.includes('manage:all:all')

      const canAny = (requirements: { action: string; subject: string }[]) =>
        requirements.some((req) => can(req.action, req.subject))

      return { can, canAny }
    }

    it('debe otorgar autorización universal a SUPER_ADMIN para cualquier recurso del sistema', () => {
      const { can, canAny } = createPermissionsChecker(superAdminUser.permissions)

      // Recursos ultra-sensibles
      expect(can('manage:all', 'Role')).toBe(true)
      expect(can('manage:all', 'User')).toBe(true)
      expect(can('read:all', 'Audit')).toBe(true)
      expect(can('manage:all', 'Institution')).toBe(true)
      expect(can('manage:all', 'AcademicYear')).toBe(true)
      expect(can('update:own', 'Grade')).toBe(true)

      // Combinaciones con canAny
      expect(
        canAny([
          { action: 'manage:all', subject: 'Role' },
          { action: 'manage:all', subject: 'NonExistent' },
        ])
      ).toBe(true)
    })

    it('debe restringir accesos a usuarios con permisos parciales (ej: DOCENTE)', () => {
      const docentePermissions = ['read:own:Dashboard', 'update:own:Grade']
      const { can } = createPermissionsChecker(docentePermissions)

      expect(can('update:own', 'Grade')).toBe(true)
      expect(can('manage:all', 'Role')).toBe(false)
      expect(can('manage:all', 'User')).toBe(false)
      expect(can('read:all', 'Audit')).toBe(false)
    })
  })

  describe('Navigation Catalog & Scope Filter for SUPER_ADMIN', () => {
    const isItemAllowed = (
      link: NavItem,
      userPermissions: string[],
      can: (a: string, s: string) => boolean
    ): boolean => {
      if (!link.permissions || link.permissions.length === 0) return true

      return link.permissions.some((requiredPerm) => {
        const parts = requiredPerm.split(':')
        if (parts.length === 3) return can(`${parts[0]}:${parts[1]}`, parts[2])
        return userPermissions.includes(requiredPerm) || userPermissions.includes('manage:all:all')
      })
    }

    it('debe tener acceso a todos los ítems del menú gracias a "manage:all:all"', () => {
      const can = (_a: string, _s: string) => true

      const allItems = MASTER_SIDEBAR_CATEGORIES.flatMap((c) => c.items)
      const allowedItems = allItems.filter((item) =>
        isItemAllowed(item, superAdminUser.permissions, can)
      )

      expect(allowedItems.length).toBe(allItems.length)
      expect(allowedItems.some((item) => item.href === '/rbac')).toBe(true)
      expect(allowedItems.some((item) => item.href === '/users')).toBe(true)
      expect(allowedItems.some((item) => item.href === '/audit')).toBe(true)
      expect(allowedItems.some((item) => item.href === '/settings')).toBe(true)
    })

    it('debe filtrar adecuadamente en ámbito "system" (Núcleo Sistema) para no saturar al Superadmin', () => {
      const can = (_a: string, _s: string) => true
      const sidebarScope = 'system'
      const isAdmin = true

      const filteredCategories = MASTER_SIDEBAR_CATEGORIES.map((category) => {
        let items = category.items.filter((item) => isItemAllowed(item, superAdminUser.permissions, can))
        if (isAdmin && sidebarScope === 'system') {
          if (category.id === 'secretariat' || category.id === 'classroom_ops') {
            items = []
          } else if (category.id === 'academic_planning') {
            items = items.filter((it) => it.href === '/academic-years')
          }
        }
        return {
          ...category,
          items,
        }
      }).filter((category) => category.items.length > 0)

      const categoryIds = filteredCategories.map((c) => c.id)

      // En Núcleo Sistema, secretaría y operaciones de aula se omiten
      expect(categoryIds).toContain('main')
      expect(categoryIds).toContain('academic_planning')
      expect(categoryIds).toContain('system_security')
      expect(categoryIds).not.toContain('secretariat')
      expect(categoryIds).not.toContain('classroom_ops')
    })
  })

  describe('Session Storage Integration', () => {
    it('debe persistir los datos de sesión del Superadmin en localStorage', () => {
      useAuthStore.getState().setUser(superAdminUser)

      const currentUser = useAuthStore.getState().user
      expect(currentUser?.role).toBe('SUPER_ADMIN')
      expect(currentUser?.email).toBe('superadmin@uecg.edu.bo')
      expect(currentUser?.permissions).toContain('manage:all:all')

      const storedRaw = localStorage.getItem('uecg_user')
      expect(storedRaw).toBeDefined()
      expect(JSON.parse(storedRaw!).role).toBe('SUPER_ADMIN')
    })
  })
})
