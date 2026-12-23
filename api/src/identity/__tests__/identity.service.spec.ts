import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { createHash } from 'crypto';
import { IdentityService } from '../identity.service';

jest.mock('qrcode', () => ({ toDataURL: jest.fn(async (t: string) => `data:qr:${t}`) }));

const STUDENT_ID = 'stu-1';

function buildPrisma(student: any) {
  const state = { ...student };
  const issues: any[] = [];
  const prisma: any = {
    student: {
      findUnique: jest.fn(async () => ({
        ...state,
        enrollments: state.enrollments ?? [{ id: 'enr-1' }],
      })),
      findFirst: jest.fn(async () => ({
        ...state,
        carnetIssues: issues.slice(-1).map((i) => ({ reason: i.reason })),
      })),
      update: jest.fn(async ({ data }: any) => {
        if (data.qrTokenVersion?.increment) state.qrTokenVersion += data.qrTokenVersion.increment;
        if (typeof data.hasActiveQr === 'boolean') state.hasActiveQr = data.hasActiveQr;
        return { id: STUDENT_ID, ...state };
      }),
    },
    carnetIssue: {
      create: jest.fn(async ({ data }: any) => {
        issues.push(data);
        return data;
      }),
      findMany: jest.fn(async () => [...issues].reverse()),
    },
    $transaction: jest.fn(async (arg: any) => (typeof arg === 'function' ? arg(prisma) : Promise.all(arg))),
  };
  return { prisma, state, issues };
}

function buildService(student: any) {
  const ctx = buildPrisma(student);
  const config = { get: () => 'test-secret' };
  const encryption = { decrypt: (v: string | null) => (v ? `plain(${v})` : null) };
  const service = new IdentityService(ctx.prisma, config as any, encryption as any, { add: jest.fn() } as any);
  return { service, ...ctx };
}

