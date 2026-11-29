import { SwissSearchInput, SwissSelect } from '@/shared/ui'

interface UsersFiltersProps {
  searchTerm: string
  onSearchChange: (value: string) => void
  filterRole: string
  onRoleChange: (value: string) => void
  viewMode: 'table' | 'grid'
  onViewModeChange: (mode: 'table' | 'grid') => void
}

export default function UsersFilters({
  searchTerm,
  onSearchChange,
  filterRole,
  onRoleChange,
  viewMode,
  onViewModeChange,
}: UsersFiltersProps) {
  const roleOptions = [
    { id: 'Todos', label: 'Todos los Roles' },
    { id: 'SUPER_ADMIN', label: 'Administradores' },
    { id: 'DIRECTOR', label: 'Directores' },
    { id: 'SECRETARIA', label: 'Secretaría' },
    { id: 'REGENTE', label: 'Regencia' },
    { id: 'DOCENTE', label: 'Docentes' },
    { id: 'PORTERO', label: 'Porteros' },
    { id: 'PADRE', label: 'Padres' },
    { id: 'ESTUDIANTE', label: 'Estudiantes' },
  ]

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
        placeholder="BUSCAR POR NOMBRE EN EL SERVIDOR... (CTRL+K)"
        viewMode={viewMode}
        onViewModeChange={onViewModeChange}
        showViewToggle={true}
        onlyLetters={true}
      />

      {/* Selector Suizo de Roles */}
      <SwissSelect
        value={filterRole}
        onChange={onRoleChange}
        options={roleOptions}
        placeholder="Todos los Roles"
        className="min-w-[240px]"
      />
    </div>
  )
}
