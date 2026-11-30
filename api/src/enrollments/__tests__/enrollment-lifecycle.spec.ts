import { BadRequestException, ConflictException } from '@nestjs/common';
import { EnrollmentsService } from '../enrollments.service';

const ENR = 'enr-1';

function build(overrides: { enrollment?: any; classroom?: any; occupied?: number; grades?: number; student?: any } = {}) {
  const enrollment = {
    id: ENR,
    studentId: 'stu-1',
    classroomId: 'cls-a',
    academicYearId: 'year-1',
    enrollmentType: 'ANTIGUO',
    status: 'INSCRITO',
    receivedDocuments: { ci: true },
    student: { rudeCode: 'R1', user: { id: 'u-stu', status: 'ACTIVE' } },
    ...overrides.enrollment,
  };
  const tx: any = {
    $queryRaw: jest.fn(async () => [
      { id: 'cls-b', capacity: 30, academic_year_id: 'year-1', ...overrides.classroom },
    ]),
    enrollment: {
      count: jest.fn(async () => overrides.occupied ?? 0),
      update: jest.fn(async ({ data }: any) => ({ ...enrollment, ...data, student: { ...enrollment.student }, classroom: {} })),
      findUnique: jest.fn(async () => enrollment),
      delete: jest.fn(async () => ({})),
    },
    grade: { count: jest.fn(async () => overrides.grades ?? 0) },
    continuousAssessmentScore: { count: jest.fn(async () => 0) },
    student: {
      update: jest.fn(async () => ({})),
      findUnique: jest.fn(async () => ({
        hasActiveQr: true,
        qrTokenVersion: 3,
        user: { id: 'u-stu' },
        ...overrides.student,
      })),
    },
    carnetIssue: { create: jest.fn(async () => ({})) },
    temporaryPickupPass: { updateMany: jest.fn(async () => ({ count: 2 })) },
    user: { update: jest.fn(async () => ({})) },
    userSession: { deleteMany: jest.fn(async () => ({ count: 1 })) },
  };
  const prisma: any = { ...tx, $transaction: jest.fn((cb: any) => cb(tx)) };
  const service = new EnrollmentsService(prisma, {} as any);
  return { service, tx, enrollment };
}

describe('EnrollmentsService · edición y retiro', () => {
  it('retirar exige motivo', async () => {
    const { service } = build();
    await expect(service.update(ENR, { status: 'RETIRADO' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('retirar anula el carnet, cancela pases y desactiva la cuenta del estudiante', async () => {
    const { service, tx } = build();
    await service.update(ENR, { status: 'TRASLADO', statusReason: 'TRASPASO' }, 'director-1');

    expect(tx.enrollment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'TRASLADO', statusReason: 'TRASPASO', statusChangedAt: expect.any(Date) }),
      }),
    );
    expect(tx.student.update).toHaveBeenCalledWith({
      where: { id: 'stu-1' },
      data: { hasActiveQr: false, qrTokenVersion: { increment: 1 } },
    });
    expect(tx.carnetIssue.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ reason: 'REVOCACION', version: 3, issuedById: 'director-1' }),
    });
    expect(tx.temporaryPickupPass.updateMany).toHaveBeenCalledWith({
      where: { studentId: 'stu-1', status: 'ACTIVE' },
      data: { status: 'CANCELLED' },
    });
    expect(tx.user.update).toHaveBeenCalledWith({ where: { id: 'u-stu' }, data: { status: 'INACTIVE' } });
    expect(tx.userSession.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u-stu' } });
  });

  it('al volver de un retiro se reactiva la cuenta (y se revisa el cupo)', async () => {
    const { service, tx } = build({
      enrollment: { status: 'RETIRADO', student: { rudeCode: 'R1', user: { id: 'u-stu', status: 'INACTIVE' } } },
    });
    await service.update(ENR, { status: 'INSCRITO' });
    expect(tx.$queryRaw).toHaveBeenCalled();
    expect(tx.user.update).toHaveBeenCalledWith({ where: { id: 'u-stu' }, data: { status: 'ACTIVE' } });
  });

  it('no deja volver a un curso lleno', async () => {
    const { service } = build({ enrollment: { status: 'RETIRADO' }, classroom: { capacity: 10 }, occupied: 10 });
    await expect(service.update(ENR, { status: 'INSCRITO' })).rejects.toThrow(/cupos/);
  });

  it('cambiar de curso: rechaza otra gestión, curso lleno o notas cargadas', async () => {
    await expect(
      build({ classroom: { academic_year_id: 'year-2' } }).service.update(ENR, { classroomId: 'cls-b' }),
    ).rejects.toThrow(/misma gestión/);
    await expect(build({ occupied: 30 }).service.update(ENR, { classroomId: 'cls-b' })).rejects.toThrow(/cupos/);
    await expect(build({ grades: 4 }).service.update(ENR, { classroomId: 'cls-b' })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('cambia de curso cuando hay cupo y no hay notas', async () => {
    const { service, tx } = build();
    await service.update(ENR, { classroomId: 'cls-b' });
    expect(tx.enrollment.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ classroomId: 'cls-b' }) }),
    );
  });

  it('el checklist de documentos se combina con lo ya registrado', async () => {
    const { service, tx } = build();
    await service.update(ENR, { receivedDocuments: { physicalFolder: true } });
    expect(tx.enrollment.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { receivedDocuments: { ci: true, physicalFolder: true } } }),
    );
  });
});

describe('EnrollmentsService · borrar inscripción', () => {
  const withCounts = (status: string, counts: Partial<Record<string, number>> = {}) => {
    const ctx = build();
    ctx.tx.enrollment.findUnique.mockResolvedValue({
      id: ENR,
      status,
      _count: { grades: 0, attendanceRecords: 0, continuousAssessmentScores: 0, attendanceJustifications: 0, annualSubjectSummaries: 0, ...counts },
    });
    return ctx;
  };

  it('borra una inscripción en trámite sin historial', async () => {
    const { service, tx } = withCounts('REVISION_SIE');
    await expect(service.remove(ENR)).resolves.toEqual({ message: 'Inscripción eliminada.' });
    expect(tx.enrollment.delete).toHaveBeenCalledWith({ where: { id: ENR } });
  });

  it('no borra a quien ya cursa ni a quien tiene asistencia', async () => {
    await expect(withCounts('INSCRITO').service.remove(ENR)).rejects.toThrow(/Dar de baja/);
    await expect(withCounts('REVISION_SIE', { attendanceRecords: 3 }).service.remove(ENR)).rejects.toThrow(
      /notas o asistencia/,
    );
  });
});
