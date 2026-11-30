jest.mock('@react-pdf/renderer', () => ({
  renderToBuffer: jest.fn(async () => Buffer.from('%PDF')),
}));
jest.mock('../templates/GradeSheetPdf', () => ({ GradeSheetPdf: () => null }));

import { BadRequestException } from '@nestjs/common';
import { GradeSheetService } from '../grade-sheet.service';
import { SystemPermissions } from '../../auth/constants/permissions.constant';

const TRIMESTERS = [
  { id: 't1', name: 'PRIMER_TRIMESTRE', order: 1 },
  { id: 't2', name: 'SEGUNDO_TRIMESTRE', order: 2 },
  { id: 't3', name: 'TERCER_TRIMESTRE', order: 3 },
];

const grade = (trimesterId: string, score: number | null) => ({
  enrollmentId: 'e1',
  teacherAssignmentId: 'ta1',
  trimesterId,
  finalScore: score,
  totalScore: score,
});

function build(grades: any[]) {
  const prisma: any = {
    classroom: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'c1',
        grade: 'PRIMERO',
        section: 'A',
        level: 'PRIMARIA',
        shift: 'MANANA',
        academicYearId: 'y1',
        academicYear: { year: 2026, status: 'ACTIVE' },
        advisor: null,
        subjectAssignments: [
          { id: 'ta1', subjectId: 's1', subject: { name: 'Matemática' }, teacher: { fullName: 'Julio' } },
        ],
        enrollments: [
          { id: 'e1', student: { names: 'Ana', lastNamePaterno: 'Paz', rudeCode: '1' } },
        ],
      }),
    },
    user: { findUnique: jest.fn().mockResolvedValue({ fullName: 'Director' }) },
    trimester: { findMany: jest.fn().mockResolvedValue(TRIMESTERS) },
    grade: { findMany: jest.fn().mockResolvedValue(grades) },
    annualSubjectSummary: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const config: any = { getOrNull: jest.fn().mockResolvedValue(null) };
  return new GradeSheetService(prisma, config);
}

const director: any = { userId: 'u1', permissions: [SystemPermissions.READ_ALL_GRADE] };
const dto: any = { type: 'ANNUAL', classroomId: 'c1' };

describe('GradeSheetService · resumen anual', () => {
  it('rechaza el PDF anual si el 3er trimestre no tiene notas', async () => {
    const service = build([grade('t1', 70), grade('t2', 65), grade('t3', null)]);
    await expect(service.generate(director, dto)).rejects.toThrow(BadRequestException);
    await expect(service.generate(director, dto)).rejects.toThrow(
      'Sin notas registradas: Tercer trimestre.',
    );
  });

  it('nombra todos los trimestres sin notas', async () => {
    const service = build([grade('t1', 70)]);
    await expect(service.generate(director, dto)).rejects.toThrow(
      'Sin notas registradas: Segundo trimestre, Tercer trimestre.',
    );
  });

  it('genera el PDF anual cuando los 3 trimestres tienen notas', async () => {
    const service = build([grade('t1', 70), grade('t2', 65), grade('t3', 80)]);
    const out = await service.generate(director, dto);
    expect(out.buffer.length).toBeGreaterThan(0);
    expect(out.fileName).toContain('RESUMEN_ANUAL');
  });
});
