import { SwissSearchInput } from '@/shared/ui'

interface RbacFiltersProps {
  searchTerm: string
  onSearchChange: (value: string) => void
  viewMode: 'table' | 'grid'
  onViewModeChange: (mode: 'table' | 'grid') => void
}

export default function RbacFilters({
  searchTerm,
  onSearchChange,
  viewMode,
  onViewModeChange,
}: RbacFiltersProps) {
  const handleSearchChange = (val: string) => {
    // Permitir exclusivamente letras, tildes y espacios
    const sanitized = val.replace(/[^a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]/g, '')
    onSearchChange(sanitized)
  }

  return (
    <div className="flex flex-col md:flex-row gap-4 w-full">
      {/* Buscador Suizo con Toggle Table / Grid */}
      <SwissSearchInput
        value={searchTerm}
        onChange={handleSearchChange}
        placeholder="BUSCAR ROL POR NOMBRE O DESCRIPCIÓN... (CTRL+K)"
        ariaLabel="Buscar roles"
        viewMode={viewMode}
        onViewModeChange={onViewModeChange}
        showViewToggle={true}
        onlyLetters={true}
      />
    </div>
  )
}
