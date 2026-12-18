import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Layers, GraduationCap, Search, Check, X } from 'lucide-react';
import { SwissSelect } from '@/shared/ui/swiss-select';
import { ClassroomsService } from '@/features/classrooms/api/classrooms.service';
import { EnrollmentsService } from '@/features/enrollments/api/enrollments.service';
import { studentFullName } from '../types/discipline.types';
import { Spinner, IconButton } from '@/shared/ui'
import type { RawEnrollment } from '@/features/students/types/student-row';
import { classroomLabel } from '../lib/classroom-label';

export interface PickedStudent {
  studentId: string;
  enrollmentId: string;
  fullName: string;
  rudeCode?: string | null;
  classroomLabel: string;
}

interface Props {
  academicYearId?: string;
  value: PickedStudent | null;
  onChange: (student: PickedStudent | null) => void;
  accent?: 'primary' | 'red';
}

const LEVELS = [
  { id: 'INICIAL', label: 'Inicial' },
  { id: 'PRIMARIA', label: 'Primaria' },
  { id: 'SECUNDARIA', label: 'Secundaria' },
];

const SHIFT: Record<string, string> = { MANANA: 'Mañana', TARDE: 'Tarde', NOCHE: 'Noche' };


/**
 * Selector de estudiante en cascada: Nivel → Curso → lista con buscador.
 * También permite buscar directamente por nombre o RUDE sin elegir curso.
 */
export function StudentPicker({ academicYearId, value, onChange, accent = 'primary' }: Props) {
  const [level, setLevel] = useState('');
  const [classroomId, setClassroomId] = useState('');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data: classrooms = [] } = useQuery({
    queryKey: ['discipline-classrooms', academicYearId, level],
    queryFn: async () => {
      const res = await ClassroomsService.getAll(1, 200, '', academicYearId, level || undefined);
      return res?.data ?? [];
    },
    enabled: !!academicYearId,
    staleTime: 5 * 60_000,
  });

  const classroomOptions = useMemo(
    () =>
      [...classrooms]
        .sort((a, b) =>
          classroomLabel(a).localeCompare(classroomLabel(b), 'es', { numeric: true })
        )
        .map((c) => ({
          id: c.id,
          label: `${classroomLabel(c)}${c.shift ? ` · ${SHIFT[c.shift] ?? c.shift}` : ''}`,
        })),
    [classrooms]
  );

  const canList = !!classroomId || debounced.length >= 2;

  const { data: students = [], isFetching } = useQuery({
    queryKey: ['discipline-students', academicYearId, level, classroomId, debounced],
    queryFn: async () => {
      const res = await EnrollmentsService.getAll({
        page: 1,
        limit: 100,
        status: 'INSCRITO',
        academicYearId,
        level: level || undefined,
        classroomId: classroomId || undefined,
        search: debounced || undefined,
      });
      return (res?.data ?? []) as RawEnrollment[];
    },
    enabled: canList,
    staleTime: 60_000,
  });

  const ring = accent === 'red' ? 'focus:border-uecg-red' : 'focus:border-uecg-primary';

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 border border-emerald-300 bg-emerald-50 p-3">
        <div className="flex items-center gap-2 min-w-0">
          <Check className="w-4 h-4 text-emerald-700 shrink-0" />
          <div className="min-w-0">
            <div className="font-bold text-uecg-black text-xs truncate">{value.fullName}</div>
            <div className="text-micro text-uecg-secondary tabular-nums">
              {value.classroomLabel}
              {value.rudeCode ? ` • RUDE ${value.rudeCode}` : ''}
            </div>
          </div>
        </div>
        <IconButton label="Cambiar estudiante" size="xs"
          onClick={() => onChange(null)}
        >
          <X className="w-4 h-4" />
        </IconButton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <SwissSelect
          value={level}
          onChange={(v) => {
            setLevel(v === 'TODOS' ? '' : v);
            setClassroomId('');
          }}
          options={[{ id: 'TODOS', label: 'Todos los niveles' }, ...LEVELS]}
          placeholder="Nivel"
          icon={Layers}
        />
        <SwissSelect
          value={classroomId}
          onChange={(v) => setClassroomId(v === 'TODOS' ? '' : v)}
          options={[{ id: 'TODOS', label: 'Todos los cursos' }, ...classroomOptions]}
          placeholder="Curso"
          icon={GraduationCap}
        />
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-uecg-secondary absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por apellido, nombre o RUDE..."
          className={`w-full pl-9 pr-3 py-2 text-xs border border-uecg-line bg-white focus:outline-none ${ring}`}
        />
      </div>

      <div className="border border-uecg-line bg-white max-h-56 overflow-y-auto">
        {!canList ? (
          <p className="p-4 text-center text-caption text-uecg-secondary">
            Elige un curso o escribe al menos 2 letras para buscar.
          </p>
        ) : isFetching ? (
          <div className="p-4 flex items-center justify-center gap-2 text-caption text-uecg-secondary">
            <Spinner size="sm" label="" /> Buscando...
          </div>
        ) : students.length === 0 ? (
          <p className="p-4 text-center text-caption text-uecg-secondary">
            No hay estudiantes inscritos con ese criterio.
          </p>
        ) : (
          <ul className="divide-y divide-uecg-line">
            {students.map((en) => (
              <li key={en.id}>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      studentId: en.student?.id ?? en.studentId ?? '',
                      enrollmentId: en.id,
                      fullName: studentFullName(en.student),
                      rudeCode: en.student?.rudeCode,
                      classroomLabel: classroomLabel(en.classroom),
                    })
                  }
                  className="w-full text-left px-3 py-2 hover:bg-uecg-surface transition-colors"
                >
                  <div className="text-xs font-bold text-uecg-black">
                    {studentFullName(en.student)}
                  </div>
                  <div className="text-micro text-uecg-secondary tabular-nums">
                    {classroomLabel(en.classroom)}
                    {en.student?.rudeCode ? ` • RUDE ${en.student.rudeCode}` : ''}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
