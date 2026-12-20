import { Controller, Get, Param, Patch } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { from, lastValueFrom, of } from 'rxjs';
import { EncryptionService } from '../../common/services/encryption.service';
import { changeStore, diffRows, withAuditCapture, type ChangeDraft } from '../../prisma/audit-capture';
import { AuditInterceptor } from '../interceptors/audit.interceptor';

type Row = Record<string, unknown>;

/** Cliente mínimo con una tabla de estudiantes en memoria. */
function fakeClient(rows: Row[]) {
  const find = (where: Row) => rows.find((r) => r.id === where.id);
  const student = {
    findUnique: jest.fn(async ({ where }: { where: Row }) => ({ ...find(where) })),
    findMany: jest.fn(async () => rows.map((r) => ({ ...r }))),
    update: jest.fn(async ({ where, data }: { where: Row; data: Row }) => ({ ...Object.assign(find(where)!, data) })),
  };
  const client = {
    student,
    role: { count: jest.fn(async () => 1) },
    $transaction: async (work: any): Promise<any> => (typeof work === 'function' ? work(client) : Promise.all(work)),
  };
  return client;
}

const capture = async (work: () => PromiseLike<unknown>) => {
  const store = { changes: [] as ChangeDraft[] };
  await changeStore.run(store, async () => {
    await Promise.resolve(work()).catch(() => undefined);
  });
  return store.changes;
};

describe('modo auditor: captura', () => {
  it('anota el antes y el después', async () => {
    const db = withAuditCapture(fakeClient([{ id: 's', names: 'Ana', updatedAt: 1 }]));
    const changes = await capture(() => db.student.update({ where: { id: 's' }, data: { names: 'Ana María', updatedAt: 2 } }));
    expect(changes).toMatchObject([
      { entity: 'Student', entityId: 's', operation: 'UPDATE', diff: [{ field: 'names', before: 'Ana', after: 'Ana María' }] },
    ]);
  });

  it('sin petición no lee de más; sin cambios no anota', async () => {
    const raw = fakeClient([{ id: 's', names: 'Ana' }]);
    const db = withAuditCapture(raw);
    await db.student.update({ where: { id: 's' }, data: { names: 'Eva' } });
    expect(raw.student.findUnique).not.toHaveBeenCalled();
    expect(await capture(() => db.student.update({ where: { id: 's' }, data: { names: 'Eva' } }))).toEqual([]);
  });

  it('una transacción que falla no deja nada anotado', async () => {
    const db = withAuditCapture(fakeClient([{ id: 's', names: 'Ana' }]));
    const changes = await capture(() =>
      db.$transaction(async (tx: typeof db) => {
        await tx.student.update({ where: { id: 's' }, data: { names: 'Eva' } });
        throw new Error('se revierte');
      }),
    );
    expect(changes).toEqual([]);
  });

  it('en un lote anota lo importante y devuelve los mismos resultados', async () => {
    const db = withAuditCapture(fakeClient([{ id: 's', names: 'Ana' }]));
    let results: unknown[] = [];
    const changes = await capture(async () => {
      results = await db.$transaction([db.student.update({ where: { id: 's' }, data: { names: 'Eva' } }), db.role.count()]);
    });
    expect(results).toEqual([{ id: 's', names: 'Eva' }, 1]);
    expect(changes).toHaveLength(1);
  });

  it('si no puede leer el valor anterior, el cambio se guarda igual', async () => {
    const raw = fakeClient([{ id: 's', names: 'Ana' }]);
    raw.student.findUnique.mockRejectedValue(new Error('sin conexión'));
    const db = withAuditCapture(raw);
    expect(await capture(() => db.student.update({ where: { id: 's' }, data: { names: 'Eva' } }))).toEqual([]);
    expect(raw.student.update).toHaveBeenCalledTimes(1);
  });

  it('los datos delicados constan sin su valor', () => {
    const diff = diffRows('user', { password: 'h1', ciHash: 'a' }, { password: 'h2', ciHash: 'b' });
    expect(diff).toEqual([{ field: 'password', masked: true }, { field: 'ci', masked: true }]);
  });

  it('volver a cifrar el mismo teléfono no es un cambio', () => {
    const enc = new EncryptionService();
    expect(diffRows('user', { phone: enc.encrypt('700') }, { phone: enc.encrypt('700') })).toEqual([]);
    expect(diffRows('user', { phone: enc.encrypt('700') }, { phone: enc.encrypt('701') })).toEqual([{ field: 'phone', masked: true }]);
  });
});

describe('modo auditor: interceptor', () => {
  const run = async (url: string) => {
    const emit = jest.fn();
    const interceptor = new AuditInterceptor({ emit } as never, {} as never);
    const req = { method: 'PATCH', originalUrl: url, ip: '', headers: {}, body: {}, user: { userId: 'u' } };
    const context = { switchToHttp: () => ({ getRequest: () => req, getResponse: () => ({ statusCode: 200 }) }) };
    const db = withAuditCapture(fakeClient([{ id: 's', names: 'Ana' }]));
    return { emit, interceptor, context, db };
  };

  it('entrega con el registro lo que cambió la petición', async () => {
    const { emit, interceptor, context, db } = await run('/api/v1/students/s');
    const next = { handle: () => db.student.update({ where: { id: 's' }, data: { names: 'Eva' } }) as never };
    // `handle` corre dentro de la petición: la escritura encuentra su lista de cambios.
    await lastValueFrom(interceptor.intercept(context as never, { handle: () => from(next.handle()) } as never));
    expect(emit).toHaveBeenCalledWith('system.audit.log', expect.objectContaining({ changes: [expect.objectContaining({ entityId: 's' })] }));
  });

  it('una petición sin cambios se registra como siempre', async () => {
    const { emit, interceptor, context } = await run('/api/v1/students/s');
    await lastValueFrom(interceptor.intercept(context as never, { handle: () => of(1) } as never));
    expect(emit).toHaveBeenCalledWith('system.audit.log', expect.objectContaining({ changes: [] }));
  });
});

const shared = withAuditCapture(fakeClient([{ id: 'a', names: 'Ana' }, { id: 'b', names: 'Beto' }]));

@Controller('students')
class StudentsStub {
  @Patch(':id')
  async rename(@Param('id') id: string) {
    await new Promise((resolve) => setTimeout(resolve, id === 'a' ? 30 : 5));
    return shared.$transaction(async (tx: typeof shared) => tx.student.update({ where: { id }, data: { names: `Nuevo ${id}` } }));
  }
  @Get()
  list() {
    return [];
  }
}

describe('modo auditor: dentro de Nest', () => {
  it('cada petición simultánea registra solo sus propios cambios', async () => {
    const events = { emit: jest.fn() };
    const module = await Test.createTestingModule({
      controllers: [StudentsStub],
      providers: [
        { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
        { provide: EventEmitter2, useValue: events },
        { provide: JwtService, useValue: {} },
      ],
    }).compile();
    const app = module.createNestApplication();
    await app.listen(0, '127.0.0.1');
    try {
      const url = await app.getUrl();
      await Promise.all(['a', 'b'].map((id) => fetch(`${url}/students/${id}`, { method: 'PATCH' })));
    } finally {
      await app.close();
    }
    const logged = events.emit.mock.calls.map(([, e]) => [e.route, e.changes.map((c: ChangeDraft) => c.entityId)]);
    expect(logged.sort()).toEqual([
      ['/students/a', ['a']],
      ['/students/b', ['b']],
    ]);
  });
});
