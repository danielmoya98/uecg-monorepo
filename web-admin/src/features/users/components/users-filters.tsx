import { SwissSearchInput, SwissSelect } from '@/shared/ui'
import { ROLE_OPTIONS, USER_STATUS_OPTIONS } from '../lib/user-filter-options'

interface UsersFiltersProps {
  searchTerm: string
  onSearchChange: (value: string) => void
  filterRole: string
  onRoleChange: (value: string) => void
  filterStatus: string
  onStatusChange: (value: string) => void
  viewMode: 'table' | 'grid'
  onViewModeChange: (mode: 'table' | 'grid') => void
}

export default function UsersFilters({
  searchTerm,
  onSearchChange,
  filterRole,
  onRoleChange,
  filterStatus,
  onStatusChange,
  viewMode,
  onViewModeChange,
}: UsersFiltersProps) {
  const handleSearchChange = (val: string) => {
    // Aceptar exclusivamente letras, tildes y espacios (búsqueda estricta por nombres)
    const sanitized = val.replace(/[^a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]/g, '')
    onSearchChange(sanitized)
  }

  return (
    <div className="flex flex-col md:flex-row gap-4">
      {/* Buscador Suizo con Toggle Table / Grid */}
      <SwissSearchInput
        value={searchTerm}
        onChange={handleSearchChange}
        placeholder="BUSCAR POR NOMBRE EN EL SERVIDOR..."
        viewMode={viewMode}
        onViewModeChange={onViewModeChange}
        showViewToggle={true}
        onlyLetters={true}
      />

      {/* Selector Suizo de Roles */}
      <SwissSelect
        value={filterRole}
        onChange={onRoleChange}
        options={ROLE_OPTIONS}
        placeholder="Todos los Roles"
        className="min-w-[220px]"
      />
      <SwissSelect
        value={filterStatus}
        onChange={onStatusChange}
        options={USER_STATUS_OPTIONS}
        placeholder="Activos e inactivos"
        className="min-w-[220px]"
      />
    </div>
  )
}