describe('IdentityService · ciclo de vida del carnet', () => {
  describe('validateQrToken', () => {
    it('rechaza QR con formato inválido', async () => {
      const { service } = buildService({ id: STUDENT_ID, hasActiveQr: true, qrTokenVersion: 1 });
      await expect(service.validateQrToken('basura')).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rechaza firma adulterada', async () => {
      const { service } = buildService({ id: STUDENT_ID, hasActiveQr: true, qrTokenVersion: 1 });
      await expect(service.validateQrToken(`${STUDENT_ID}:1:0000000000`)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('acepta el carnet vigente de un estudiante inscrito', async () => {
      const { service } = buildService({ id: STUDENT_ID, hasActiveQr: true, qrTokenVersion: 2 });
      const token = service.generateSignedToken(STUDENT_ID, 2);
      await expect(service.validateQrToken(token)).resolves.toBe(STUDENT_ID);
    });

    it('rechaza el carnet anterior tras una reposición (versión vieja)', async () => {
      const { service } = buildService({ id: STUDENT_ID, hasActiveQr: true, qrTokenVersion: 3 });
      const old = service.generateSignedToken(STUDENT_ID, 2);
      await expect(service.validateQrToken(old)).rejects.toThrow(/REEMPLAZADO/);
    });

    it('rechaza un carnet anulado', async () => {
      const { service } = buildService({ id: STUDENT_ID, hasActiveQr: false, qrTokenVersion: 2 });
      await expect(service.validateQrToken(service.generateSignedToken(STUDENT_ID, 2))).rejects.toThrow(
        /REVOCADO/,
      );
    });

    it('rechaza a un estudiante sin inscripción vigente (retirado/trasladado)', async () => {
      const { service } = buildService({
        id: STUDENT_ID,
        hasActiveQr: true,
        qrTokenVersion: 1,
        enrollments: [],
      });
      const token = service.generateSignedToken(STUDENT_ID, 1);
      await expect(service.validateQrToken(token)).rejects.toBeInstanceOf(ForbiddenException);
      await expect(service.validateQrToken(token)).rejects.toThrow(/inscripción vigente/);
    });
  });

  it('la lista sin conexión lleva la huella del código vigente, sin datos para fabricarlo', async () => {
    const { service, prisma } = buildService({ id: STUDENT_ID });
    prisma.student.findMany = jest.fn().mockResolvedValue([
      {
        id: STUDENT_ID, qrTokenVersion: 3, names: 'Ana', lastNamePaterno: 'Mamani', lastNameMaterno: null,
        enrollments: [{ classroom: { grade: 'PRIMERO', section: 'A', level: 'SECUNDARIA' } }],
      },
    ]);
    const { cards } = await service.offlineCards();
    const print = (token: string) => createHash('sha256').update(token).digest('hex').slice(0, 32);
    expect(cards).toEqual([
      { code: print(service.generateSignedToken(STUDENT_ID, 3)), name: 'Mamani Ana', classroom: 'PRIMERO "A" - SECUNDARIA' },
    ]);
    expect(JSON.stringify(cards)).not.toContain(STUDENT_ID);
    expect(prisma.student.findMany.mock.calls[0][0].where.hasActiveQr).toBe(true);
  });

  describe('emisión y reposición', () => {
    it('reponer por pérdida cambia la versión y deja historial', async () => {
      const { service, state, issues } = buildService({ id: STUDENT_ID, hasActiveQr: true, qrTokenVersion: 1 });
      const oldToken = service.generateSignedToken(STUDENT_ID, 1);

      const res = await service.reissueCarnet(STUDENT_ID, 'PERDIDA', 'user-1', 'lo perdió');

      expect(state.qrTokenVersion).toBe(2);
      expect(res.version).toBe(2);
      expect(issues).toEqual([
        expect.objectContaining({ reason: 'REPOSICION_PERDIDA', version: 2, issuedById: 'user-1', note: 'lo perdió' }),
      ]);
      await expect(service.validateQrToken(oldToken)).rejects.toThrow(/REEMPLAZADO/);
    });

    it('generar sobre un carnet activo también invalida el anterior', async () => {
      const { service, state } = buildService({ id: STUDENT_ID, hasActiveQr: true, qrTokenVersion: 4 });
      const res = await service.generateNewQR(STUDENT_ID, 'user-1');
      expect(state.qrTokenVersion).toBe(5);
      expect(res.message).toMatch(/anterior ya no sirve/);
    });

    it('activar un carnet nunca emitido no cambia la versión', async () => {
      const { service, state, issues } = buildService({ id: STUDENT_ID, hasActiveQr: false, qrTokenVersion: 1 });
      await service.generateNewQR(STUDENT_ID);
      expect(state).toMatchObject({ hasActiveQr: true, qrTokenVersion: 1 });
      expect(issues[0]).toMatchObject({ reason: 'EMISION', version: 1 });
    });

    it('el lote reimprime la versión vigente sin anular carnets ya entregados', async () => {
      const { service, state, issues } = buildService({ id: STUDENT_ID, hasActiveQr: true, qrTokenVersion: 3 });
      const qr = await service.carnetForBatch(STUDENT_ID, 'user-1');
      expect(state.qrTokenVersion).toBe(3);
      expect(qr).toContain(`${STUDENT_ID}:3:`);
      expect(issues[0]).toMatchObject({ reason: 'LOTE', version: 3 });
    });

    it('anular registra la versión anulada', async () => {
      const { service, state, issues } = buildService({ id: STUDENT_ID, hasActiveQr: true, qrTokenVersion: 2 });
      await service.revokeQR(STUDENT_ID, 'user-1', 'robo');
      expect(state).toMatchObject({ hasActiveQr: false, qrTokenVersion: 3 });
      expect(issues[0]).toMatchObject({ reason: 'REVOCACION', version: 2, note: 'robo' });
    });
  });

  describe('consultas', () => {
    it('getStudentQR devuelve el CI legible y el estado anulado', async () => {
      const { service } = buildService({ id: STUDENT_ID, ci: 'cifrado', hasActiveQr: false, qrTokenVersion: 2 });
      const res = await service.getStudentQR(STUDENT_ID);
      expect(res).toMatchObject({ isActive: false, status: 'REVOKED', ci: 'plain(cifrado)', qr: null });
    });

    it('getMyCard no entrega QR si el estudiante ya no está inscrito', async () => {
      const { service } = buildService({
        id: STUDENT_ID,
        names: 'Ana',
        hasActiveQr: true,
        qrTokenVersion: 1,
        enrollments: [],
      });
      const res = await service.getMyCard('user-x');
      expect(res).toMatchObject({ isActive: false, status: 'NOT_ENROLLED', token: null });
    });

    it('getMyCard distingue carnet anulado de no emitido', async () => {
      const revoked = buildService({ id: STUDENT_ID, hasActiveQr: false, qrTokenVersion: 2, enrollments: [{}] });
      expect((await revoked.service.getMyCard('u')).status).toBe('REVOKED');
      const pending = buildService({ id: STUDENT_ID, hasActiveQr: false, qrTokenVersion: 1, enrollments: [{}] });
      expect((await pending.service.getMyCard('u')).status).toBe('NOT_ISSUED');
    });
  });
});
