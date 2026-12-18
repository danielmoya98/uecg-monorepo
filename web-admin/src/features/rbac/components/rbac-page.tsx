import { useState } from 'react'
import { useRouteContext } from '@tanstack/react-router'
import { ShieldCheck, Layers } from 'lucide-react'

import { useRbacData } from '../hooks/use-rbac-data'
import { RbacHeader, RbacRestrictedAlert } from './rbac-header'

import RbacFilters from './rbac-filters'
import { RoleTable } from './role-table'
import { RoleGrid } from './role-grid'
import { RbacMatrix } from './rbac-matrix'
import RoleDrawer from './role-drawer'
import { Tabs, ListEmptyState } from '@/shared/ui'

export default function RbacPage() {
  // 1. Doble escudo de seguridad: validamos sesión y habilidades ABAC síncronas del router
  const { can } = useRouteContext({ from: '/_authenticated' })
  const canManageRoles = can('manage:all', 'Role')

  // 2. Control de Pestañas (Tab 1: Lista de perfiles, Tab 2: Matriz interactiva)
  const [activeTab, setActiveTab] = useState<'list' | 'matrix'>('list')

  // 3. Consumimos el Hook Co-localizado
  const {
    roles,
    isLoading,
    refetch,
    viewMode,
    setViewMode,
    searchTerm,
    setSearchTerm,
    isDrawerOpen,
    drawerMode,
    selectedRole,
    handleAction,
    closeDrawer,
  } = useRbacData()

  if (!canManageRoles) {
    return <RbacRestrictedAlert />
  }

  // 4. Filtrado local ultra-rápido síncrono para roles en el listado
  const filteredRoles = roles.filter(
    (role) =>
      role.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      role.description?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  // Estado vacío: «sin resultados» si hay búsqueda, «sin datos» en el primer uso.
  const emptyState = (
    <ListEmptyState
      entity="roles"
      filtered={searchTerm.trim() !== ''}
      onClearFilters={() => setSearchTerm('')}
      createAction={{ label: 'Crear rol', onClick: () => handleAction('create') }}
    />
  )

  return (
    <div className="flex flex-col gap-6 w-full relative animate-in fade-in duration-300 min-h-[calc(100vh-140px)] justify-between pb-8">
      <div className="flex flex-col gap-6 w-full">

        {/* Cabecera Brutalista */}
        <RbacHeader />

        {/* Selector de Pestañas Suizo Brutalista */}
        <Tabs
          aria-label="Secciones de control de accesos"
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as typeof activeTab)}
          items={[
            { value: 'list', label: 'Perfiles Registrados', icon: <Layers className="w-4 h-4 shrink-0" /> },
            { value: 'matrix', label: 'Matriz de Permisos Global', icon: <ShieldCheck className="w-4 h-4 shrink-0" /> },
          ]}
        />

        {/* CONTENIDOS DE PESTAÑAS */}
        <div className="w-full mt-2">
          {activeTab === 'list' ? (
            <div
              id="panel-roles-list"
              className="flex flex-col gap-6 w-full animate-in fade-in slide-in-from-bottom-2 duration-300"
            >
              {/* Filtros Rápidos (Buscador y Selector Grid/Table) */}
              <RbacFilters
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
              />

              {viewMode === 'table' ? (
                <RoleTable emptyState={emptyState} roles={filteredRoles} isPending={isLoading} onAction={handleAction} />
              ) : (
                <RoleGrid emptyState={emptyState} roles={filteredRoles} isPending={isLoading} onAction={handleAction} />
              )}

            </div>
          ) : (
            <div
              id="panel-security-matrix"
              className="w-full animate-in fade-in slide-in-from-bottom-2 duration-300"
            >
              <RbacMatrix />
            </div>
          )}
        </div>
      </div>

      {/* Drawer Único Controlado para Creación, Edición de Permisos o Confirmación de Eliminación */}
      <RoleDrawer
        isOpen={isDrawerOpen}
        onClose={closeDrawer}
        onSuccess={() => refetch()}
        mode={drawerMode}
        roleData={selectedRole}
      />
    </div>
  )
}
