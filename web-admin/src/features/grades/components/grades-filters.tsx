import { SwissFormSelect } from '@/shared/ui'

interface Option {
  value: string
  label: string
}

interface GradesFiltersProps {
  selectedTrimester: string
  setSelectedTrimester: (v: string) => void
  trimestersOptions: Option[]

  selectedClassroom: string
  setSelectedClassroom: (v: string) => void
  classroomsOptions: Option[]

  selectedAssignment: string
  setSelectedAssignment: (v: string) => void
  assignmentsOptions: Option[]
}

export const GradesFilters = ({
  selectedTrimester,
  setSelectedTrimester,
  trimestersOptions,
  selectedClassroom,
  setSelectedClassroom,
  classroomsOptions,
  selectedAssignment,
  setSelectedAssignment,
  assignmentsOptions,
}: GradesFiltersProps) => (
  <div className="bg-white border border-uecg-line shadow-sm p-5 grid grid-cols-1 md:grid-cols-3 gap-4 relative z-20">
    <div className="flex flex-col gap-2">
      <label className="text-micro font-black uppercase tracking-widest text-uecg-gray">
        1. Trimestre
      </label>
      <SwissFormSelect
        aria-label="Trimestre"
        value={selectedTrimester}
        onChange={(e) => setSelectedTrimester(e.target.value)}
        options={trimestersOptions}
        placeholder="SELECCIONAR"
      />
    </div>
    <div className="flex flex-col gap-2">
      <label className="text-micro font-black uppercase tracking-widest text-uecg-gray">
        2. Curso
      </label>
      <SwissFormSelect
        aria-label="Curso"
        value={selectedClassroom}
        onChange={(e) => setSelectedClassroom(e.target.value)}
        options={classroomsOptions}
        placeholder="SELECCIONAR"
        disabled={!selectedTrimester}
      />
    </div>
    <div className="flex flex-col gap-2">
      <label className="text-micro font-black uppercase tracking-widest text-uecg-gray">
        3. Materia
      </label>
      <SwissFormSelect
        aria-label="Materia"
        value={selectedAssignment}
        onChange={(e) => setSelectedAssignment(e.target.value)}
        options={assignmentsOptions}
        placeholder="SELECCIONAR"
        disabled={!selectedClassroom}
      />
    </div>
  </div>
)
